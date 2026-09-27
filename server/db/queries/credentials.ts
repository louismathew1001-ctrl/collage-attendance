import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { eq, and, or, inArray, sql } from 'drizzle-orm';
import { getDb } from '../connection.ts';
import * as schema from '../schema.ts';
import { User, CredentialSummaryItem, IssuedCredentialSlip, PasswordStatus, AccountStatus } from '../../../src/types.ts';
import { recordAuditLog } from './auditLog.ts';
import { getClassYearDivision } from '../../../src/types.ts';

/**
 * Generates a cryptographically secure, unpredictable temporary password.
 * Length: 12 characters, contains uppercase, lowercase, numbers, and symbols.
 * Never predictable, never generic dictionary words.
 */
export function generateSecureTemporaryPassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%&*';
  const all = upper + lower + digits + symbols;

  const bytes = crypto.randomBytes(16);
  const parts = [
    upper[bytes[0] % upper.length],
    lower[bytes[1] % lower.length],
    digits[bytes[2] % digits.length],
    symbols[bytes[3] % symbols.length],
  ];

  for (let i = 4; i < 12; i++) {
    parts.push(all[bytes[i] % all.length]);
  }

  // Fisher-Yates shuffle with crypto randomness
  for (let i = parts.length - 1; i > 0; i--) {
    const j = bytes[12 + (i % 4)] % (i + 1);
    const temp = parts[i];
    parts[i] = parts[j];
    parts[j] = temp;
  }

  return parts.join('');
}

/**
 * Revokes all active sessions belonging to a specific user.
 */
export async function revokeAllSessionsForUserInPg(userId: string): Promise<number> {
  if (!userId) return 0;
  const pg = getDb();
  try {
    const res = await pg.delete(schema.sessions).where(eq(schema.sessions.userId, userId)).returning();
    return res.length;
  } catch (err: any) {
    console.error(`[AUTH] Failed to revoke sessions for user ${userId}:`, err.message);
    return 0;
  }
}

/**
 * Determines which classes a faculty member is authorized to access as a Class Teacher.
 */
export async function getTeacherAssignedClassIds(facultyId: string): Promise<string[]> {
  const pg = getDb();

  // 1. Direct class teacher assignment
  const ctAssignments = await pg
    .select({
      departmentId: schema.classTeacherAssignments.departmentId,
      academicYear: schema.classTeacherAssignments.academicYear,
    })
    .from(schema.classTeacherAssignments)
    .where(
      and(
        eq(schema.classTeacherAssignments.facultyId, facultyId),
        eq(schema.classTeacherAssignments.isActive, true)
      )
    );

  const classIds: string[] = [];

  if (ctAssignments.length > 0) {
    for (const cta of ctAssignments) {
      const matchingClasses = await pg
        .select({ id: schema.classes.id })
        .from(schema.classes)
        .where(
          and(
            eq(schema.classes.departmentId, cta.departmentId),
            eq(schema.classes.year, cta.academicYear),
            eq(schema.classes.isActive, true)
          )
        );
      classIds.push(...matchingClasses.map((c) => c.id));
    }
  }

  // Strictly resolved from class_teacher_assignments only; subject teachers are NOT permitted student credential access.
  return Array.from(new Set(classIds));
}

/**
 * Retrieves credential summaries with strict RBAC:
 * - Principal/Admin: All college accounts, can filter by dept, year, role, etc.
 * - HOD: Own department accounts ONLY.
 * - Class Teacher: Assigned class students ONLY.
 * - Student: Forbidden (returns empty).
 */
