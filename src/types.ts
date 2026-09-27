export type UserRole = 'ADMIN' | 'FACULTY' | 'STUDENT';
export type FacultyPosition = 'PRINCIPAL' | 'HOD' | 'TEACHER';
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
export type FacultyAttendanceStatus = 'PRESENT' | 'ABSENT' | 'LEAVE';
export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type AccountStatus = 'PENDING' | 'APPROVED' | 'ACTIVE' | 'INACTIVE' | 'REJECTED';
export type PasswordStatus = 'Temporary Password' | 'Password Changed' | 'Reset Required';

export interface User {
  id: string;
  username: string;
  name: string;
  email: string;
  role: UserRole;
  facultyPosition?: FacultyPosition;
  departmentId?: string;
  facultyId?: string;
  studentId?: string;
  isActive?: boolean;
  isClassTeacher?: boolean;
  classTeacherClassId?: string;
  accountStatus?: AccountStatus;
  mustChangePassword?: boolean;
  credentialsIssuedAt?: string;
  credentialsIssuedBy?: string;
  passwordChangedAt?: string;
  lastLoginAt?: string;
}

export interface CredentialSummaryItem {
  id: string;
  userId: string;
  name: string;
  identifier: string; // Register Number or Employee ID
  username: string;
  role: UserRole;
  facultyPosition?: FacultyPosition;
  departmentId: string;
  departmentName?: string;
  departmentCode?: string;
  classId?: string;
  className?: string;
  academicYear?: number;
  accountStatus: AccountStatus;
  isActive: boolean;
  mustChangePassword: boolean;
  passwordStatus: PasswordStatus;
  lastLoginAt?: string;
  credentialsIssuedAt?: string;
  credentialsIssuedBy?: string;
  passwordChangedAt?: string;
}

export interface IssuedCredentialSlip {
  name: string;
  identifier: string; // Register Number or Employee ID
  role: UserRole;
  facultyPosition?: FacultyPosition;
  departmentName: string;
  departmentCode: string;
  academicYearLabel?: string;
  subjectName?: string;
  username: string;
  temporaryPassword?: string;
  portalUrl: string;
  issuedAt: string;
  issuedByName: string;
  mustChangePassword: boolean;
}

export interface LoginResponse {
  success: boolean;
  token: string;
  user: User;
  redirectPath: string;
}

export type DepartmentType = 'ACADEMIC' | 'ADMINISTRATIVE';

export interface Department {
  id: string;
  code: string;
  name: string;
  hodFacultyId: string;
  established: number;
  location: string;
  type?: DepartmentType;
}

export interface OfficialDepartmentDefinition {
  id: string;
  code: string;
  name: string;
  type: DepartmentType;
  description?: string;
}

export const CATHOLICATE_OFFICIAL_UNITS: OfficialDepartmentDefinition[] = [
  { id: 'dept-eng', code: 'ENG', name: 'English', type: 'ACADEMIC' },
  { id: 'dept-mal', code: 'MAL', name: 'Malayalam', type: 'ACADEMIC' },
  { id: 'dept-hin', code: 'HIN', name: 'Hindi', type: 'ACADEMIC' },
  { id: 'dept-phy', code: 'PHY', name: 'Physics', type: 'ACADEMIC' },
  { id: 'dept-che', code: 'CHE', name: 'Chemistry', type: 'ACADEMIC' },
  { id: 'dept-ct',  code: 'CT',  name: 'Commerce & Tourism', type: 'ACADEMIC' },
  { id: 'dept-his', code: 'HIS', name: 'History', type: 'ACADEMIC' },
  { id: 'dept-mat', code: 'MAT', name: 'Mathematics', type: 'ACADEMIC' },
  { id: 'dept-bot', code: 'BOT', name: 'Botany', type: 'ACADEMIC' },
  { id: 'dept-zoo', code: 'ZOO', name: 'Zoology', type: 'ACADEMIC' },
  { id: 'dept-syr', code: 'SYR', name: 'Syriac', type: 'ACADEMIC' },
  { id: 'dept-eco', code: 'ECO', name: 'Economics', type: 'ACADEMIC' },
  { id: 'dept-ped', code: 'PED', name: 'Physical Education', type: 'ACADEMIC' },
  { id: 'dept-ca',  code: 'CA',  name: 'Computer Applications', type: 'ACADEMIC' },
  { id: 'dept-adm', code: 'ADM', name: 'Administrative Staff', type: 'ADMINISTRATIVE' },
];

export interface Programme {
  id: string;
  departmentId: string;
  name: string;
  code: string;
  level: 'UG' | 'PG' | 'DIPLOMA';
  durationYears: number;
  totalSemesters: number;
  isActive: boolean;
}

export interface ClassSection {
  id: string;
  name: string;
  departmentId: string;
  programmeId?: string; // Decoupled: Programme/Course identity (e.g. BA English, BSc Physics)
  programmeName?: string;
  semester: number;
  year?: number;
  yearLabel?: string;
  section?: string;
  academicYear: string;
}

