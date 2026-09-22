import { eq, and, desc } from 'drizzle-orm';
import bcrypt from 'bcryptjs';
import { getDb } from '../connection.ts';
import * as schema from '../schema.ts';
import {
  Department,
  Faculty,
  Student,
  ClassTeacherAssignment,
  RosterChangeRequest,
  User,
} from '../../../src/types.ts';
import { hashPassword } from '../../db.ts';
import { mapDepartmentRow } from './departments.ts';
import { generateSecureTemporaryPassword } from './credentials.ts';

// ----------------------------------------------------
// 1. DEPARTMENT WRITES & HOD ASSIGNMENTS (Requirements 8 & 12)
// ----------------------------------------------------

export async function createDepartmentInPg(data: {
  code: string;
  name: string;
  established?: number;
  location?: string;
  hodFacultyId?: string;
}): Promise<Department> {
  const pg = getDb();
  const id = `dept-${data.code.toLowerCase().replace(/[^a-z0-9]/g, '')}`;

  const rows = await pg
    .insert(schema.departments)
    .values({
      id,
      code: data.code.toUpperCase(),
      name: data.name,
      established: data.established || 2000,
      location: data.location || 'Main Campus',
      hodFacultyId: data.hodFacultyId || null,
      isActive: true,
    })
    .returning();

  const r = rows[0];
  return mapDepartmentRow(r);
}

export async function updateDepartmentInPg(
  deptId: string,
  data: Partial<Pick<Department, 'name' | 'location' | 'hodFacultyId'>> & { isActive?: boolean }
): Promise<Department | null> {
  const pg = getDb();
  const setObj: any = { updatedAt: new Date() };

  if (data.name !== undefined) setObj.name = data.name;
  if (data.location !== undefined) setObj.location = data.location;
  if (data.isActive !== undefined) setObj.isActive = data.isActive;
  if (data.hodFacultyId !== undefined) setObj.hodFacultyId = data.hodFacultyId;

  const rows = await pg
    .update(schema.departments)
    .set(setObj)
    .where(eq(schema.departments.id, deptId))
    .returning();

  if (rows.length === 0) return null;
  const r = rows[0];
  return mapDepartmentRow(r);
}

export async function assignDepartmentHodInPg(
  departmentId: string,
  facultyId: string
): Promise<{ success: boolean; department?: Department; error?: string }> {
  const pg = getDb();

  // Validate faculty belongs to that department, is active, and promote/verify position
  const facRows = await pg
    .select()
    .from(schema.faculty)
    .where(and(eq(schema.faculty.id, facultyId), eq(schema.faculty.isActive, true)))
    .limit(1);

  if (facRows.length === 0) {
    return { success: false, error: 'Faculty member not found or inactive.' };
  }
  const fac = facRows[0];

  if (fac.departmentId !== departmentId) {
    return { success: false, error: 'Faculty member does not belong to this department.' };
  }

  // Update in transaction: promote faculty to HOD position + update department hodFacultyId
  let updatedDept: any;
  await pg.transaction(async (tx) => {
    // 1. Promote faculty position to HOD
    await tx
      .update(schema.faculty)
      .set({ position: 'HOD', updatedAt: new Date() })
      .where(eq(schema.faculty.id, facultyId));

    await tx
      .update(schema.users)
      .set({ facultyPosition: 'HOD', updatedAt: new Date() })
      .where(eq(schema.users.id, fac.userId));

    // 2. Assign HOD to department
    const deptRows = await tx
      .update(schema.departments)
      .set({ hodFacultyId: facultyId, updatedAt: new Date() })
      .where(eq(schema.departments.id, departmentId))
      .returning();
    updatedDept = deptRows[0];
  });

  return {
    success: true,
    department: mapDepartmentRow(updatedDept),
  };
}

// ----------------------------------------------------
// 2. CLASS TEACHER WRITES (Requirement 11)
// ----------------------------------------------------