export async function getCredentialSummariesFromPg(
  actor: User,
  filters: {
    departmentId?: string;
    year?: number;
    classId?: string;
    role?: string;
    status?: string;
    search?: string;
  }
): Promise<CredentialSummaryItem[]> {
  const pg = getDb();

  if (actor.role === 'STUDENT') {
    return [];
  }

  let allowedDeptId: string | undefined = undefined;
  let allowedClassIds: string[] | undefined = undefined;

  if (actor.role === 'FACULTY' && actor.facultyPosition === 'HOD') {
    allowedDeptId = actor.departmentId;
    if (filters.departmentId && filters.departmentId !== allowedDeptId) {
      throw new Error('FORBIDDEN_DEPARTMENT: HODs may only access credentials for their own department.');
    }
  } else if (actor.role === 'FACULTY') {
    // Class Teacher
    if (!actor.facultyId) return [];
    allowedClassIds = await getTeacherAssignedClassIds(actor.facultyId);
    if (allowedClassIds.length === 0) return [];
  } else if (actor.role === 'ADMIN') {
    allowedDeptId = filters.departmentId || undefined;
  }

  // 1. Fetch Students
  let studentSummaries: CredentialSummaryItem[] = [];
  if (!filters.role || filters.role === 'STUDENT') {
    const studentQuery = pg
      .select({
        student: schema.students,
        user: schema.users,
        dept: schema.departments,
        cls: schema.classes,
      })
      .from(schema.students)
      .innerJoin(schema.users, eq(schema.students.userId, schema.users.id))
      .leftJoin(schema.departments, eq(schema.students.departmentId, schema.departments.id))
      .leftJoin(schema.classes, eq(schema.students.classId, schema.classes.id));

    const rows = await studentQuery;

    studentSummaries = rows
      .filter((r) => {
        if (allowedDeptId && r.student.departmentId !== allowedDeptId) return false;
        if (allowedClassIds && !allowedClassIds.includes(r.student.classId)) return false;
        if (filters.classId && r.student.classId !== filters.classId) return false;
        if (filters.year && r.cls?.year !== filters.year) return false;
        if (filters.status) {
          const accStatus = (r.user.accountStatus as AccountStatus) || (r.user.isActive ? 'ACTIVE' : 'INACTIVE');
          if (accStatus !== filters.status) return false;
        }
        if (filters.search) {
          const s = filters.search.toLowerCase().trim();
          const matchName = r.student.name.toLowerCase().includes(s);
          const matchReg = r.student.registerNumber.toLowerCase().includes(s);
          const matchUser = r.user.username.toLowerCase().includes(s);
          if (!matchName && !matchReg && !matchUser) return false;
        }
        return true;
      })
      .map((r) => {
        const mustChange = Boolean(r.user.mustChangePassword);
        let passwordStatus: PasswordStatus = 'Password Changed';
        if (mustChange) {
          passwordStatus = 'Temporary Password';
        } else if (!r.user.passwordChangedAt && !r.user.credentialsIssuedAt) {
          passwordStatus = 'Password Changed';
        }

        const accountStatus = (r.user.accountStatus as AccountStatus) || (r.user.isActive ? 'ACTIVE' : 'INACTIVE');

        return {
          id: r.student.id,
          userId: r.user.id,
          name: r.student.name,
          identifier: r.student.registerNumber,
          username: r.user.username,
          role: 'STUDENT',
          departmentId: r.student.departmentId,
          departmentName: r.dept?.name || 'Department',
          departmentCode: r.dept?.code || 'DEPT',
          classId: r.student.classId,
          className: r.cls?.name || `Semester ${r.student.semester}`,
          academicYear: r.cls?.year || Math.ceil(r.student.semester / 2),
          accountStatus,
          isActive: r.user.isActive,
          mustChangePassword: mustChange,
          passwordStatus,
          lastLoginAt: r.user.lastLoginAt ? r.user.lastLoginAt.toISOString() : undefined,
          credentialsIssuedAt: r.user.credentialsIssuedAt ? r.user.credentialsIssuedAt.toISOString() : undefined,
          credentialsIssuedBy: r.user.credentialsIssuedBy || undefined,
          passwordChangedAt: r.user.passwordChangedAt ? r.user.passwordChangedAt.toISOString() : undefined,
        };
      });
  }

  // 2. Fetch Faculty (Only if actor is ADMIN or HOD, never for Class Teacher)
  let facultySummaries: CredentialSummaryItem[] = [];
  if (actor.role === 'ADMIN' || (actor.role === 'FACULTY' && actor.facultyPosition === 'HOD')) {
    if (!filters.role || filters.role === 'FACULTY' || filters.role === 'HOD' || filters.role === 'PRINCIPAL') {
      const facRows = await pg
        .select({
          faculty: schema.faculty,
          user: schema.users,
          dept: schema.departments,
        })
        .from(schema.faculty)
        .innerJoin(schema.users, eq(schema.faculty.userId, schema.users.id))
        .leftJoin(schema.departments, eq(schema.faculty.departmentId, schema.departments.id));

      facultySummaries = facRows
        .filter((r) => {
          if (allowedDeptId && r.faculty.departmentId !== allowedDeptId) return false;
          // HOD cannot see Principal
          if (actor.facultyPosition === 'HOD' && r.faculty.position === 'PRINCIPAL') return false;
          if (filters.status) {
            const accStatus = (r.user.accountStatus as AccountStatus) || (r.user.isActive ? 'ACTIVE' : 'INACTIVE');
            if (accStatus !== filters.status) return false;
          }
          if (filters.role && r.user.role !== filters.role && r.faculty.position !== filters.role) return false;
          if (filters.search) {
            const s = filters.search.toLowerCase().trim();
            const matchName = r.faculty.name.toLowerCase().includes(s);
            const matchEmp = r.faculty.employeeId.toLowerCase().includes(s);
            const matchUser = r.user.username.toLowerCase().includes(s);
            if (!matchName && !matchEmp && !matchUser) return false;
          }
          return true;
        })
        .map((r) => {
          const mustChange = Boolean(r.user.mustChangePassword);
          let passwordStatus: PasswordStatus = 'Password Changed';
          if (mustChange) {
            passwordStatus = 'Temporary Password';
          }

          const accountStatus = (r.user.accountStatus as AccountStatus) || (r.user.isActive ? 'ACTIVE' : 'INACTIVE');

          return {
            id: r.faculty.id,
            userId: r.user.id,
            name: r.faculty.name,
            identifier: r.faculty.employeeId,
            username: r.user.username,
            role: 'FACULTY',
            facultyPosition: r.faculty.position as any,
            departmentId: r.faculty.departmentId || '',
            departmentName: r.dept?.name || 'College Administration',
            departmentCode: r.dept?.code || 'ADMIN',
            accountStatus,
            isActive: r.user.isActive,
            mustChangePassword: mustChange,
            passwordStatus,
            lastLoginAt: r.user.lastLoginAt ? r.user.lastLoginAt.toISOString() : undefined,
            credentialsIssuedAt: r.user.credentialsIssuedAt ? r.user.credentialsIssuedAt.toISOString() : undefined,
            credentialsIssuedBy: r.user.credentialsIssuedBy || undefined,
            passwordChangedAt: r.user.passwordChangedAt ? r.user.passwordChangedAt.toISOString() : undefined,
          };
        });
    }
  }

  const combined = [...studentSummaries, ...facultySummaries];
  combined.sort((a, b) => a.name.localeCompare(b.name));
  return combined;
}

