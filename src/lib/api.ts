import {
  User,
  LoginResponse,
  Department,
  ClassSection,
  Subject,
  Faculty,
  Student,
  FacultyAssignment,
  AttendanceRecord,
  AttendanceSession,
  ClassTeacherAssignment,
  AppNotification,
  AttendanceStatus,
  FacultyAttendanceRecord,
  ExamAssessment,
  MarkResult,
  FacultyLeaveApplication,
  CollegeOverviewStats,
  DepartmentOverviewStats,
  StudentAcademicReport,
  TeacherRecordDetails,
  SecurityTestResult,
  AttendanceTrendPoint,
  RosterChangeRequest,
  RosterChangeDetails,
  RosterTargetType,
  RosterActionType,
  CredentialSummaryItem,
  IssuedCredentialSlip,
} from '../types.ts';

class ApiClient {
  private currentUsername: string = 'principal';
  private token: string | null = null;

  constructor() {
    try {
      this.token = localStorage.getItem('college_auth_token') || sessionStorage.getItem('college_auth_token');
    } catch {
      this.token = null;
    }
  }

  public setToken(token: string | null, rememberMe = true) {
    this.token = token;
    try {
      if (token) {
        if (rememberMe) {
          localStorage.setItem('college_auth_token', token);
          sessionStorage.removeItem('college_auth_token');
        } else {
          sessionStorage.setItem('college_auth_token', token);
          localStorage.removeItem('college_auth_token');
        }
      } else {
        localStorage.removeItem('college_auth_token');
        sessionStorage.removeItem('college_auth_token');
      }
    } catch {
      // ignore
    }
  }

  public getToken(): string | null {
    if (this.token) return this.token;
    try {
      return localStorage.getItem('college_auth_token') || sessionStorage.getItem('college_auth_token');
    } catch {
      return null;
    }
  }

  public setUsername(username: string) {
    this.currentUsername = username;
    try {
      localStorage.setItem('college_active_username', username);
    } catch {
      // ignore
    }
  }

  public getUsername(): string {
    try {
      return localStorage.getItem('college_active_username') || this.currentUsername;
    } catch {
      return this.currentUsername;
    }
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const token = this.getToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      'x-username': this.getUsername(),
      ...(options.headers as Record<string, string>),
    };

    const response = await fetch(endpoint, {
      ...options,
      headers,
    });

    const contentType = response.headers.get('content-type') || '';

    if (!response.ok) {
      let errMsg = `Request failed with status ${response.status} (${response.statusText})`;
      let errJson = null;
      if (contentType.includes('application/json')) {
        errJson = await response.json().catch(() => null);
        if (errJson?.error) errMsg = errJson.error;
      } else {
        const text = await response.text().catch(() => '');
        if (text && text.length < 200 && !text.includes('<!doctype') && !text.includes('<html')) {
          errMsg = text;
        }
      }
      const error: any = new Error(errMsg);
      error.status = response.status;
      error.data = errJson;
      throw error;
    }

    if (!contentType.includes('application/json')) {
      return { success: true } as any;
    }