export async function assignClassTeacherInPg(
  departmentId: string,
  academicYear: number,
  facultyId: string,
  academicSession: string = '2026-2027'
): Promise<ClassTeacherAssignment> {
  const pg = getDb();
  const id = `ct-${departmentId}-${academicYear}-${Date.now().toString().slice(-4)}`;

  return await pg.transaction(async (tx) => {
    // 1. Deactivate previous active class teacher assignment for this dept + year + session
    await tx
      .update(schema.classTeacherAssignments)
      .set({ isActive: false, updatedAt: new Date() })
      .where(
        and(
          eq(schema.classTeacherAssignments.departmentId, departmentId),
          eq(schema.classTeacherAssignments.academicYear, academicYear),
          eq(schema.classTeacherAssignments.academicSession, academicSession),
          eq(schema.classTeacherAssignments.isActive, true)
        )
      );

    // 2. Insert new active assignment
    const inserted = await tx
      .insert(schema.classTeacherAssignments)
      .values({
        id,
        facultyId,
        departmentId,
        academicYear,
        academicSession,
        isActive: true,
      })
      .returning();

    const r = inserted[0];
    const facRow = await tx.select().from(schema.faculty).where(eq(schema.faculty.id, facultyId)).limit(1);
    const deptRow = await tx.select().from(schema.departments).where(eq(schema.departments.id, departmentId)).limit(1);

    return {
      id: r.id,
      faculty_id: r.facultyId,
      faculty_name: facRow[0]?.name || 'Faculty',
      faculty_email: facRow[0]?.email || '',
      department_id: r.departmentId,
      department_name: deptRow[0]?.name || 'Department',
      academic_year: r.academicYear,
      academic_session: r.academicSession,
      is_active: r.isActive,
      created_at: r.createdAt.toISOString(),
      updated_at: r.updatedAt.toISOString(),
    };
  });
}

// ----------------------------------------------------
// 3. FACULTY & STUDENT WRITES (Requirements 9 & 10)
// ----------------------------------------------------

export async function createFacultyInPg(data: {
  employeeId: string;
  name: string;
  email: string;
  phone?: string;
  departmentId: string;
  position: 'PRINCIPAL' | 'HOD' | 'TEACHER';
  qualification?: string;
  designation?: string;
  subjectId?: string;
}): Promise<{ faculty: Faculty; user: User }> {
  const pg = getDb();
  const cleanName = data.name.toLowerCase().replace(/[^a-z0-9]/g, '');
  const facultyId = `fac-${cleanName}-${Date.now().toString().slice(-4)}`;
  const userId = `usr-fac-${cleanName}-${Date.now().toString().slice(-4)}`;
  const username = data.employeeId.toLowerCase().trim();

  return await pg.transaction(async (tx) => {
    const tempPassword = generateSecureTemporaryPassword();
    const passwordHash = bcrypt.hashSync(tempPassword, 10);
    const now = new Date();

    // 1. Create User
    const userRows = await tx
      .insert(schema.users)
      .values({
        id: userId,
        username,
        name: data.name,
        email: data.email.toLowerCase().trim(),
        role: data.position === 'PRINCIPAL' ? 'ADMIN' : 'FACULTY',
        facultyPosition: data.position,
        departmentId: data.departmentId,
        facultyId,
        isActive: true,
        accountStatus: 'APPROVED',
        mustChangePassword: true,
        credentialsIssuedAt: now,
        credentialsIssuedBy: 'Administration',
        passwordHash,
      })
      .returning();

    // 2. Resolve subject if provided
    let subjectName = '';
    let subjectCode = '';
    if (data.subjectId) {
      const subRow = await tx.select().from(schema.subjects).where(eq(schema.subjects.id, data.subjectId)).limit(1);
      if (subRow.length > 0) {
        subjectName = subRow[0].name;
        subjectCode = subRow[0].code;
      }
    }

    // 3. Create Faculty
    const facRows = await tx
      .insert(schema.faculty)
      .values({
        id: facultyId,
        userId,
        employeeId: data.employeeId.trim(),
        name: data.name,
        email: data.email.toLowerCase().trim(),
        phone: data.phone?.trim() || '',
        departmentId: data.departmentId,
        position: data.position,
        qualification: data.qualification || 'M.Tech / Ph.D.',
        designation: data.designation || 'Assistant Professor',
        joiningDate: new Date().toISOString().split('T')[0],
        subjectId: data.subjectId || null,
        subjectName,
        subjectCode,
        isActive: true,
      })
      .returning();

    const u = userRows[0];
    const f = facRows[0];

    return {
      faculty: {
        id: f.id,
        userId: f.userId,
        employeeId: f.employeeId,
        name: f.name,
        email: f.email,
        phone: f.phone,
        departmentId: f.departmentId || '',
        position: f.position as any,
        qualification: f.qualification,
        designation: f.designation,
        joiningDate: f.joiningDate,
        subjectId: f.subjectId || undefined,
        subjectName: f.subjectName || undefined,
        subjectCode: f.subjectCode || undefined,
        isActive: f.isActive,
      },
      user: {
        id: u.id,
        username: u.username,
        name: u.name,
        email: u.email,
        role: u.role as any,
        facultyPosition: u.facultyPosition as any,
        departmentId: u.departmentId || undefined,
        facultyId: u.facultyId || undefined,
        isActive: u.isActive,
        accountStatus: (u.accountStatus as any) || 'APPROVED',
        mustChangePassword: Boolean(u.mustChangePassword),
      },
    };
  });
}