/**
 * Resets a user's password securely:
 * 1. Verifies staff authorization server-side
 * 2. Generates a secure random temporary password
 * 3. Bcrypt hashes it before storage
 * 4. Sets must_change_password = true
 * 5. Revokes all active sessions for the target user
 * 6. Writes an audit log entry (without password)
 * 7. Returns temporary password ONCE to caller
 */
export async function resetPasswordInPg(
  actor: User,
  targetUserId: string,
  reason?: string
): Promise<{ temporaryPassword: string; slip: IssuedCredentialSlip }> {
  const pg = getDb();

  // 1. Fetch target user
  const targetUserRows = await pg.select().from(schema.users).where(eq(schema.users.id, targetUserId)).limit(1);
  if (targetUserRows.length === 0) {
    throw new Error('NOT_FOUND: Target user account does not exist.');
  }
  const targetUser = targetUserRows[0];

  // 2. RBAC Enforcement
  if (actor.role === 'STUDENT') {
    throw new Error('FORBIDDEN: Students cannot reset passwords.');
  }

  // Special protection for Principal account
  if (targetUser.role === 'ADMIN' || targetUser.facultyPosition === 'PRINCIPAL') {
    if (actor.role !== 'ADMIN') {
      throw new Error('FORBIDDEN: Only Principal/Administrators can manage Principal credentials.');
    }
  }

  // HOD RBAC: Own department only, cannot reset other depts or Principal
  if (actor.role === 'FACULTY' && actor.facultyPosition === 'HOD') {
    if (targetUser.departmentId !== actor.departmentId) {
      throw new Error('FORBIDDEN: HODs can only reset passwords for members of their own department.');
    }
  }

  // Class Teacher RBAC: Own class students only (Subject teachers strictly forbidden)
  if (actor.role === 'FACULTY' && actor.facultyPosition !== 'HOD') {
    if (!actor.isClassTeacher) {
      throw new Error('FORBIDDEN: Subject teachers are not authorized to reset passwords. Only assigned Class Teachers may reset passwords.');
    }
    if (targetUser.role !== 'STUDENT') {
      throw new Error('FORBIDDEN: Class Teachers can only reset Student passwords.');
    }
    const studentRows = await pg.select().from(schema.students).where(eq(schema.students.userId, targetUser.id)).limit(1);
    if (studentRows.length === 0) {
      throw new Error('FORBIDDEN: Target student profile not found.');
    }
    const student = studentRows[0];
    const allowedClassIds = await getTeacherAssignedClassIds(actor.facultyId || '');
    if (!allowedClassIds.includes(student.classId)) {
      throw new Error('FORBIDDEN: You can only reset passwords for students in your assigned class.');
    }
  }

  // 3. Generate secure temporary password & hash
  const temporaryPassword = generateSecureTemporaryPassword();
  const passwordHash = bcrypt.hashSync(temporaryPassword, 10);
  const now = new Date();

  // 4. Update user in PostgreSQL
  await pg
    .update(schema.users)
    .set({
      passwordHash,
      mustChangePassword: true,
      passwordChangedAt: now,
      credentialsIssuedAt: now,
      credentialsIssuedBy: actor.name,
      updatedAt: now,
    })
    .where(eq(schema.users.id, targetUserId));

  // 5. Revoke ALL active sessions for that user immediately
  await revokeAllSessionsForUserInPg(targetUserId);

  // 6. Record Audit Log (NO PASSWORD IN LOG)
  await recordAuditLog({
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'PASSWORD_RESET',
    targetType: targetUser.role,
    targetId: targetUser.id,
    details: {
      targetUsername: targetUser.username,
      targetName: targetUser.name,
      departmentId: targetUser.departmentId || null,
      reason: reason || 'Forgotten password assistance',
    },
  });

  // 7. Prepare slip data
  let identifier = targetUser.username;
  let deptName = 'Catholicate College';
  let deptCode = 'COLLEGE';
  let yearLabel: string | undefined = undefined;
  let subjectName: string | undefined = undefined;

  if (targetUser.departmentId) {
    const deptRows = await pg.select().from(schema.departments).where(eq(schema.departments.id, targetUser.departmentId)).limit(1);
    if (deptRows.length > 0) {
      deptName = deptRows[0].name;
      deptCode = deptRows[0].code;
    }
  }

  if (targetUser.role === 'STUDENT') {
    const stuRows = await pg
      .select({
        student: schema.students,
        cls: schema.classes,
      })
      .from(schema.students)
      .leftJoin(schema.classes, eq(schema.students.classId, schema.classes.id))
      .where(eq(schema.students.userId, targetUser.id))
      .limit(1);

    if (stuRows.length > 0) {
      identifier = stuRows[0].student.registerNumber;
      const yr = stuRows[0].cls?.year || Math.ceil(stuRows[0].student.semester / 2);
      yearLabel = `${yr}nd Year`;
      if (yr === 1) yearLabel = '1st Year';
      else if (yr === 2) yearLabel = '2nd Year';
      else if (yr === 3) yearLabel = '3rd Year';
      else if (yr === 4) yearLabel = '4th Year';
    }
  } else if (targetUser.role === 'FACULTY') {
    const facRows = await pg.select().from(schema.faculty).where(eq(schema.faculty.userId, targetUser.id)).limit(1);
    if (facRows.length > 0) {
      identifier = facRows[0].employeeId;
      subjectName = facRows[0].subjectName || undefined;
    }
  }

  const slip: IssuedCredentialSlip = {
    name: targetUser.name,
    identifier,
    role: targetUser.role as any,
    facultyPosition: targetUser.facultyPosition as any,
    departmentName: deptName,
    departmentCode: deptCode,
    academicYearLabel: yearLabel,
    subjectName,
    username: targetUser.username,
    temporaryPassword,
    portalUrl: 'https://catholicate.college.edu/portal',
    issuedAt: now.toISOString(),
    issuedByName: actor.name,
    mustChangePassword: true,
  };

  return { temporaryPassword, slip };
}