    return response.json();
  }

  // Auth & Personas
  public async getPersonas(): Promise<{ personas: (User & { detail: string })[] }> {
    return this.request('/api/auth/personas');
  }

  public async getMe(): Promise<{ user: User; redirectPath?: string }> {
    return this.request('/api/auth/me');
  }

  public async loginWithCredentials(
    identifier: string,
    password: string,
    rememberMe = false,
  ): Promise<LoginResponse> {
    const res = await this.request<LoginResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password, rememberMe }),
    });
    if (res.token) {
      this.setToken(res.token, rememberMe);
      this.setUsername(res.user.username);
    }
    return res;
  }

  public async logout(): Promise<{ success: boolean; message: string }> {
    try {
      const res = await this.request<{ success: boolean; message: string }>('/api/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ token: this.getToken() }),
      });
      return res;
    } catch {
      // Logout must always complete cleanly client-side even if network is offline
      return { success: true, message: 'Session terminated.' };
    } finally {
      this.setToken(null);
      localStorage.removeItem('college_active_username');
    }
  }

  public async login(username: string): Promise<{ success: boolean; user: User }> {
    this.setUsername(username);
    return this.request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username }),
    });
  }

  public async resetDatabase(): Promise<{ success: boolean; message: string }> {
    return this.request('/api/database/reset', { method: 'POST' });
  }

  public async emptyDatabase(): Promise<{ success: boolean; message: string }> {
    return this.request('/api/database/empty', { method: 'POST' });
  }

  public async populateSampleDatabase(): Promise<{ success: boolean; message: string }> {
    return this.request('/api/database/populate-sample', { method: 'POST' });
  }

  public async getDatabaseStatus(): Promise<{
    totalStudents: number;
    totalFaculty: number;
    totalDepartments: number;
    isEmpty: boolean;
  }> {
    return this.request('/api/database/status');
  }

  // Overviews
  public async getCollegeOverview(): Promise<{ stats: CollegeOverviewStats }> {
    return this.request('/api/college/overview');
  }

  public async getDepartmentOverview(deptId: string): Promise<{ stats: DepartmentOverviewStats }> {
    return this.request(`/api/departments/${deptId}/overview`);
  }

  // Entities
  public async getDepartments(): Promise<{ departments: Department[] }> {
    return this.request('/api/departments');
  }

  public async getDepartment(deptId: string): Promise<{ department: Department }> {
    return this.request(`/api/departments/${deptId}`);
  }

  public async getClasses(): Promise<{ classes: ClassSection[] }> {
    return this.request('/api/classes');
  }

  public async getSubjects(): Promise<{ subjects: Subject[] }> {
    return this.request('/api/subjects');
  }

  public async getFaculty(): Promise<{ faculty: Faculty[] }> {
    return this.request('/api/faculty');
  }

  public async getFacultyDetail(facultyId: string): Promise<{ faculty: Faculty; assignments: FacultyAssignment[] }> {
    return this.request(`/api/faculty/${facultyId}`);
  }

  public async getTeacherDetails(facultyId: string): Promise<{ details: TeacherRecordDetails }> {
    return this.request(`/api/faculty/${facultyId}/details`);
  }

  public async getAssignments(): Promise<{ assignments: FacultyAssignment[] }> {
    return this.request('/api/assignments');
  }

  public async getStudents(params?: { classId?: string; departmentId?: string }): Promise<{ students: Student[] }> {
    const search = new URLSearchParams();
    if (params?.classId) search.set('classId', params.classId);
    if (params?.departmentId) search.set('departmentId', params.departmentId);
    const qs = search.toString() ? `?${search.toString()}` : '';
    return this.request(`/api/students${qs}`);
  }

  public async getStudent(studentId: string): Promise<{ student: Student }> {
    return this.request(`/api/students/${studentId}`);
  }

  public async getStudentAcademicReport(studentId: string): Promise<{ report: StudentAcademicReport }> {
    return this.request(`/api/students/${studentId}/academic-report`);
  }

  // Attendance
  public async getStudentAttendance(params?: {
    classId?: string;
    subjectId?: string;
    date?: string;
    studentId?: string;
    departmentId?: string;
  }): Promise<{ attendance: AttendanceRecord[] }> {
    const search = new URLSearchParams();
    if (params?.classId) search.set('classId', params.classId);
    if (params?.subjectId) search.set('subjectId', params.subjectId);
    if (params?.date) search.set('date', params.date);
    if (params?.studentId) search.set('studentId', params.studentId);
    if (params?.departmentId) search.set('departmentId', params.departmentId);
    const qs = search.toString() ? `?${search.toString()}` : '';
    return this.request(`/api/attendance/students${qs}`);
  }

  public async submitStudentAttendance(payload: {
    classId: string;
    subjectId: string;
    date: string;
    records: { studentId: string; status: AttendanceStatus; remarks?: string }[];
  }): Promise<{ success: boolean; savedCount: number; records: AttendanceRecord[] }> {
    return this.request('/api/attendance/students', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  public async updateStudentAttendance(
    id: string,
    status: AttendanceStatus,
  ): Promise<{ success: boolean; record: AttendanceRecord }> {
    return this.request(`/api/attendance/students/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  // --- College-Wide Teacher Attendance System ---
  public async getTeacherAttendanceContext(): Promise<{
    teacher: {
      id: string;
      name: string;
      employeeId: string;
      departmentId: string;
      position: string;
      designation: string;
    };
    subject: {
      id: string;
      name: string;
      code: string;
      departmentId: string;
    } | null;
    departments: { id: string; name: string; code: string }[];
    academicYears: { year: number; label: string }[];
    teachingAssignments?: {
      classId: string;
      className: string;
      subjectId: string;
      subjectName: string;
      subjectCode: string;
      semester?: number;
      isSubstitute?: boolean;
      substituteReason?: string;
    }[];
    classTeacherAssignments?: {
      classId: string;
      className?: string;
      departmentId: string;
      departmentName?: string;
      academicYear: number;
      academicSession?: string;
    }[];
    isClassTeacher?: boolean;
  }> {
    return this.request('/api/attendance/teacher-context');
  }

  public async getAttendanceRoster(params: {
    departmentId: string;
    academicYear: number;
  }): Promise<{
    departmentId: string;
    academicYear: number;
    count: number;
    students: {
      id: string;
      name: string;
      registerNumber: string;
      departmentId: string;
      academicYear: number;
      semester: number;
      classId: string;
      bloodGroup?: string;
    }[];
    classTeacher: {
      id: string;
      faculty_name: string;
      faculty_id: string;
    } | null;
    hod: {
      id: string;
      name: string;
    } | null;
  }> {
    return this.request(`/api/attendance/roster?departmentId=${encodeURIComponent(params.departmentId)}&academicYear=${params.academicYear}`);
  }

  public async getClassAttendanceOverview(classId?: string): Promise<{
    classDetails: {
      id: string;
      name: string;
      departmentId: string;
      departmentName?: string;
      academicYear: number;
      semester: number;
    };
    totalSessions: number;
    sessions: {
      id: string;
      date: string;
      timeSlot: string;
      totalStudents: number;
      presentCount: number;
      absentCount: number;
      lateCount: number;
      excusedCount: number;
      facultyName: string;
      subjectId: string;
      subjectName: string;
      subjectCode: string;
    }[];
    studentSummaries: {
      id: string;
      name: string;
      registerNumber: string;
      email: string;
      totalSessions: number;
      attendedSessions: number;
      absentSessions: number;
      overallPercentage: number;
      isShortage: boolean;
    }[];
  }> {
    const q = classId ? `?classId=${encodeURIComponent(classId)}` : '';
    return this.request(`/api/attendance/class-overview${q}`);
  }

  public async checkDuplicateAttendanceSession(params: {
    departmentId: string;
    academicYear: number;
    date: string;
    timeSlot?: string;
  }): Promise<{
    exists: boolean;
    duplicate: boolean;
    existingSession: AttendanceSession | null;
  }> {
    const search = new URLSearchParams({
      departmentId: params.departmentId,
      academicYear: String(params.academicYear),
      date: params.date,
    });
    if (params.timeSlot) search.set('timeSlot', params.timeSlot);
    return this.request(`/api/attendance/check-duplicate?${search.toString()}`);
  }

  public async submitAttendanceSession(payload: {
    departmentId: string;
    academicYear: number;
    date: string;
    time?: string;
    timeSlot?: string;
    studentRecords: { studentId: string; status: AttendanceStatus; remarks?: string }[];
    overwrite?: boolean;
  }): Promise<{
    success: boolean;
    session: AttendanceSession;
    savedRecordsCount: number;
    notificationsDispatched: number;
    notifications: AppNotification[];
    message: string;
  }> {
    return this.request('/api/attendance/session', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  public async getAttendanceSessions(params?: {
    departmentId?: string;
    academicYear?: number;
    date?: string;
    facultyId?: string;
    subjectId?: string;
  }): Promise<{ sessions: AttendanceSession[]; count: number }> {
    const search = new URLSearchParams();
    if (params?.departmentId) search.set('departmentId', params.departmentId);
    if (params?.academicYear) search.set('academicYear', String(params.academicYear));
    if (params?.date) search.set('date', params.date);
    if (params?.facultyId) search.set('facultyId', params.facultyId);
    if (params?.subjectId) search.set('subjectId', params.subjectId);
    const qs = search.toString() ? `?${search.toString()}` : '';
    return this.request(`/api/attendance/sessions${qs}`);
  }

  public async getAttendanceSessionDetail(id: string): Promise<{
    session: AttendanceSession;
    records: AttendanceRecord[];
  }> {
    return this.request(`/api/attendance/sessions/${id}`);
  }

  // --- In-App Notifications ---
  public async getNotifications(): Promise<{
    notifications: AppNotification[];
    unreadCount: number;
  }> {
    return this.request('/api/notifications');
  }

  public async markNotificationAsRead(id: string): Promise<{
    success: boolean;
    notification: AppNotification;
  }> {
    return this.request(`/api/notifications/${id}/read`, { method: 'PATCH' });
  }

  public async markNotificationAsUnread(id: string): Promise<{
    success: boolean;
    notification: AppNotification;
  }> {
    return this.request(`/api/notifications/${id}/unread`, { method: 'PATCH' });
  }

  public async markAllNotificationsAsRead(): Promise<{ success: boolean; message: string }> {
    return this.request('/api/notifications/read-all', { method: 'POST' });
  }

  public async getUnreadNotificationCount(): Promise<{ unreadCount: number }> {
    return this.request('/api/notifications/unread-count');
  }

  // --- Class Teacher Assignments ---
  public async getClassTeachers(params?: {
    departmentId?: string;
    academicYear?: number;
  }): Promise<{ classTeachers: ClassTeacherAssignment[] }> {
    const search = new URLSearchParams();
    if (params?.departmentId) search.set('departmentId', params.departmentId);
    if (params?.academicYear) search.set('academicYear', String(params.academicYear));
    const qs = search.toString() ? `?${search.toString()}` : '';
    return this.request(`/api/class-teachers${qs}`);
  }

  public async getFacultyAttendance(params?: {
    facultyId?: string;
    date?: string;
    departmentId?: string;
  }): Promise<{ facultyAttendance: FacultyAttendanceRecord[] }> {
    const search = new URLSearchParams();
    if (params?.facultyId) search.set('facultyId', params.facultyId);
    if (params?.date) search.set('date', params.date);
    if (params?.departmentId) search.set('departmentId', params.departmentId);
    const qs = search.toString() ? `?${search.toString()}` : '';
    return this.request(`/api/attendance/faculty${qs}`);
  }

  public async submitFacultyAttendance(payload: {
    facultyId: string;
    date: string;
    status: 'PRESENT' | 'ABSENT' | 'LEAVE';
    remarks?: string;
  }): Promise<{ success: boolean; record: FacultyAttendanceRecord }> {
    return this.request('/api/attendance/faculty', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  // Attendance Trends over time
  public async getAttendanceTrends(params?: {
    departmentId?: string;
    classId?: string;
    facultyId?: string;
    studentId?: string;
  }): Promise<{ trends: AttendanceTrendPoint[] }> {
    const search = new URLSearchParams();
    if (params?.departmentId) search.set('departmentId', params.departmentId);
    if (params?.classId) search.set('classId', params.classId);
    if (params?.facultyId) search.set('facultyId', params.facultyId);
    if (params?.studentId) search.set('studentId', params.studentId);
    const qs = search.toString() ? `?${search.toString()}` : '';
    return this.request(`/api/attendance/trends${qs}`);
  }

  // Exams & Marks
  public async getExams(params?: { classId?: string; subjectId?: string; departmentId?: string }): Promise<{ exams: ExamAssessment[] }> {
    const search = new URLSearchParams();
    if (params?.classId) search.set('classId', params.classId);
    if (params?.subjectId) search.set('subjectId', params.subjectId);
    if (params?.departmentId) search.set('departmentId', params.departmentId);
    const qs = search.toString() ? `?${search.toString()}` : '';
    return this.request(`/api/exams${qs}`);
  }

  public async createExam(payload: {
    name: string;
    subjectId: string;
    classId: string;
    departmentId: string;
    maximumMark: number;
    examDate: string;
  }): Promise<{ success: boolean; exam: ExamAssessment }> {
    return this.request('/api/exams', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  public async getMarks(params?: { examId?: string; studentId?: string; departmentId?: string }): Promise<{ marks: MarkResult[] }> {
    const search = new URLSearchParams();
    if (params?.examId) search.set('examId', params.examId);
    if (params?.studentId) search.set('studentId', params.studentId);
    if (params?.departmentId) search.set('departmentId', params.departmentId);
    const qs = search.toString() ? `?${search.toString()}` : '';
    return this.request(`/api/marks${qs}`);
  }

  public async submitMarks(payload: {
    examId: string;
    entries: { studentId: string; markObtained: number }[];
  }): Promise<{ success: boolean; updated: MarkResult[] }> {
    return this.request('/api/marks', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  // Leaves
  public async getLeaves(): Promise<{ leaves: FacultyLeaveApplication[] }> {
    return this.request('/api/leaves');
  }

  public async applyLeave(payload: {
    startDate: string;
    endDate: string;
    reason: string;
  }): Promise<{ success: boolean; leave: FacultyLeaveApplication }> {
    return this.request('/api/leaves', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  public async reviewLeave(
    leaveId: string,
    payload: { status: 'APPROVED' | 'REJECTED'; remarks?: string },
  ): Promise<{ success: boolean; leave: FacultyLeaveApplication }> {
    return this.request(`/api/leaves/${leaveId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  // Security Audit
  public async runSecurityTests(): Promise<{
    totalTests: number;
    allPassed: boolean;
    results: SecurityTestResult[];
  }> {
    return this.request('/api/security/run-tests', {
      method: 'POST',
    });
  }

  // Roster & Personnel Requests (Students & Teachers)
  public async getRosterRequests(params?: {
    departmentId?: string;
    status?: string;
    targetType?: string;
  }): Promise<{ requests: RosterChangeRequest[] }> {
    const search = new URLSearchParams();
    if (params?.departmentId) search.set('departmentId', params.departmentId);
    if (params?.status) search.set('status', params.status);
    if (params?.targetType) search.set('targetType', params.targetType);
    const qs = search.toString() ? `?${search.toString()}` : '';
    return this.request(`/api/roster-requests${qs}`);
  }

  public async submitRosterRequest(payload: {
    targetType: RosterTargetType;
    actionType: RosterActionType;
    departmentId: string;
    targetId?: string;
    targetName?: string;
    targetIdentifier?: string;
    details?: RosterChangeDetails;
    reason: string;
  }): Promise<{ success: boolean; request: RosterChangeRequest; message: string }> {
    return this.request('/api/roster-requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  public async reviewRosterRequest(
    requestId: string,
    payload: { status: 'APPROVED' | 'REJECTED'; remarks?: string },
  ): Promise<{ success: boolean; request: RosterChangeRequest; message: string }> {
    return this.request(`/api/roster-requests/${requestId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  public async directAddStudent(payload: {
    departmentId: string;
    classId: string;
    name: string;
    email: string;
    phone?: string;
    registerNumber?: string;
    semester?: number;
    dateOfBirth?: string;
    bloodGroup?: string;
    reason?: string;
  }): Promise<{ success: boolean; student: Student }> {
    return this.request('/api/students', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  public async directTerminateStudent(studentId: string, reason?: string): Promise<{ success: boolean; message: string }> {
    return this.request(`/api/students/${studentId}`, {
      method: 'DELETE',
      body: JSON.stringify({ reason }),
    });
  }

  public async directAddTeacher(payload: {
    departmentId: string;
    name: string;
    email: string;
    phone?: string;
    designation?: string;
    qualification?: string;
    employeeId?: string;
    reason?: string;
  }): Promise<{ success: boolean; faculty: Faculty }> {
    return this.request('/api/faculty', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  public async directTerminateTeacher(facultyId: string, reason?: string): Promise<{ success: boolean; message: string }> {
    return this.request(`/api/faculty/${facultyId}`, {
      method: 'DELETE',
      body: JSON.stringify({ reason }),
    });
  }

  // ----------------------------------------------------
  // CREDENTIAL MANAGEMENT API METHODS
  // ----------------------------------------------------

  public async changePassword(payload: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }): Promise<{ success: boolean; message: string }> {
    return this.request('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  public async getCredentials(filters?: {
    departmentId?: string;
    year?: number;
    classId?: string;
    role?: string;
    status?: string;
    search?: string;
  }): Promise<{ success: boolean; credentials: CredentialSummaryItem[] }> {
    const params = new URLSearchParams();
    if (filters?.departmentId) params.set('departmentId', filters.departmentId);
    if (filters?.year) params.set('year', String(filters.year));
    if (filters?.classId) params.set('classId', filters.classId);
    if (filters?.role) params.set('role', filters.role);
    if (filters?.status) params.set('status', filters.status);
    if (filters?.search) params.set('search', filters.search);
    const qs = params.toString();
    return this.request(`/api/credentials${qs ? `?${qs}` : ''}`);
  }

  public async lookupUsernames(query: string): Promise<{
    success: boolean;
    results: Array<{ id: string; name: string; identifier: string; username: string; role: string; departmentName: string }>;
  }> {
    return this.request(`/api/credentials/username-lookup?query=${encodeURIComponent(query)}`);
  }

  public async resetPassword(payload: {
    targetUserId: string;
    reason?: string;
  }): Promise<{ success: boolean; message: string; temporaryPassword: string; slip: IssuedCredentialSlip }> {
    return this.request('/api/credentials/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  public async approveAccount(userId: string): Promise<{
    success: boolean;
    message: string;
    temporaryPassword: string;
    slip: IssuedCredentialSlip;
  }> {
    return this.request('/api/credentials/approve', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
  }

  public async toggleUserActive(payload: {
    targetUserId: string;
    isActive: boolean;
    reason?: string;
  }): Promise<{ success: boolean; message: string }> {
    return this.request('/api/credentials/toggle-active', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  public async getAuditLogs(departmentId?: string): Promise<{ success: boolean; logs: any[] }> {
    const qs = departmentId ? `?departmentId=${encodeURIComponent(departmentId)}` : '';
    return this.request(`/api/audit-logs${qs}`);
  }
}

export const api = new ApiClient();