export const CLASS_YEAR_DIVISIONS = [
  { year: 1, label: '1st Year', fullLabel: '1. 1st Year', semesters: [1, 2] },
  { year: 2, label: '2nd Year', fullLabel: '2. 2nd Year', semesters: [3, 4] },
  { year: 3, label: '3rd Year', fullLabel: '3. 3rd Year', semesters: [5, 6] },
  { year: 4, label: '4th Year', fullLabel: '4. 4th Year', semesters: [7, 8] },
] as const;

export function getClassYearDivision(semester: number): { year: number; label: string; fullLabel: string } {
  if (semester <= 2) return { year: 1, label: '1st Year', fullLabel: '1. 1st Year' };
  if (semester <= 4) return { year: 2, label: '2nd Year', fullLabel: '2. 2nd Year' };
  if (semester <= 6) return { year: 3, label: '3rd Year', fullLabel: '3. 3rd Year' };
  return { year: 4, label: '4th Year', fullLabel: '4. 4th Year' };
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  departmentId: string;
  semester: number;
  credits: number;
}

export interface Faculty {
  id: string;
  userId: string;
  employeeId: string;
  name: string;
  email: string;
  phone: string;
  departmentId: string;
  position: FacultyPosition;
  qualification: string;
  designation: string;
  joiningDate: string;
  subjectId?: string;
  subjectName?: string;
  subjectCode?: string;
}

export interface Student {
  id: string;
  userId: string;
  registerNumber: string;
  name: string;
  email: string;
  phone: string;
  departmentId: string;
  classId: string;
  semester: number;
  enrollmentYear: number;
  dateOfBirth: string;
  bloodGroup: string;
}

export interface FacultyAssignment {
  id: string;
  facultyId: string;
  departmentId: string;
  classId: string;
  subjectId: string;
}

export interface AttendanceRecord {
  id: string;
  attendanceSessionId?: string;
  sessionId?: string;
  date: string;
  time?: string;
  subjectId: string;
  classId: string;
  departmentId?: string;
  academicYear?: number;
  studentId: string;
  studentName?: string;
  studentRegNo?: string;
  status: AttendanceStatus;
  markedByFacultyId: string;
  markedByFacultyName?: string;
  markedAt: string;
  timeSlot?: string;
  remarks?: string;
}

export interface AttendanceSession {
  id: string;
  faculty_id: string;
  faculty_name: string;
  department_id: string;
  department_code: string;
  department_name: string;
  academic_year: number; // 1, 2, 3, 4
  academic_year_label: string; // e.g. "1st Year", "2nd Year", "3rd Year", "4th Year"
  class_id?: string;
  subject_id: string;
  subject_name: string;
  subject_code: string;
  date: string; // YYYY-MM-DD
  time: string; // e.g. "09:30 AM"
  timeSlot?: string;
  total_students: number;
  present_count: number;
  absent_count: number;
  late_count: number;
  excused_count: number;
  created_at: string;
  updated_at: string;
  created_by: string;
  last_modified_by?: string;
  last_modified_at?: string;
}

export interface ClassTeacherAssignment {
  id: string;
  faculty_id: string;
  faculty_name: string;
  department_id: string;
  academic_year: number; // 1, 2, 3, 4
  academic_session: string; // e.g. '2025-2026'
  is_active: boolean;
}

export type NotificationType =
  | 'ATTENDANCE_RECORDED'
  | 'MARK_DISTRIBUTION'
  | 'ATTENDANCE_WARNING'
  | 'LEAVE_APPROVAL'
  | 'ROSTER_CHANGE'
  | 'LEAVE_APPLICATION'
  | 'SYSTEM';

export interface AppNotification {
  id: string;
  recipient_user_id: string;
  recipient_faculty_id?: string;
  type: NotificationType;
  title: string;
  message: string;
  attendance_session_id?: string;
  is_read: boolean;
  created_at: string;
  metadata?: {
    departmentId?: string;
    departmentCode?: string;
    departmentName?: string;
    academicYear?: number;
    academicYearLabel?: string;
    subjectId?: string;
    subjectName?: string;
    subjectCode?: string;
    teacherName?: string;
    teacherId?: string;
    date?: string;
    time?: string;
    presentCount?: number;
    absentCount?: number;
    lateCount?: number;
    excusedCount?: number;
    totalCount?: number;
    // Mark distribution fields
    examId?: string;
    examName?: string;
    marksObtained?: number;
    maximumMark?: number;
    classAverage?: number;
    // Attendance warning fields
    attendancePercentage?: number;
    requiredPercentage?: number;
    classesAttended?: number;
    classesTotal?: number;
    // Leave approval fields
    leaveId?: string;
    leaveType?: string;
    leaveStatus?: 'APPROVED' | 'REJECTED' | 'PENDING';
    startDate?: string;
    endDate?: string;
    reviewedBy?: string;
    remarks?: string;
  };
}