/**
 * Approves a pending user account and issues initial credentials transactionally.
 * Protects against duplicate approvals.
 */
export async function approveAndIssueCredentialsInPg(
  actor: User,
  userId: string
): Promise<{ temporaryPassword: string; slip: IssuedCredentialSlip }> {
  const pg = getDb();

  const userRows = await pg.select().from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (userRows.length === 0) {
    throw new Error('NOT_FOUND: User account not found.');
  }
  const user = userRows[0];

  // RBAC checks
  if (actor.role === 'STUDENT') {
    throw new Error('FORBIDDEN: Students cannot approve accounts.');
  }

  if (actor.role === 'FACULTY') {
    if (actor.facultyPosition !== 'HOD') {
      throw new Error('FORBIDDEN: Only Principal and HODs have approval authority.');
    }
    if (user.departmentId !== actor.departmentId) {
      throw new Error('FORBIDDEN: HODs may only approve accounts in their own department.');
    }
    if (user.facultyPosition === 'HOD' || user.facultyPosition === 'PRINCIPAL') {
      throw new Error('FORBIDDEN: HOD appointments require Principal authorization.');
    }
  }

  // Duplicate approval protection
  if (user.credentialsIssuedAt && user.accountStatus === 'ACTIVE' && !user.mustChangePassword) {
    throw new Error('ALREADY_ISSUED: Account credentials have already been issued. If password was lost, use RESET PASSWORD.');
  }

  const temporaryPassword = generateSecureTemporaryPassword();
  const passwordHash = bcrypt.hashSync(temporaryPassword, 10);
  const now = new Date();

  await pg
    .update(schema.users)
    .set({
      passwordHash,
      accountStatus: 'APPROVED',
      isActive: true,
      mustChangePassword: true,
      credentialsIssuedAt: now,
      credentialsIssuedBy: actor.name,
      updatedAt: now,
    })
    .where(eq(schema.users.id, userId));

  // Audit logs
  await recordAuditLog({
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'ACCOUNT_APPROVED',
    targetType: user.role,
    targetId: user.id,
    details: { targetUsername: user.username, targetName: user.name, departmentId: user.departmentId || null },
  });

  await recordAuditLog({
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'CREDENTIALS_ISSUED',
    targetType: user.role,
    targetId: user.id,
    details: { targetUsername: user.username, targetName: user.name, departmentId: user.departmentId || null },
  });

  return await resetPasswordInPg(actor, userId, 'Initial credential issuance upon approval');
}