export async function createStudentInPg(data: {
  registerNumber: string;
  name: string;
  email: string;
  phone?: string;
  departmentId: string;
  classId: string;
  semester: number;
  enrollmentYear?: number;
  dateOfBirth?: string;
  bloodGroup?: string;
}): Promise<{ student: Student; user: User }> {
  const pg = getDb();
  const cleanName = data.name.toLowerCase().replace(/[^a-z0-9]/g, '');
  const randSuffix = Math.floor(100 + Math.random() * 900);
  const studentId = `stu-${cleanName}-${randSuffix}`;
  const userId = `usr-stu-${cleanName}-${randSuffix}`;
  const username = data.registerNumber.toLowerCase().trim();

  return await pg.transaction(async (tx) => {
    const tempPassword = generateSecureTemporaryPassword();
    const passwordHash = bcrypt.hashSync(tempPassword, 10);
    const now = new Date();

    // 1. Create User
    const userRows = await tx
      .insert(schema.users)
      .values({
        id: userId,
        username,
        name: data.name,
        email: data.email.toLowerCase().trim(),
        role: 'STUDENT',
        departmentId: data.departmentId,
        studentId,
        isActive: true,
        accountStatus: 'APPROVED',
        mustChangePassword: true,
        credentialsIssuedAt: now,
        credentialsIssuedBy: 'Administration',
        passwordHash,
      })
      .returning();

    // 2. Create Student
    const stuRows = await tx
      .insert(schema.students)
      .values({
        id: studentId,
        userId,
        registerNumber: data.registerNumber.trim(),
        name: data.name,
        email: data.email.toLowerCase().trim(),
        phone: data.phone?.trim() || '',
        departmentId: data.departmentId,
        classId: data.classId,
        semester: data.semester,
        enrollmentYear: data.enrollmentYear || 2024,
        dateOfBirth: data.dateOfBirth || '2004-01-01',
        bloodGroup: data.bloodGroup || 'O+',
        isActive: true,
      })
      .returning();

    const u = userRows[0];
    const s = stuRows[0];

    return {
      student: {
        id: s.id,
        userId: s.userId,
        registerNumber: s.registerNumber,
        name: s.name,
        email: s.email,
        phone: s.phone,
        departmentId: s.departmentId,
        classId: s.classId,
        semester: s.semester,
        enrollmentYear: s.enrollmentYear,
        dateOfBirth: s.dateOfBirth,
        bloodGroup: s.bloodGroup,
        isActive: s.isActive,
      },
      user: {
        id: u.id,
        username: u.username,
        name: u.name,
        email: u.email,
        role: u.role as any,
        departmentId: u.departmentId || undefined,
        studentId: u.studentId || undefined,
        isActive: u.isActive,
        accountStatus: (u.accountStatus as any) || 'APPROVED',
        mustChangePassword: Boolean(u.mustChangePassword),
      },
    };
  });
}