export interface FacultyAttendanceRecord {
  id: string;
  facultyId: string;
  date: string;
  status: FacultyAttendanceStatus;
  remarks?: string;
}

export interface ExamAssessment {
  id: string;
  name: string;
  subjectId: string;
  classId: string;
  departmentId: string;
  maximumMark: number;
  examDate: string;
  createdByFacultyId: string;
}

export interface MarkResult {
  id: string;
  studentId: string;
  examId: string;
  markObtained: number;
  enteredAt: string;
}

export interface FacultyLeaveApplication {
  id: string;
  facultyId: string;
  departmentId: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: LeaveStatus;
  reviewedByFacultyId?: string;
  reviewRemarks?: string;
  appliedAt: string;
}

export interface CollegeOverviewStats {
  totalDepartments: number;
  totalFaculty: number;
  totalStudents: number;
  totalClasses: number;
  totalSubjects: number;
  overallStudentAttendancePercentage: number;
  overallFacultyAttendancePercentage: number;
  pendingFacultyLeavesCount: number;
  totalAssessmentsConducted: number;
}

export interface DepartmentOverviewStats {
  department: Department;
  hod: Faculty | null;
  totalTeachers: number;
  totalStudents: number;
  totalClasses: number;
  totalSubjects: number;
  averageStudentAttendancePercentage: number;
  averageFacultyAttendancePercentage: number;
  pendingLeaveRequestsCount: number;
}

export interface SubjectAttendanceSummary {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  totalSessions: number;
  attendedSessions: number;
  absentSessions: number;
  percentage: number;
  absentDates?: string[];
}

export interface StudentAcademicReport {
  student: Student;
  department: Department;
  classSection: ClassSection;
  overallAttendancePercentage: number;
  totalClassesAttended: number;
  totalClassesAbsent: number;
  totalClassesConducted: number;
  subjectAttendance: SubjectAttendanceSummary[];
  dailyRecords?: {
    date: string;
    timeSlot: string;
    subjectId: string;
    subjectName: string;
    status: AttendanceStatus;
  }[];
  examResults: {
    exam: ExamAssessment;
    subject: Subject;
    markObtained: number;
    maximumMark: number;
    percentage: number;
    grade: string;
    passed: boolean;
  }[];
}

export interface TeacherRecordDetails {
  faculty: Faculty;
  department: Department;
  assignedClasses: {
    classSection: ClassSection;
    subject: Subject;
    department: Department;
  }[];
  assignedStudents: Student[];
  totalAttendanceSessions: number;
  totalExamsCreated: number;
  assignments?: {
    assignment: FacultyAssignment;
    classSection: ClassSection;
    subject: Subject;
  }[];
  attendanceStats?: {
    totalDays: number;
    presentDays: number;
    absentDays: number;
    leaveDays: number;
    attendancePercentage: number;
    records: FacultyAttendanceRecord[];
  };
  leaves?: FacultyLeaveApplication[];
}

export interface AttendanceTrendPoint {
  date: string;
  formattedDate: string;
  studentAttendanceRate: number;
  studentPresent: number;
  studentTotal: number;
  facultyAttendanceRate: number;
  facultyPresent: number;
  facultyTotal: number;
}

export interface SecurityTestItem {
  id: string;
  title: string;
  description: string;
  actor: {
    username: string;
    role: string;
    description: string;
  };
  endpoint: string;
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  payload?: Record<string, unknown>;
  expectedStatus: 403 | 200;
  testType: 'BLOCKED' | 'ALLOWED';
  category: string;
}

export interface SecurityTestResult {
  id: string;
  title: string;
  testType: 'BLOCKED' | 'ALLOWED';
  expectedStatus: number;
  actualStatus: number;
  passed: boolean;
  message: string;
  details?: unknown;
}

export type RosterTargetType = 'STUDENT' | 'TEACHER';
export type RosterActionType = 'ADD' | 'TERMINATE';
export type RosterRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface RosterChangeDetails {
  name?: string;
  email?: string;
  phone?: string;
  // Student fields
  classId?: string;
  semester?: number;
  registerNumber?: string;
  dateOfBirth?: string;
  bloodGroup?: string;
  // Teacher fields
  designation?: string;
  qualification?: string;
  employeeId?: string;
}

export interface RosterChangeRequest {
  id: string;
  targetType: RosterTargetType;
  actionType: RosterActionType;
  departmentId: string;
  requestedByFacultyId: string;
  requestedByName: string;
  requestedAt: string;
  status: RosterRequestStatus;
  reviewedByFacultyId?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewRemarks?: string;
  // If TERMINATE
  targetId?: string;
  targetName?: string;
  targetIdentifier?: string;
  // If ADD
  details?: RosterChangeDetails;
  reason: string;
}