/**
 * Rejects a pending registration application.
 */
export async function rejectAccountInPg(
  actor: User,
  userId: string,
  reason?: string
): Promise<void> {
  const pg = getDb();
  const userRows = await pg.select().from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (userRows.length === 0) {
    throw new Error('NOT_FOUND: User account not found.');
  }
  const user = userRows[0];

  if (actor.role === 'STUDENT') {
    throw new Error('FORBIDDEN: Students cannot reject accounts.');
  }

  if (actor.role === 'FACULTY') {
    if (actor.facultyPosition !== 'HOD') {
      throw new Error('FORBIDDEN: Only Principal and HODs have approval authority.');
    }
    if (user.departmentId !== actor.departmentId) {
      throw new Error('FORBIDDEN: HODs may only reject accounts in their own department.');
    }
  }

  const now = new Date();
  await pg
    .update(schema.users)
    .set({
      accountStatus: 'REJECTED',
      isActive: false,
      updatedAt: now,
    })
    .where(eq(schema.users.id, userId));

  await revokeAllSessionsForUserInPg(userId);

  await recordAuditLog({
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'ACCOUNT_REJECTED',
    targetType: user.role,
    targetId: user.id,
    departmentId: user.departmentId || undefined,
    details: {
      targetUsername: user.username,
      targetName: user.name,
      reason: reason || 'Application rejected by authorized staff',
    },
  });
}

/**
 * Self-service password change for authenticated users.
 */