export async function terminateFacultyInPg(facultyId: string, _reason?: string): Promise<boolean> {
  const pg = getDb();
  return await pg.transaction(async (tx) => {
    // 1. Deactivate faculty record
    const facRows = await tx
      .update(schema.faculty)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(schema.faculty.id, facultyId))
      .returning();

    if (facRows.length === 0) return false;

    // 2. Deactivate linked user account
    if (facRows[0].userId) {
      await tx
        .update(schema.users)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(schema.users.id, facRows[0].userId));
    }

    // 3. Deactivate teaching assignments
    await tx
      .update(schema.facultyAssignments)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(schema.facultyAssignments.facultyId, facultyId));

    // 4. Deactivate class teacher assignments
    await tx
      .update(schema.classTeacherAssignments)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(schema.classTeacherAssignments.facultyId, facultyId));

    return true;
  });
}

export async function terminateStudentInPg(studentId: string, _reason?: string): Promise<boolean> {
  const pg = getDb();
  return await pg.transaction(async (tx) => {
    // 1. Deactivate student record
    const stuRows = await tx
      .update(schema.students)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(schema.students.id, studentId))
      .returning();

    if (stuRows.length === 0) return false;

    // 2. Deactivate linked user account
    if (stuRows[0].userId) {
      await tx
        .update(schema.users)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(schema.users.id, stuRows[0].userId));
    }

    return true;
  });
}

// ----------------------------------------------------
// 4. ROSTER CHANGE REQUESTS WRITES (Requirement 24)
// ----------------------------------------------------