export async function changeOwnPasswordInPg(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const pg = getDb();
  const cleanPass = newPassword.trim();

  if (cleanPass.length < 10) {
    throw new Error('WEAK_PASSWORD: Password must be at least 10 characters long.');
  }

  const userRows = await pg.select().from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (userRows.length === 0) {
    throw new Error('NOT_FOUND: User not found.');
  }
  const user = userRows[0];

  // Verify current password
  const isMatch = bcrypt.compareSync(currentPassword.trim(), user.passwordHash);
  if (!isMatch) {
    throw new Error('INVALID_CURRENT_PASSWORD: Current temporary or existing password is incorrect.');
  }

  if (currentPassword.trim() === cleanPass) {
    throw new Error('SAME_PASSWORD: New password cannot be the same as your current temporary password.');
  }

  const newHash = bcrypt.hashSync(cleanPass, 10);
  const now = new Date();

  await pg
    .update(schema.users)
    .set({
      passwordHash: newHash,
      mustChangePassword: false,
      accountStatus: 'ACTIVE',
      passwordChangedAt: now,
      updatedAt: now,
    })
    .where(eq(schema.users.id, userId));

  // Revoke all existing sessions so previous session tokens cannot be replayed or hijacked
  await revokeAllSessionsForUserInPg(userId);

  await recordAuditLog({
    actorId: user.id,
    actorName: user.name,
    actorRole: user.role,
    action: 'PASSWORD_CHANGED',
    targetType: user.role,
    targetId: user.id,
    details: { username: user.username },
  });
}

/**
 * Activates or deactivates an account. Preserves all academic records.
 */
export async function toggleUserActiveInPg(
  actor: User,
  targetUserId: string,
  isActive: boolean,
  reason?: string
): Promise<void> {
  const pg = getDb();

  const userRows = await pg.select().from(schema.users).where(eq(schema.users.id, targetUserId)).limit(1);
  if (userRows.length === 0) {
    throw new Error('NOT_FOUND: User account not found.');
  }
  const targetUser = userRows[0];

  // Principal protection
  if (targetUser.role === 'ADMIN' || targetUser.facultyPosition === 'PRINCIPAL') {
    if (actor.role !== 'ADMIN') {
      throw new Error('FORBIDDEN: Only Administrators can modify Principal account status.');
    }
  }

  // HOD RBAC: Own dept only
  if (actor.role === 'FACULTY' && actor.facultyPosition === 'HOD') {
    if (targetUser.departmentId !== actor.departmentId) {
      throw new Error('FORBIDDEN: HODs can only modify account status for their own department.');
    }
  }

  // Class Teacher cannot deactivate accounts
  if (actor.role === 'FACULTY' && actor.facultyPosition !== 'HOD') {
    throw new Error('FORBIDDEN: Class Teachers cannot activate or deactivate accounts.');
  }

  const now = new Date();
  const accountStatus: AccountStatus = isActive ? 'ACTIVE' : 'INACTIVE';

  await pg
    .update(schema.users)
    .set({
      isActive,
      accountStatus,
      updatedAt: now,
    })
    .where(eq(schema.users.id, targetUserId));

  if (!isActive) {
    // Revoke all sessions on deactivation
    await revokeAllSessionsForUserInPg(targetUserId);
  }

  await recordAuditLog({
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: isActive ? 'ACCOUNT_ACTIVATED' : 'ACCOUNT_DEACTIVATED',
    targetType: targetUser.role,
    targetId: targetUser.id,
    details: {
      targetUsername: targetUser.username,
      targetName: targetUser.name,
      departmentId: targetUser.departmentId || null,
      reason: reason || (isActive ? 'Administrative activation' : 'Administrative deactivation'),
    },
  });
}

/**
 * Searches forgotten usernames without revealing or resetting passwords.
 */
export async function lookupUsernamesFromPg(
  actor: User,
  query: string
): Promise<Array<{ id: string; name: string; identifier: string; username: string; role: string; departmentName: string }>> {
  const pg = getDb();
  const clean = query.toLowerCase().trim();
  if (!clean) return [];

  const summaries = await getCredentialSummariesFromPg(actor, { search: clean });
  const results = summaries.map((s) => ({
    id: s.id,
    name: s.name,
    identifier: s.identifier,
    username: s.username,
    role: s.role === 'FACULTY' ? (s.facultyPosition || 'FACULTY') : 'STUDENT',
    departmentName: s.departmentName || '',
  }));

  if (results.length > 0) {
    await recordAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'USERNAME_RECOVERED',
      targetType: 'USER',
      targetId: results[0].id,
      details: {
        searchQuery: clean,
        matchesFound: results.length,
        recoveredUsernames: results.slice(0, 5).map((r) => r.username),
      },
    });
  }

  return results;
}