export async function createRosterRequestInPg(data: {
  targetType: 'STUDENT' | 'TEACHER';
  actionType: 'ADD' | 'TERMINATE';
  departmentId: string;
  requestedByFacultyId: string;
  requestedByName: string;
  targetId?: string;
  targetName?: string;
  targetIdentifier?: string;
  details?: any;
  reason: string;
}): Promise<RosterChangeRequest> {
  const pg = getDb();
  const id = `req-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

  const rows = await pg
    .insert(schema.rosterChangeRequests)
    .values({
      id,
      targetType: data.targetType,
      actionType: data.actionType,
      departmentId: data.departmentId,
      requestedByFacultyId: data.requestedByFacultyId,
      requestedByName: data.requestedByName,
      targetId: data.targetId || null,
      targetName: data.targetName || null,
      targetIdentifier: data.targetIdentifier || null,
      details: data.details || null,
      reason: data.reason,
      status: 'PENDING',
    })
    .returning();

  const r = rows[0];
  return {
    id: r.id,
    targetType: r.targetType as any,
    actionType: r.actionType as any,
    departmentId: r.departmentId,
    requestedByFacultyId: r.requestedByFacultyId,
    requestedByName: r.requestedByName,
    requestedAt: r.requestedAt.toISOString(),
    status: r.status as any,
    targetId: r.targetId || undefined,
    targetName: r.targetName || undefined,
    targetIdentifier: r.targetIdentifier || undefined,
    details: r.details as any,
    reason: r.reason,
  };
}

export async function reviewRosterRequestInPg(
  requestId: string,
  status: 'APPROVED' | 'REJECTED',
  reviewer: User,
  reviewRemarks?: string
): Promise<{ success: boolean; request?: RosterChangeRequest; error?: string }> {
  const pg = getDb();

  return await pg.transaction(async (tx) => {
    const existing = await tx
      .select()
      .from(schema.rosterChangeRequests)
      .where(eq(schema.rosterChangeRequests.id, requestId))
      .limit(1);

    if (existing.length === 0) {
      return { success: false, error: 'Roster request not found.' };
    }
    const req = existing[0];

    if (req.status !== 'PENDING') {
      return { success: false, error: `Request has already been ${req.status.toLowerCase()}.` };
    }

    let targetId = req.targetId;
    let targetName = req.targetName;
    let targetIdentifier = req.targetIdentifier;

    if (status === 'APPROVED') {
      // Execute the approved action immediately
      if (req.actionType === 'ADD') {
        if (req.targetType === 'STUDENT') {
          const details = (req.details as any) || {};
          const name = (details.name || 'New Student').trim();
          const dept = await tx.select().from(schema.departments).where(eq(schema.departments.id, req.departmentId)).limit(1);
          const deptCode = dept[0]?.code || 'DEPT';
          const randSuffix = Math.floor(100 + Math.random() * 900);
          const regNo = details.registerNumber?.trim() || `24${deptCode}${randSuffix}`;
          const stuId = `stu-${deptCode.toLowerCase()}-${Date.now().toString().slice(-4)}${randSuffix}`;
          const cleanName = name.toLowerCase().replace(/[^a-z0-9]/g, '');
          const userId = `usr-stu-${cleanName}-${randSuffix}`;

          const classesInDept = await tx.select().from(schema.classes).where(eq(schema.classes.departmentId, req.departmentId)).limit(1);
          const classId = details.classId || classesInDept[0]?.id || 'cls-gen';
          const semester = details.semester || 4;
          const email = details.email?.trim() || `${regNo.toLowerCase()}@student.college.edu`;

          await tx.insert(schema.users).values({
            id: userId,
            username: regNo.toLowerCase(),
            name,
            email,
            role: 'STUDENT',
            departmentId: req.departmentId,
            studentId: stuId,
            isActive: true,
            passwordHash: hashPassword('College@123'),
            additionalPasswordHashes: [hashPassword('Student@123')],
          });

          await tx.insert(schema.students).values({
            id: stuId,
            userId,
            registerNumber: regNo,
            name,
            email,
            phone: details.phone?.trim() || `+1 (555) 012-${randSuffix}`,
            departmentId: req.departmentId,
            classId,
            semester,
            enrollmentYear: 2024,
            dateOfBirth: details.dateOfBirth || '2004-05-15',
            bloodGroup: details.bloodGroup || 'O+',
            isActive: true,
          });

          targetId = stuId;
          targetName = name;
          targetIdentifier = regNo;
        } else if (req.targetType === 'TEACHER') {
          const details = (req.details as any) || {};
          const name = (details.name || 'New Teacher').trim();
          const randSuffix = Math.floor(6000 + Math.random() * 3000);
          const empId = details.employeeId?.trim() || `EMP-${randSuffix}`;
          const cleanName = name.toLowerCase().replace(/[^a-z0-9]/g, '');
          const facId = `fac-teacher-${cleanName}-${Date.now().toString().slice(-4)}`;
          const userId = `usr-teacher-${cleanName}-${Date.now().toString().slice(-4)}`;
          const email = details.email?.trim() || `${cleanName}@college.edu`;

          await tx.insert(schema.users).values({
            id: userId,
            username: empId.toLowerCase(),
            name,
            email,
            role: 'FACULTY',
            facultyPosition: 'TEACHER',
            departmentId: req.departmentId,
            facultyId: facId,
            isActive: true,
            passwordHash: hashPassword('College@123'),
            additionalPasswordHashes: [hashPassword('Teacher@123')],
          });

          await tx.insert(schema.faculty).values({
            id: facId,
            userId,
            employeeId: empId,
            name,
            email,
            phone: details.phone?.trim() || `+1 (555) 030-${randSuffix}`,
            departmentId: req.departmentId,
            position: 'TEACHER',
            qualification: details.qualification?.trim() || 'M.Tech / Ph.D.',
            designation: details.designation?.trim() || 'Assistant Professor',
            joiningDate: new Date().toISOString().split('T')[0],
            isActive: true,
          });

          targetId = facId;
          targetName = name;
          targetIdentifier = empId;
        }
      } else if (req.actionType === 'TERMINATE') {
        if (req.targetType === 'STUDENT' && req.targetId) {
          await tx
            .update(schema.students)
            .set({ isActive: false, updatedAt: new Date() })
            .where(eq(schema.students.id, req.targetId));

          const stu = await tx.select().from(schema.students).where(eq(schema.students.id, req.targetId)).limit(1);
          if (stu.length > 0 && stu[0].userId) {
            await tx
              .update(schema.users)
              .set({ isActive: false, updatedAt: new Date() })
              .where(eq(schema.users.id, stu[0].userId));
          }
        } else if (req.targetType === 'TEACHER' && req.targetId) {
          await tx
            .update(schema.faculty)
            .set({ isActive: false, updatedAt: new Date() })
            .where(eq(schema.faculty.id, req.targetId));

          const fac = await tx.select().from(schema.faculty).where(eq(schema.faculty.id, req.targetId)).limit(1);
          if (fac.length > 0 && fac[0].userId) {
            await tx
              .update(schema.users)
              .set({ isActive: false, updatedAt: new Date() })
              .where(eq(schema.users.id, fac[0].userId));
          }
        }
      }
    }

    const updatedRows = await tx
      .update(schema.rosterChangeRequests)
      .set({
        status,
        reviewedByFacultyId: reviewer.facultyId || reviewer.id,
        reviewedByName: reviewer.name,
        reviewedAt: new Date(),
        reviewRemarks: reviewRemarks?.trim() || (status === 'APPROVED' ? 'Approved by Principal' : 'Rejected by Principal'),
        targetId: targetId || null,
        targetName: targetName || null,
        targetIdentifier: targetIdentifier || null,
      })
      .where(eq(schema.rosterChangeRequests.id, requestId))
      .returning();

    const u = updatedRows[0];
    return {
      success: true,
      request: {
        id: u.id,
        targetType: u.targetType as any,
        actionType: u.actionType as any,
        departmentId: u.departmentId,
        requestedByFacultyId: u.requestedByFacultyId,
        requestedByName: u.requestedByName,
        requestedAt: u.requestedAt.toISOString(),
        status: u.status as any,
        reviewedByFacultyId: u.reviewedByFacultyId || undefined,
        reviewedByName: u.reviewedByName || undefined,
        reviewedAt: u.reviewedAt ? u.reviewedAt.toISOString() : undefined,
        reviewRemarks: u.reviewRemarks || undefined,
        targetId: u.targetId || undefined,
        targetName: u.targetName || undefined,
        targetIdentifier: u.targetIdentifier || undefined,
        details: u.details as any,
        reason: u.reason,
      },
    };
  });
}

export async function getRosterRequestsFromPg(filters?: {
  departmentId?: string;
  status?: string;
  targetType?: string;
}): Promise<RosterChangeRequest[]> {
  const pg = getDb();
  const conditions = [];
  if (filters?.departmentId) {
    conditions.push(eq(schema.rosterChangeRequests.departmentId, filters.departmentId));
  }
  if (filters?.status) {
    conditions.push(eq(schema.rosterChangeRequests.status, filters.status));
  }
  if (filters?.targetType) {
    conditions.push(eq(schema.rosterChangeRequests.targetType, filters.targetType));
  }

  const query = pg
    .select()
    .from(schema.rosterChangeRequests)
    .orderBy(desc(schema.rosterChangeRequests.requestedAt));

  const rows = conditions.length > 0 ? await query.where(and(...conditions)) : await query;

  return rows.map((r) => ({
    id: r.id,
    targetType: r.targetType as any,
    actionType: r.actionType as any,
    departmentId: r.departmentId,
    requestedByFacultyId: r.requestedByFacultyId,
    requestedByName: r.requestedByName,
    requestedAt: r.requestedAt.toISOString(),
    status: r.status as any,
    reviewedByFacultyId: r.reviewedByFacultyId || undefined,
    reviewedByName: r.reviewedByName || undefined,
    reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : undefined,
    reviewRemarks: r.reviewRemarks || undefined,
    targetId: r.targetId || undefined,
    targetName: r.targetName || undefined,
    targetIdentifier: r.targetIdentifier || undefined,
    details: r.details as any,
    reason: r.reason,
  }));
}
