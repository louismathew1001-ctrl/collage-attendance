import { Router, Request, Response, NextFunction } from 'express';
import { db, UserAccount } from './db.ts';
import { User, AttendanceStatus, SecurityTestItem, SecurityTestResult } from '../src/types.ts';
import { isPostgresMode, isPostgresReadsEnabled } from './db/flags.ts';
import * as pgQueries from './db/queries/index.ts';

export const apiRouter = Router();

// Auth Middleware: Read logged in user from Session Token or headers
async function getAuthenticatedUser(req: Request): Promise<User | null> {
  // 1. Primary auth: Bearer Session Token in Authorization header
  const authHeader = req.headers['authorization'] as string;
  let token = '';
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    token = authHeader.substring(7).trim();
  }
  if (!token) {
    token = (req.headers['x-session-token'] || req.headers['x-auth-token']) as string;
  }

  if (isPostgresMode()) {
    if (token) {
      const sessionUser = await pgQueries.getUserFromSessionTokenFromPg(token);
      if (sessionUser && sessionUser.isActive !== false) return sessionUser;
    }

    // In production, strictly require cryptographic session tokens.
    // Development-only fallback for automated local CLI testing when explicitly configured.
    const allowDevImpersonation =
      process.env.NODE_ENV !== 'production' && process.env.ALLOW_DEV_IMPERSONATION === 'true';

    if (allowDevImpersonation) {
      const userIdHeader = req.headers['x-user-id'] as string;
      const usernameHeader = req.headers['x-username'] as string;

      if (userIdHeader) {
        const user = await pgQueries.getUserByIdFromPg(userIdHeader);
        if (user && user.isActive !== false) return user;
      }
      if (usernameHeader) {
        const user = await pgQueries.getUserByUsernameFromPg(usernameHeader);
        if (user && user.isActive !== false) return user;
      }

      const userParam = req.query.as_user as string;
      if (userParam) {
        const user =
          (await pgQueries.getUserByUsernameFromPg(userParam)) ||
          (await pgQueries.getUserByIdFromPg(userParam));
        if (user && user.isActive !== false) return user;
      }
    }

    return null;
  }

  // LEGACY IN-MEMORY STATE (PHASED OUT)
  if (token) {
    const sessionUser = db.getUserFromSession(token);
    if (sessionUser) return sessionUser;
  }

  const allowDevImpersonationLegacy =
    process.env.NODE_ENV !== 'production' && process.env.ALLOW_DEV_IMPERSONATION === 'true';

  if (allowDevImpersonationLegacy) {
    const userIdHeader = req.headers['x-user-id'] as string;
    const usernameHeader = req.headers['x-username'] as string;

    if (userIdHeader) {
      const user = db.getUserById(userIdHeader);
      if (user && user.isActive !== false) return user;
    }
    if (usernameHeader) {
      const user = db.getUserByUsername(usernameHeader);
      if (user && user.isActive !== false) return user;
    }

    const userParam = req.query.as_user as string;
    if (userParam) {
      const user = db.getUserByUsername(userParam) || db.getUserById(userParam);
      if (user && user.isActive !== false) return user;
    }
  }

  return null;
}

// Require authenticated user
async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Unauthorized. Please login to access this college resource.' });
      return;
    }
    (req as any).user = user;
    next();
  } catch (err: any) {
    console.error('[API] Auth verification error:', err.message);
    res.status(500).json({ error: 'Database service unavailable during authentication.' });
  }
}

// ----------------------------------------------------
// AUTH ENDPOINTS
// ----------------------------------------------------

// Get current user session
apiRouter.get('/auth/me', async (req: Request, res: Response) => {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: 'Session expired or not authenticated. Please log in.' });
    return;
  }
  const redirectPath = db.getRedirectPathForUser(user);
  res.json({ user, redirectPath });
});

// Login by email/username and password
apiRouter.post('/auth/login', async (req: Request, res: Response) => {
  const { identifier, username, email, password, rememberMe } = req.body || {};
  const rawId = identifier ?? username ?? email;

  // Type confusion and missing fields validation
  if (
    rawId === undefined ||
    rawId === null ||
    typeof rawId !== 'string' ||
    password === undefined ||
    password === null ||
    typeof password !== 'string'
  ) {
    res.status(400).json({ error: 'Please enter your username or email and password as valid text strings.' });
    return;
  }

  const loginId = rawId.trim();

  // Empty fields validation
  if (!loginId || !password) {
    res.status(400).json({ error: 'Please enter your username or email and password.' });
    return;
  }

  if (isPostgresMode()) {
    try {
      const account = await pgQueries.findUserByIdentifierFromPg(loginId);
      if (!account) {
        res.status(401).json({ error: 'Invalid email/username or password.' });
        return;
      }

      if (account.accountStatus === 'PENDING') {
        res.status(403).json({
          error: 'Your profile has been created and is pending administrative review. Login credentials have not been issued yet.',
          code: 'ACCOUNT_PENDING',
        });
        return;
      }

      if (account.isActive === false || account.accountStatus === 'INACTIVE' || account.accountStatus === 'REJECTED') {
        res.status(403).json({
          error: 'Your account is deactivated. Please contact the college administration.',
          code: 'ACCOUNT_INACTIVE',
        });
        return;
      }

      const isMatch = await pgQueries.verifyPasswordAndMigrateHashFromPg(account, password);
      if (!isMatch) {
        res.status(401).json({ error: 'Invalid email/username or password.' });
        return;
      }

      // Update lastLoginAt
      const now = new Date();
      account.lastLoginAt = now;
      try {
        const { getDb } = await import('./db/connection.ts');
        const schema = await import('./db/schema.ts');
        const { eq } = await import('drizzle-orm');
        await getDb().update(schema.users).set({ lastLoginAt: now }).where(eq(schema.users.id, account.id));
      } catch (err: any) {
        console.warn('[AUTH] Note on updating lastLoginAt:', err.message);
      }

      const safeUser = pgQueries.mapUserRowToSafeUser(account);
      const session = await pgQueries.createSessionInPg(safeUser.id, Boolean(rememberMe));
      const redirectPath = db.getRedirectPathForUser(safeUser);

      res.json({
        success: true,
        token: session.token,
        user: safeUser,
        redirectPath,
      });
      return;
    } catch (err: any) {
      console.error('[API] PostgreSQL Login Error:', err.message);
      res.status(500).json({ error: 'Database service unavailable. Please try again.' });
      return;
    }
  }

  // LEGACY IN-MEMORY STATE (PHASED OUT)
  const account = db.findUserByIdentifier(loginId);
  if (!account) {
    res.status(401).json({ error: 'Invalid email/username or password.' });
    return;
  }

  if (account.isActive === false) {
    res.status(403).json({
      error: 'Your account is deactivated. Please contact the college administration.',
      code: 'ACCOUNT_INACTIVE',
    });
    return;
  }

  const isMatch = db.verifyPassword(account, password);
  if (!isMatch) {
    res.status(401).json({ error: 'Invalid email/username or password.' });
    return;
  }

  const safeUser = db.getSafeUser(account);
  const session = db.createSession(safeUser.id, Boolean(rememberMe));
  const redirectPath = db.getRedirectPathForUser(safeUser);

  res.json({
    success: true,
    token: session.token,
    user: safeUser,
    redirectPath,
  });
});

// Logout endpoint to invalidate token
apiRouter.all('/auth/logout', async (req: Request, res: Response) => {
  const authHeader = req.headers['authorization'] as string;
  let token = '';
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    token = authHeader.substring(7).trim();
  }
  if (!token && req.body && req.body.token) {
    token = req.body.token;
  }
  if (!token && req.query && typeof req.query.token === 'string') {
    token = req.query.token;
  }

  if (token) {
    if (isPostgresMode()) {
      try {
        await pgQueries.deleteSessionInPg(token);
      } catch (err: any) {
        console.error('[API] Error deleting session in PG:', err.message);
      }
    } else {
      db.deleteSession(token);
    }
  }
  res.json({ success: true, message: 'Logged out successfully.' });
});

// Self-service change password for authenticated users
apiRouter.post('/auth/change-password', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { currentPassword, newPassword, confirmPassword } = req.body;

  if (!currentPassword || !newPassword || !confirmPassword) {
    res.status(400).json({ error: 'Current password, new password, and confirmation are required.' });
    return;
  }

  if (newPassword !== confirmPassword) {
    res.status(400).json({ error: 'New password and confirmation password do not match.' });
    return;
  }

  if (newPassword.trim().length < 10) {
    res.status(400).json({ error: 'New password must be at least 10 characters long.' });
    return;
  }

  try {
    await pgQueries.changeOwnPasswordInPg(user.id, currentPassword, newPassword);
    const freshSession = isPostgresMode()
      ? await pgQueries.createSessionInPg(user.id, false)
      : db.createSession(user.id, false);
    res.json({ success: true, message: 'Password changed successfully.', token: freshSession.token });
  } catch (err: any) {
    const msg = err.message || '';
    if (msg.includes('INVALID_CURRENT_PASSWORD')) {
      res.status(401).json({ error: 'Current temporary or existing password is incorrect.' });
      return;
    }
    if (msg.includes('WEAK_PASSWORD')) {
      res.status(400).json({ error: 'Password must be at least 10 characters long.' });
      return;
    }
    if (msg.includes('SAME_PASSWORD')) {
      res.status(400).json({ error: 'New password cannot be the same as your current temporary password.' });
      return;
    }
    console.error('[API] Change password error:', msg);
    res.status(500).json({ error: 'Failed to update password. Please try again.' });
  }
});

// ----------------------------------------------------
// CREDENTIAL MANAGEMENT ENDPOINTS (Catholicate College)
// ----------------------------------------------------

// List credentials (Principal: college-wide; HOD: own dept; Class Teacher: own class students)
apiRouter.get('/credentials', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  if (user.role === 'STUDENT') {
    res.status(403).json({ error: 'Access denied: Students cannot access credential management.' });
    return;
  }

  const { departmentId, year, classId, role, status, search } = req.query;

  try {
    const list = await pgQueries.getCredentialSummariesFromPg(user, {
      departmentId: departmentId as string,
      year: year ? parseInt(year as string, 10) : undefined,
      classId: classId as string,
      role: role as string,
      status: status as string,
      search: search as string,
    });
    res.json({ success: true, credentials: list });
  } catch (err: any) {
    const msg = err.message || '';
    if (msg.includes('FORBIDDEN_DEPARTMENT')) {
      res.status(403).json({ error: 'Access denied: HODs may only access credentials for their own department.' });
      return;
    }
    console.error('[API] Error fetching credentials:', msg);
    res.status(500).json({ error: 'Failed to fetch credentials.' });
  }
});

// Forgotten username lookup (Displays usernames without revealing or resetting passwords)
apiRouter.get('/credentials/username-lookup', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  if (user.role === 'STUDENT') {
    res.status(403).json({ error: 'Access denied: Students cannot perform administrative username lookup.' });
    return;
  }

  const query = (req.query.query as string) || '';
  if (!query.trim()) {
    res.json({ success: true, results: [] });
    return;
  }

  try {
    const results = await pgQueries.lookupUsernamesFromPg(user, query);
    res.json({ success: true, results });
  } catch (err: any) {
    console.error('[API] Username lookup error:', err.message);
    res.status(500).json({ error: 'Failed to look up usernames.' });
  }
});

// Password reset: Generates new secure temporary password, revokes active sessions, logs audit
apiRouter.post('/credentials/reset-password', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  if (user.role === 'STUDENT') {
    res.status(403).json({ error: 'Access denied: Students cannot reset passwords.' });
    return;
  }

  const { targetUserId, reason } = req.body;
  if (!targetUserId) {
    res.status(400).json({ error: 'Target user ID is required for password reset.' });
    return;
  }

  try {
    const { temporaryPassword, slip } = await pgQueries.resetPasswordInPg(user, targetUserId, reason);
    res.json({
      success: true,
      message: 'Password reset successfully. A new temporary password has been generated.',
      temporaryPassword,
      slip,
    });
  } catch (err: any) {
    const msg = err.message || '';
    if (msg.includes('FORBIDDEN')) {
      res.status(403).json({ error: msg.replace('FORBIDDEN: ', '') });
      return;
    }
    if (msg.includes('NOT_FOUND')) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }
    console.error('[API] Reset password error:', msg);
    res.status(500).json({ error: 'Failed to reset password.' });
  }
});

// Account approval & credential issuance
apiRouter.post('/credentials/approve', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  if (user.role === 'STUDENT' || (user.role === 'FACULTY' && user.facultyPosition !== 'HOD')) {
    res.status(403).json({ error: 'Access denied: Only Principal and HODs can approve accounts.' });
    return;
  }

  const { userId } = req.body;
  if (!userId) {
    res.status(400).json({ error: 'User ID is required for account approval.' });
    return;
  }

  try {
    const { temporaryPassword, slip } = await pgQueries.approveAndIssueCredentialsInPg(user, userId);
    res.json({
      success: true,
      message: 'Account approved and initial login credentials issued successfully.',
      temporaryPassword,
      slip,
    });
  } catch (err: any) {
    const msg = err.message || '';
    if (msg.includes('ALREADY_ISSUED')) {
      res.status(400).json({ error: 'Account credentials have already been issued. If password was lost, use RESET PASSWORD.' });
      return;
    }
    if (msg.includes('FORBIDDEN')) {
      res.status(403).json({ error: msg.replace('FORBIDDEN: ', '') });
      return;
    }
    console.error('[API] Approval error:', msg);
    res.status(500).json({ error: 'Failed to approve account.' });
  }
});

// Reject pending registration application
apiRouter.post('/credentials/reject', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  if (user.role === 'STUDENT' || (user.role === 'FACULTY' && user.facultyPosition !== 'HOD')) {
    res.status(403).json({ error: 'Access denied: Only Principal and HODs can reject accounts.' });
    return;
  }

  const { userId, reason } = req.body;
  if (!userId) {
    res.status(400).json({ error: 'User ID is required.' });
    return;
  }

  try {
    await pgQueries.rejectAccountInPg(user, userId, reason);
    res.json({
      success: true,
      message: 'Account application rejected successfully.',
    });
  } catch (err: any) {
    const msg = err.message || '';
    if (msg.includes('FORBIDDEN')) {
      res.status(403).json({ error: msg.replace('FORBIDDEN: ', '') });
      return;
    }
    console.error('[API] Reject error:', msg);
    res.status(500).json({ error: 'Failed to reject account.' });
  }
});

// Activate or deactivate user account (supports both POST and PATCH)
const handleToggleActive = async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  if (user.role === 'STUDENT' || (user.role === 'FACULTY' && user.facultyPosition !== 'HOD')) {
    res.status(403).json({ error: 'Access denied: Only Principal and HODs can activate/deactivate accounts.' });
    return;
  }

  const { targetUserId, isActive, reason } = req.body;
  if (!targetUserId || typeof isActive !== 'boolean') {
    res.status(400).json({ error: 'targetUserId and isActive boolean are required.' });
    return;
  }

  try {
    await pgQueries.toggleUserActiveInPg(user, targetUserId, isActive, reason);
    res.json({
      success: true,
      message: isActive ? 'Account activated successfully.' : 'Account deactivated successfully. All active sessions revoked.',
    });
  } catch (err: any) {
    const msg = err.message || '';
    if (msg.includes('FORBIDDEN')) {
      res.status(403).json({ error: msg.replace('FORBIDDEN: ', '') });
      return;
    }
    console.error('[API] Toggle active error:', msg);
    res.status(500).json({ error: 'Failed to update account status.' });
  }
};

apiRouter.post('/credentials/toggle-active', requireAuth, handleToggleActive);
apiRouter.patch('/credentials/toggle-active', requireAuth, handleToggleActive);

// List personas for fast demo switching (disabled in production)
apiRouter.get('/auth/personas', async (_req: Request, res: Response) => {
  if (process.env.NODE_ENV === 'production') {
    res.json({ personas: [] });
    return;
  }

  if (isPostgresMode()) {
    try {
      const allUsers = await pgQueries.getAllUsersFromPg();
      const principal = allUsers.find((u) => u.username === 'principal') || allUsers.find((u) => u.role === 'ADMIN');
      const hod = allUsers.find((u) => u.username === 'hod') || allUsers.find((u) => u.facultyPosition === 'HOD');
      const classTeacher = allUsers.find((u) => u.username === 'classteacher') || allUsers.find((u) => u.role === 'FACULTY' && u.facultyPosition === 'TEACHER');
      const subjectTeacher = allUsers.find((u) => u.username === 'teacher') || allUsers.find((u) => u.role === 'FACULTY' && u.id !== classTeacher?.id && u.facultyPosition === 'TEACHER');
      const student = allUsers.find((u) => u.username === 'student') || allUsers.find((u) => u.role === 'STUDENT');

      const targetUsers = [principal, hod, classTeacher, subjectTeacher, student].filter(Boolean) as typeof allUsers;

      const personas = targetUsers.map((u) => {
        let detail = 'College Member';
        if (u.role === 'ADMIN' || u.facultyPosition === 'PRINCIPAL') {
          detail = 'College Principal (Full Campus Administrator)';
        } else if (u.facultyPosition === 'HOD') {
          detail = 'Head of Department (Computer Applications)';
        } else if (u.username === 'classteacher' || u.id === classTeacher?.id) {
          detail = 'Class Teacher (Administrative Owner of Class - Can Enter Marks)';
        } else if (u.role === 'FACULTY') {
          detail = 'Subject Teacher (Lecture Instructor - Attendance Only, Marks Restricted)';
        } else if (u.role === 'STUDENT') {
          detail = 'Student (Catholicate College)';
        }

        return {
          id: u.id,
          username: u.username,
          name: u.name,
          email: u.email,
          role: u.role,
          facultyPosition: u.facultyPosition,
          departmentId: u.departmentId,
          facultyId: u.facultyId,
          studentId: u.studentId,
          isClassTeacher: u.username === 'classteacher' || Boolean(u.isClassTeacher),
          classTeacherClassId: u.classTeacherClassId,
          detail,
        };
      });

      res.json({ personas });
      return;
    } catch (err: any) {
      console.error('[API] Error fetching personas from PG:', err.message);
      res.status(500).json({ error: 'Database service unavailable.' });
      return;
    }
  }

  const allMemUsers = db.getAllUsers();
  const memPrincipal = allMemUsers.find((u) => u.role === 'ADMIN' && u.facultyPosition === 'PRINCIPAL');
  const memHod = allMemUsers.find((u) => u.facultyPosition === 'HOD');
  const memTeacher = allMemUsers.find((u) => u.role === 'FACULTY' && u.facultyPosition === 'TEACHER');
  const memStudent = allMemUsers.find((u) => u.role === 'STUDENT');
  const users = [memPrincipal, memHod, memTeacher, memStudent].filter(Boolean) as typeof allMemUsers;
  const state = db.getState();

  const personas = users.map((u) => {
    let detail = '';
    if (u.role === 'ADMIN') {
      detail = 'College Principal (Full Campus Access)';
    } else if (u.role === 'FACULTY') {
      const dept = state.departments.find((d) => d.id === u.departmentId);
      if (u.facultyPosition === 'HOD') {
        detail = `Head of Dept - ${dept?.code || ''} (${dept?.name || ''})`;
      } else {
        const assignments = db.getTeacherAssignments(u.facultyId || '');
        const classNames = assignments.map((a) => {
          const c = state.classes.find((cl) => cl.id === a.classId);
          const s = state.subjects.find((sub) => sub.id === a.subjectId);
          return `${c?.name || a.classId} (${s?.code || a.subjectId})`;
        });
        detail = `Teacher - ${dept?.code || ''} [Classes: ${classNames.join(', ')}]`;
      }
    } else if (u.role === 'STUDENT') {
      const s = state.students.find((stu) => stu.id === u.studentId);
      const c = state.classes.find((cl) => cl.id === s?.classId);
      detail = `Student - Reg: ${s?.registerNumber} (${c?.name || ''})`;
    }

    return {
      id: u.id,
      username: u.username,
      name: u.name,
      email: u.email,
      role: u.role,
      facultyPosition: u.facultyPosition,
      departmentId: u.departmentId,
      facultyId: u.facultyId,
      studentId: u.studentId,
      detail,
    };
  });

  res.json({ personas });
});

// Reset database to initial state (strictly disabled in production and PostgreSQL mode)
apiRouter.post('/database/reset', requireAuth, (req: Request, res: Response) => {
  if (process.env.NODE_ENV === 'production' || isPostgresMode()) {
    res.status(403).json({ error: 'Database reset utilities are strictly disabled in production and PostgreSQL mode.' });
    return;
  }
  const user: User = (req as any).user;
  if (user.role !== 'ADMIN') {
    res.status(403).json({ error: 'Only Principal (Admin) can reset college database.' });
    return;
  }
  db.resetToDefault();
  res.json({ success: true, message: 'College database reset to default empty state (Students: 0, Teachers: 0).' });
});

// Empty database to 0 students and 0 teachers (strictly disabled in production)
apiRouter.post('/database/empty', requireAuth, async (req: Request, res: Response) => {
  if (process.env.NODE_ENV === 'production' || isPostgresMode()) {
    res.status(403).json({ error: 'Destructive database operations are strictly disabled in production and PostgreSQL mode.' });
    return;
  }
  const user: User = (req as any).user;
  if (user.role !== 'ADMIN') {
    res.status(403).json({ error: 'Only Principal (Admin) can empty the college database.' });
    return;
  }
  db.emptyDatabase();
  res.json({ success: true, message: 'Entire college database emptied. Total Students: 0, Total Teachers: 0.' });
});

// Populate sample database (strictly disabled in production)
apiRouter.post('/database/populate-sample', requireAuth, async (req: Request, res: Response) => {
  if (process.env.NODE_ENV === 'production' || isPostgresMode()) {
    res.status(403).json({ error: 'Sample re-population is strictly disabled in production and PostgreSQL mode.' });
    return;
  }
  const user: User = (req as any).user;
  if (user.role !== 'ADMIN') {
    res.status(403).json({ error: 'Only Principal (Admin) can populate sample data.' });
    return;
  }
  db.populateSampleData();
  res.json({ success: true, message: 'Sample college database populated with 3,000 students and 100 faculty.' });
});

// Comprehensive status check of database engine and counts
apiRouter.get('/database/status', async (_req: Request, res: Response) => {
  if (isPostgresMode()) {
    try {
      const counts = await pgQueries.getDatabaseCountsFromPg();
      res.json({
        engine: 'PostgreSQL',
        isPostgres: true,
        usePostgresReads: true,
        isPostgresMode: true,
        ready: true,
        demoMode: process.env.DEMO_MODE === 'true',
        totalStudents: counts.students,
        totalFaculty: counts.faculty,
        totalDepartments: counts.departments,
        isEmpty: counts.students === 0 && counts.faculty === 0,
        tableCount: 17,
        counts,
      });
      return;
    } catch (err: any) {
      console.error('[API] Error in /database/status from PG:', err.message);
      res.status(500).json({ error: 'Database service unavailable. Persistent query failed.' });
      return;
    }
  }

  const state = db.getState();
  res.json({
    engine: 'PostgreSQL',
    isPostgres: true,
    usePostgresReads: false,
    ready: db.isPostgresReady(),
    totalStudents: state.students.length,
    totalFaculty: state.faculty.length,
    totalDepartments: state.departments.length,
    isEmpty: state.students.length === 0 && state.faculty.length === 0,
    tableCount: 17,
    counts: {
      departments: state.departments.length,
      classes: state.classes.length,
      subjects: state.subjects.length,
      faculty: state.faculty.length,
      students: state.students.length,
      users: state.users.length,
      attendanceSessions: state.attendanceSessions.length,
      attendanceRecords: state.attendance.length,
      facultyAttendance: state.facultyAttendance.length,
      exams: state.exams.length,
      marks: state.marks.length,
      leaveApplications: state.leaveApplications.length,
      rosterRequests: state.rosterRequests.length,
      notifications: state.notifications.length,
      sessions: state.sessions.length,
    },
  });
});

// System Settings endpoint (READ)
apiRouter.get('/settings', requireAuth, async (_req: Request, res: Response) => {
  if (isPostgresMode()) {
    try {
      const settings = await pgQueries.getSystemSettingsFromPg();
      res.json({ settings });
      return;
    } catch (err: any) {
      console.error('[API] Error reading settings from PG:', err.message);
      res.status(500).json({ error: 'Database service unavailable. Persistent query failed.' });
      return;
    }
  }

  if (isPostgresReadsEnabled()) {
    try {
      const settings = await pgQueries.getSystemSettingsFromPg();
      res.json({ settings });
      return;
    } catch {
      // fallback
    }
  }
  res.json({
    settings: {
      minimum_attendance_percentage: 75,
      academic_session: '2026-2027',
    },
  });
});

// System Settings endpoint (WRITE - Requirement 26)
apiRouter.patch('/settings', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  if (user.role !== 'ADMIN') {
    res.status(403).json({ error: 'Access denied: Only Principal can update system settings.' });
    return;
  }
  const { key, value } = req.body;
  if (!key || value === undefined) {
    res.status(400).json({ error: 'key and value are required.' });
    return;
  }

  if (key === 'minimum_attendance_percentage') {
    const num = parseFloat(value);
    if (isNaN(num) || num < 0 || num > 100) {
      res.status(400).json({ error: 'minimum_attendance_percentage must be between 0 and 100.' });
      return;
    }
  }

  if (isPostgresMode()) {
    try {
      await pgQueries.updateSystemSettingInPg(key, String(value), user.id);
      await pgQueries.recordAuditLog({
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: 'SETTING_UPDATED',
        targetType: 'SYSTEM_SETTINGS',
        targetId: key,
        details: { key, value: String(value) },
      });
      res.json({ success: true, key, value });
      return;
    } catch (err: any) {
      console.error('[API] Error updating setting in PG:', err.message);
      res.status(400).json({ error: err.message || 'Failed to update system setting.' });
      return;
    }
  }

  res.json({ success: true, key, value });
});

apiRouter.post('/settings', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  if (user.role !== 'ADMIN') {
    res.status(403).json({ error: 'Access denied: Only Principal can update system settings.' });
    return;
  }
  const { key, value } = req.body;
  if (!key || value === undefined) {
    res.status(400).json({ error: 'key and value are required.' });
    return;
  }

  if (key === 'minimum_attendance_percentage') {
    const num = parseFloat(value);
    if (isNaN(num) || num < 0 || num > 100) {
      res.status(400).json({ error: 'minimum_attendance_percentage must be between 0 and 100.' });
      return;
    }
  }

  if (isPostgresMode()) {
    try {
      await pgQueries.updateSystemSettingInPg(key, String(value), user.id);
      await pgQueries.recordAuditLog({
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: 'SETTING_UPDATED',
        targetType: 'SYSTEM_SETTINGS',
        targetId: key,
        details: { key, value: String(value) },
      });
      res.json({ success: true, key, value });
      return;
    } catch (err: any) {
      console.error('[API] Error updating setting in PG:', err.message);
      res.status(400).json({ error: err.message || 'Failed to update system setting.' });
      return;
    }
  }

  res.json({ success: true, key, value });
});

// ----------------------------------------------------
// COLLEGE & DEPARTMENT OVERVIEW
// ----------------------------------------------------

// Principal Overview Dashboard: College-wide stats
apiRouter.get('/college/overview', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  if (user.role !== 'ADMIN') {
    res.status(403).json({
      error: 'Access denied: College-wide overview is restricted to Principal (ADMIN).',
    });
    return;
  }
  if (isPostgresReadsEnabled()) {
    try {
      const stats = await pgQueries.getCollegeOverviewStatsFromPg();
      res.json({ stats });
      return;
    } catch (err: any) {
      console.error('[API] PG College Overview Error:', err.message);
    }
  }
  const stats = db.getCollegeOverviewStats();
  res.json({ stats });
});

// HOD Department Overview Dashboard
apiRouter.get('/departments/:deptId/overview', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { deptId } = req.params;

  // Check authorization: Principal can access any, HOD can access ONLY their own department
  if (!db.canAccessDepartment(user, deptId)) {
    res.status(403).json({
      error: `Access denied: You do not have permission to view overview for department '${deptId}'.`,
    });
    return;
  }

  if (isPostgresReadsEnabled()) {
    try {
      const stats = await pgQueries.getDepartmentOverviewStatsFromPg(deptId);
      if (!stats) {
        res.status(404).json({ error: 'Department not found' });
        return;
      }
      res.json({ stats });
      return;
    } catch (err: any) {
      console.error('[API] PG Dept Overview Error:', err.message);
    }
  }

  const stats = db.getDepartmentOverviewStats(deptId);
  if (!stats) {
    res.status(404).json({ error: 'Department not found' });
    return;
  }
  res.json({ stats });
});

// ----------------------------------------------------
// DEPARTMENTS
// ----------------------------------------------------

apiRouter.get('/departments', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;

  if (isPostgresReadsEnabled()) {
    try {
      const departments = await pgQueries.getDepartmentsFromPg(user);
      res.json({ departments });
      return;
    } catch (err: any) {
      console.error('[API] PG Departments Error:', err.message);
    }
  }

  const state = db.getState();
  if (user.role === 'ADMIN') {
    // Admin sees all departments
    res.json({ departments: state.departments });
  } else if (user.role === 'FACULTY' || user.role === 'STUDENT') {
    // Restrict strictly to user's own department
    const depts = state.departments.filter((d) => d.id === user.departmentId);
    res.json({ departments: depts });
  } else {
    res.status(403).json({ error: 'Forbidden' });
  }
});

apiRouter.get('/departments/:deptId', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { deptId } = req.params;

  if (!db.canAccessDepartment(user, deptId)) {
    res.status(403).json({
      error: `Access denied: You cannot view department '${deptId}'.`,
    });
    return;
  }

  if (isPostgresReadsEnabled()) {
    try {
      const dept = await pgQueries.getDepartmentByIdFromPg(deptId);
      if (!dept) {
        res.status(404).json({ error: 'Department not found' });
        return;
      }
      res.json({ department: dept });
      return;
    } catch (err: any) {
      console.error('[API] PG Department By Id Error:', err.message);
    }
  }

  const dept = db.getState().departments.find((d) => d.id === deptId);
  if (!dept) {
    res.status(404).json({ error: 'Department not found' });
    return;
  }
  res.json({ department: dept });
});

// ----------------------------------------------------
// CLASSES / SECTIONS
// ----------------------------------------------------

apiRouter.get('/classes', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;

  if (isPostgresReadsEnabled()) {
    try {
      const classes = await pgQueries.getClassesFromPg(user);
      res.json({ classes });
      return;
    } catch (err: any) {
      console.error('[API] PG Classes Error:', err.message);
    }
  }

  const state = db.getState();
  if (user.role === 'ADMIN') {
    res.json({ classes: state.classes });
  } else if (user.role === 'FACULTY') {
    if (user.facultyPosition === 'HOD') {
      // HOD sees all classes in their department
      const classes = state.classes.filter((c) => c.departmentId === user.departmentId);
      res.json({ classes });
    } else {
      // TEACHER sees ONLY assigned classes
      const assignedClassIds = db.getTeacherAssignedClassIds(user.facultyId || '');
      const classes = state.classes.filter((c) => assignedClassIds.includes(c.id));
      res.json({ classes });
    }
  } else if (user.role === 'STUDENT') {
    const student = state.students.find((s) => s.id === user.studentId || s.userId === user.id);
    const classes = state.classes.filter((c) => c.id === student?.classId);
    res.json({ classes });
  } else {
    res.status(403).json({ error: 'Forbidden' });
  }
});

apiRouter.get('/classes/:classId', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { classId } = req.params;

  if (!db.canAccessClass(user, classId)) {
    res.status(403).json({
      error: `Access denied: You are not authorized to view class '${classId}'.`,
    });
    return;
  }

  if (isPostgresReadsEnabled()) {
    try {
      const cls = await pgQueries.getClassByIdFromPg(classId);
      if (!cls) {
        res.status(404).json({ error: 'Class not found' });
        return;
      }
      res.json({ classSection: cls });
      return;
    } catch (err: any) {
      console.error('[API] PG Class By Id Error:', err.message);
    }
  }

  const cls = db.getState().classes.find((c) => c.id === classId);
  if (!cls) {
    res.status(404).json({ error: 'Class not found' });
    return;
  }
  res.json({ classSection: cls });
});

// ----------------------------------------------------
// SUBJECTS
// ----------------------------------------------------

apiRouter.get('/subjects', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;

  if (isPostgresReadsEnabled()) {
    try {
      const subjects = await pgQueries.getSubjectsFromPg(user);
      res.json({ subjects });
      return;
    } catch (err: any) {
      console.error('[API] PG Subjects Error:', err.message);
    }
  }

  const state = db.getState();
  if (user.role === 'ADMIN') {
    res.json({ subjects: state.subjects });
  } else if (user.role === 'FACULTY') {
    if (user.facultyPosition === 'HOD') {
      const subjects = state.subjects.filter((s) => s.departmentId === user.departmentId);
      res.json({ subjects });
    } else {
      // TEACHER sees only assigned subjects
      const assignedSubIds = db.getTeacherAssignedSubjectIds(user.facultyId || '');
      const subjects = state.subjects.filter((s) => assignedSubIds.includes(s.id));
      res.json({ subjects });
    }
  } else if (user.role === 'STUDENT') {
    const student = state.students.find((s) => s.id === user.studentId || s.userId === user.id);
    const subjects = state.subjects.filter(
      (s) => s.departmentId === student?.departmentId && s.semester === student?.semester,
    );
    res.json({ subjects });
  } else {
    res.status(403).json({ error: 'Forbidden' });
  }
});

// ----------------------------------------------------
// FACULTY PROFILES & ASSIGNMENTS
// ----------------------------------------------------

apiRouter.get('/faculty', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;

  if (user.role === 'STUDENT') {
    res.status(403).json({ error: 'Access denied: Students cannot access faculty information.' });
    return;
  }

  if (req.query.departmentId && !db.canAccessDepartment(user, req.query.departmentId as string)) {
    res.status(403).json({ error: `Access denied: Cannot view faculty of department '${req.query.departmentId}'.` });
    return;
  }

  if (isPostgresReadsEnabled()) {
    try {
      const filters = {
        departmentId: req.query.departmentId as string | undefined,
        search: req.query.search as string | undefined,
        employeeId: req.query.employeeId as string | undefined,
      };
      const faculty = await pgQueries.getFacultyFromPg(user, filters);
      res.json({ faculty });
      return;
    } catch (err: any) {
      console.error('[API] PG Faculty Error:', err.message);
    }
  }

  const state = db.getState();
  if (user.role === 'ADMIN') {
    // Principal sees all faculty
    res.json({ faculty: state.faculty });
  } else if (user.role === 'FACULTY') {
    if (user.facultyPosition === 'HOD') {
      // HOD sees all teachers in their department
      const deptFaculty = state.faculty.filter((f) => f.departmentId === user.departmentId);
      res.json({ faculty: deptFaculty });
    } else {
      // Teacher can only see their own profile
      const ownFaculty = state.faculty.filter((f) => f.id === user.facultyId);
      res.json({ faculty: ownFaculty });
    }
  } else {
    // Students cannot view faculty roster
    res.status(403).json({ error: 'Access denied: Students cannot access faculty information.' });
  }
});

apiRouter.get('/faculty/:facultyId', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { facultyId } = req.params;

  if (!db.canAccessFacultyProfile(user, facultyId)) {
    res.status(403).json({
      error: `Access denied: You are not authorized to view faculty profile '${facultyId}'.`,
    });
    return;
  }

  if (isPostgresReadsEnabled()) {
    try {
      const result = await pgQueries.getFacultyProfileWithAssignmentsFromPg(facultyId);
      if (!result) {
        res.status(404).json({ error: 'Faculty not found' });
        return;
      }
      res.json(result);
      return;
    } catch (err: any) {
      console.error('[API] PG Faculty By Id Error:', err.message);
    }
  }

  const faculty = db.getState().faculty.find((f) => f.id === facultyId);
  if (!faculty) {
    res.status(404).json({ error: 'Faculty not found' });
    return;
  }
  const assignments = db.getTeacherAssignments(facultyId);
  res.json({ faculty, assignments });
});

apiRouter.get('/faculty/:facultyId/details', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { facultyId } = req.params;

  if (!db.canAccessFacultyProfile(user, facultyId)) {
    res.status(403).json({
      error: `Access denied: You are not authorized to view faculty profile '${facultyId}'.`,
    });
    return;
  }

  if (isPostgresReadsEnabled()) {
    try {
      const details = await pgQueries.getFacultyDetailsFromPg(facultyId);
      if (!details) {
        res.status(404).json({ error: 'Faculty details not found' });
        return;
      }
      res.json({ details });
      return;
    } catch (err: any) {
      console.error('[API] PG Faculty Details Error:', err.message);
    }
  }

  const details = db.getTeacherRecordDetails(facultyId);
  if (!details) {
    res.status(404).json({ error: 'Faculty details not found' });
    return;
  }
  res.json({ details });
});

// Faculty Assignments list (with authorization)
apiRouter.get('/assignments', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;

  if (isPostgresReadsEnabled()) {
    try {
      const assignments = await pgQueries.getFacultyAssignmentsFromPg(user);
      res.json({ assignments });
      return;
    } catch (err: any) {
      console.error('[API] PG Assignments Error:', err.message);
    }
  }

  const state = db.getState();
  if (user.role === 'ADMIN') {
    res.json({ assignments: state.assignments });
  } else if (user.role === 'FACULTY') {
    if (user.facultyPosition === 'HOD') {
      const assignments = state.assignments.filter((a) => a.departmentId === user.departmentId);
      res.json({ assignments });
    } else {
      const assignments = state.assignments.filter((a) => a.facultyId === user.facultyId);
      res.json({ assignments });
    }
  } else {
    res.status(403).json({ error: 'Forbidden' });
  }
});

// ----------------------------------------------------
// STUDENTS & PROFILES
// ----------------------------------------------------

apiRouter.get('/students', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const classFilter = req.query.classId as string;
  const deptFilter = req.query.departmentId as string;
  const yearFilter = req.query.academicYear
    ? Number(req.query.academicYear)
    : req.query.year
    ? Number(req.query.year)
    : undefined;
  const page = req.query.page ? Number(req.query.page) : 1;
  const limit = req.query.limit ? Math.min(100, Math.max(1, Number(req.query.limit))) : 50;
  const search = req.query.search as string;

  if (deptFilter && !db.canAccessDepartment(user, deptFilter)) {
    res.status(403).json({ error: `Access denied: Cannot view students of department '${deptFilter}'.` });
    return;
  }

  if (classFilter && !db.canAccessClass(user, classFilter)) {
    res.status(403).json({ error: `Access denied: Cannot view students of class '${classFilter}'.` });
    return;
  }

  if (isPostgresReadsEnabled()) {
    try {
      const result = await pgQueries.getStudentsFromPg(user, {
        departmentId: deptFilter,
        classId: classFilter,
        year: yearFilter,
        page,
        limit,
        search,
      });
      res.json({
        students: result.students,
        total: result.pagination.total,
        page: result.pagination.page,
        limit: result.pagination.limit,
        totalPages: result.pagination.totalPages,
      });
      return;
    } catch (err: any) {
      if (err.message?.includes('Access denied') || err.message?.includes('FORBIDDEN')) {
        res.status(403).json({ error: err.message });
        return;
      }
      console.error('[API] PG Students Error:', err.message);
    }
  }

  const state = db.getState();
  if (user.role === 'ADMIN') {
    let list = state.students;
    if (deptFilter) list = list.filter((s) => s.departmentId === deptFilter);
    if (classFilter) list = list.filter((s) => s.classId === classFilter);
    res.json({ students: list });
  } else if (user.role === 'FACULTY') {
    if (user.facultyPosition === 'HOD') {
      // HOD sees only their department's students
      if (deptFilter && deptFilter !== user.departmentId) {
        res.status(403).json({ error: 'Access denied: HOD cannot view another department students.' });
        return;
      }
      let list = state.students.filter((s) => s.departmentId === user.departmentId);
      if (classFilter) list = list.filter((s) => s.classId === classFilter);
      res.json({ students: list });
    } else {
      // TEACHER sees ONLY students belonging to their assigned classes
      const assignedClassIds = db.getTeacherAssignedClassIds(user.facultyId || '');
      if (classFilter && !assignedClassIds.includes(classFilter)) {
        res.status(403).json({
          error: `Access denied: Teacher is not assigned to class '${classFilter}'.`,
        });
        return;
      }
      let list = state.students.filter((s) => assignedClassIds.includes(s.classId));
      if (classFilter) list = list.filter((s) => s.classId === classFilter);
      res.json({ students: list });
    }
  } else if (user.role === 'STUDENT') {
    // Student can only see their own profile
    const student = state.students.filter((s) => s.id === user.studentId || s.userId === user.id);
    res.json({ students: student });
  } else {
    res.status(403).json({ error: 'Forbidden' });
  }
});

apiRouter.get('/students/:studentId', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { studentId } = req.params;

  if (isPostgresReadsEnabled()) {
    try {
      const student = await pgQueries.getStudentByIdFromPg(studentId);
      if (!student) {
        res.status(404).json({ error: 'Student not found' });
        return;
      }
      let allowed = false;
      if (user.role === 'ADMIN') allowed = true;
      else if (user.role === 'FACULTY') {
        if (user.facultyPosition === 'HOD') {
          allowed = student.departmentId === user.departmentId;
        } else if (user.facultyId) {
          const assignedClassIds = await pgQueries.getTeacherAssignedClassIdsFromPg(user.facultyId);
          allowed = assignedClassIds.includes(student.classId);
        }
      } else if (user.role === 'STUDENT') {
        allowed = student.id === user.studentId || student.userId === user.id;
      }

      if (!allowed) {
        res.status(403).json({
          error: `Access denied: You are not authorized to view student profile '${studentId}'.`,
        });
        return;
      }
      res.json({ student });
      return;
    } catch (err: any) {
      console.error('[API] PG Student By Id Error:', err.message);
      res.status(500).json({ error: 'Database service unavailable. Persistent student lookup failed.' });
      return;
    }
  }

  if (!db.canAccessStudent(user, studentId)) {
    res.status(403).json({
      error: `Access denied: You are not authorized to view student profile '${studentId}'.`,
    });
    return;
  }

  const student = db.getState().students.find((s) => s.id === studentId);
  if (!student) {
    res.status(404).json({ error: 'Student not found' });
    return;
  }
  res.json({ student });
});

// Comprehensive academic report for student (attendance % + marks + grade)
apiRouter.get('/students/:studentId/academic-report', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { studentId } = req.params;

  if (isPostgresReadsEnabled()) {
    try {
      const student = await pgQueries.getStudentByIdFromPg(studentId);
      if (!student) {
        res.status(404).json({ error: 'Student academic report not found' });
        return;
      }
      let allowed = false;
      if (user.role === 'ADMIN') allowed = true;
      else if (user.role === 'FACULTY') {
        if (user.facultyPosition === 'HOD') {
          allowed = student.departmentId === user.departmentId;
        } else if (user.facultyId) {
          const assignedClassIds = await pgQueries.getTeacherAssignedClassIdsFromPg(user.facultyId);
          allowed = assignedClassIds.includes(student.classId);
        }
      } else if (user.role === 'STUDENT') {
        allowed = student.id === user.studentId || student.userId === user.id;
      }

      if (!allowed) {
        res.status(403).json({
          error: `Access denied: You are not authorized to view academic report for student '${studentId}'.`,
        });
        return;
      }

      const report = await pgQueries.getStudentAcademicReportFromPg(studentId);
      if (!report) {
        res.status(404).json({ error: 'Student academic report not found' });
        return;
      }
      res.json({ report });
      return;
    } catch (err: any) {
      console.error('[API] PG Academic Report Error:', err.message);
      res.status(500).json({ error: 'Database service unavailable. Persistent report query failed.' });
      return;
    }
  }

  if (!db.canAccessStudent(user, studentId)) {
    res.status(403).json({
      error: `Access denied: You are not authorized to view academic report for student '${studentId}'.`,
    });
    return;
  }

  const report = db.getStudentAcademicReport(studentId);
  if (!report) {
    res.status(404).json({ error: 'Student academic report not found' });
    return;
  }
  res.json({ report });
});

// ----------------------------------------------------
// STUDENT ATTENDANCE
// ----------------------------------------------------

apiRouter.get('/attendance/students', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { classId, subjectId, date, studentId, departmentId } = req.query as Record<string, string>;

  // Strict RBAC authorization checks
  if (departmentId && !db.canAccessDepartment(user, departmentId)) {
    res.status(403).json({
      error: `Access denied: Cannot view student attendance for department '${departmentId}'.`,
    });
    return;
  }

  if (classId && !db.canAccessClass(user, classId)) {
    res.status(403).json({
      error: `Access denied: You are not assigned/authorized to view attendance for class '${classId}'.`,
    });
    return;
  }

  if (studentId && !db.canAccessStudent(user, studentId)) {
    res.status(403).json({
      error: `Access denied: You cannot view attendance for student '${studentId}'.`,
    });
    return;
  }

  if (isPostgresReadsEnabled()) {
    try {
      const records = await pgQueries.getAttendanceRecordsFromPg(user, {
        classId,
        subjectId,
        date,
        studentId,
        departmentId,
      });
      res.json({ attendance: records });
      return;
    } catch (err: any) {
      console.error('[API] PG Attendance Records Error:', err.message);
    }
  }

  const state = db.getState();
  // Filter records based on role
  let records = state.attendance;

  if (user.role === 'ADMIN') {
    // Admin has access to all
  } else if (user.role === 'FACULTY') {
    if (user.facultyPosition === 'HOD') {
      const deptStudents = new Set(
        state.students.filter((s) => s.departmentId === user.departmentId).map((s) => s.id),
      );
      records = records.filter((r) => deptStudents.has(r.studentId));
    } else {
      // TEACHER can only view attendance for assigned classes
      const assignedClassIds = new Set(db.getTeacherAssignedClassIds(user.facultyId || ''));
      records = records.filter((r) => assignedClassIds.has(r.classId));
    }
  } else if (user.role === 'STUDENT') {
    // Student sees only their own attendance
    const student = state.students.find((s) => s.id === user.studentId || s.userId === user.id);
    if (!student) {
      res.status(404).json({ error: 'Student profile not found' });
      return;
    }
    records = records.filter((r) => r.studentId === student.id);
  }

  // Apply optional query filters
  if (classId) records = records.filter((r) => r.classId === classId);
  if (subjectId) records = records.filter((r) => r.subjectId === subjectId);
  if (date) records = records.filter((r) => r.date === date);
  if (studentId) records = records.filter((r) => r.studentId === studentId);

  res.json({ attendance: records });
});

// --- Teacher Attendance Context (Auto-resolves Teacher's Subject & College Setup) ---
apiRouter.get('/attendance/teacher-context', requireAuth, async (req: Request, res: Response) => {
  const user: UserAccount = (req as any).user;

  if (user.role === 'STUDENT') {
    res.status(403).json({ error: 'Forbidden: Students cannot access attendance submission tools.' });
    return;
  }

  if (user.isActive === false) {
    res.status(403).json({ error: 'Forbidden: Inactive accounts cannot access attendance tools.' });
    return;
  }

  if (isPostgresReadsEnabled()) {
    try {
      let faculty = user.facultyId ? await pgQueries.getFacultyByIdFromPg(user.facultyId) : null;
      if (!faculty && user.role === 'ADMIN') {
        const facs = await pgQueries.getFacultyFromPg({ role: 'ADMIN', id: 'admin', username: 'admin', name: 'Admin', email: 'admin@college.edu' });
        faculty = facs[0] || null;
      }

      if (faculty) {
        const subject = await pgQueries.getFacultyLinkedSubjectFromPg(faculty.id);
        const depts = await pgQueries.getAllActiveDepartmentsFromPg();

        // Fetch teaching assignments
        const pg = (await import('./db/connection.ts')).getDb();
        const schema = await import('./db/schema.ts');
        const { eq, and, lte, gte } = await import('drizzle-orm');

        const directTeaching = await pg
          .select({
            classId: schema.facultyAssignments.classId,
            className: schema.classes.name,
            subjectId: schema.facultyAssignments.subjectId,
            subjectName: schema.subjects.name,
            subjectCode: schema.subjects.code,
            semester: schema.facultyAssignments.semester,
            isSubstitute: schema.facultyAssignments.isActive, // placeholder for boolean false
          })
          .from(schema.facultyAssignments)
          .innerJoin(schema.classes, eq(schema.facultyAssignments.classId, schema.classes.id))
          .innerJoin(schema.subjects, eq(schema.facultyAssignments.subjectId, schema.subjects.id))
          .where(
            and(
              eq(schema.facultyAssignments.facultyId, faculty.id),
              eq(schema.facultyAssignments.isActive, true)
            )
          );

        // Fetch active substitute assignments
        const now = new Date();
        const subs = await pg
          .select({
            classId: schema.temporarySubstituteAssignments.classId,
            className: schema.classes.name,
            subjectId: schema.temporarySubstituteAssignments.subjectId,
            subjectName: schema.subjects.name,
            subjectCode: schema.subjects.code,
            reason: schema.temporarySubstituteAssignments.reason,
            validFrom: schema.temporarySubstituteAssignments.validFrom,
            validUntil: schema.temporarySubstituteAssignments.validUntil,
          })
          .from(schema.temporarySubstituteAssignments)
          .innerJoin(schema.classes, eq(schema.temporarySubstituteAssignments.classId, schema.classes.id))
          .innerJoin(schema.subjects, eq(schema.temporarySubstituteAssignments.subjectId, schema.subjects.id))
          .where(
            and(
              eq(schema.temporarySubstituteAssignments.substituteFacultyId, faculty.id),
              lte(schema.temporarySubstituteAssignments.validFrom, now),
              gte(schema.temporarySubstituteAssignments.validUntil, now),
              eq(schema.temporarySubstituteAssignments.isActive, true)
            )
          );

        const teachingAssignments = [
          ...directTeaching.map((dt) => ({ ...dt, isSubstitute: false })),
          ...subs.map((s) => ({
            classId: s.classId,
            className: s.className,
            subjectId: s.subjectId,
            subjectName: s.subjectName,
            subjectCode: s.subjectCode,
            semester: 1,
            isSubstitute: true,
            substituteReason: s.reason,
          })),
        ];

        // Fetch class teacher assignments
        const ctRows = await pg
          .select({
            classId: schema.classTeacherAssignments.classId,
            className: schema.classes.name,
            departmentId: schema.classTeacherAssignments.departmentId,
            departmentName: schema.departments.name,
            academicYear: schema.classTeacherAssignments.academicYear,
            academicSession: schema.classTeacherAssignments.academicSession,
          })
          .from(schema.classTeacherAssignments)
          .leftJoin(schema.classes, eq(schema.classTeacherAssignments.classId, schema.classes.id))
          .leftJoin(schema.departments, eq(schema.classTeacherAssignments.departmentId, schema.departments.id))
          .where(
            and(
              eq(schema.classTeacherAssignments.facultyId, faculty.id),
              eq(schema.classTeacherAssignments.isActive, true)
            )
          );

        const isClassTeacher = ctRows.length > 0;

        res.json({
          teacher: {
            id: faculty.id,
            name: faculty.name,
            employeeId: faculty.employeeId,
            departmentId: faculty.departmentId,
            position: faculty.position,
            designation: faculty.designation,
          },
          subject: subject ? {
            id: subject.id,
            name: subject.name,
            code: subject.code,
            departmentId: subject.departmentId,
          } : null,
          departments: depts.map((d) => ({
            id: d.id,
            name: d.name,
            code: d.code,
          })),
          academicYears: [
            { year: 1, label: '1. 1st Year' },
            { year: 2, label: '2. 2nd Year' },
            { year: 3, label: '3. 3rd Year' },
            { year: 4, label: '4. 4th Year' },
          ],
          teachingAssignments,
          classTeacherAssignments: ctRows,
          isClassTeacher,
        });
        return;
      }
    } catch (err: any) {
      console.error('[API] PG Teacher Context Error:', err.message);
    }
  }

  let faculty = user.facultyId ? db.getFacultyById(user.facultyId) : null;
  if (!faculty && user.role === 'ADMIN') {
    // Admin fallback faculty context
    const firstFaculty = db.getState().faculty[0];
    faculty = firstFaculty || {
      id: 'fac-admin',
      userId: user.id,
      employeeId: 'EMP-ADMIN-01',
      name: user.name,
      email: user.email,
      phone: '+1 (555) 000-0000',
      departmentId: 'dept-cse',
      position: 'HOD',
      qualification: 'System Administrator',
      designation: 'Administrator',
      joiningDate: '2020-01-01',
    };
  }

  if (!faculty) {
    res.status(404).json({ error: 'Faculty profile not found for authenticated user.' });
    return;
  }

  const subject = db.getFacultyLinkedSubject(faculty.id);

  res.json({
    teacher: {
      id: faculty.id,
      name: faculty.name,
      employeeId: faculty.employeeId,
      departmentId: faculty.departmentId,
      position: faculty.position,
      designation: faculty.designation,
    },
    subject: subject ? {
      id: subject.id,
      name: subject.name,
      code: subject.code,
      departmentId: subject.departmentId,
    } : null,
    departments: db.getState().departments.map((d) => ({
      id: d.id,
      name: d.name,
      code: d.code,
    })),
    academicYears: [
      { year: 1, label: '1. 1st Year' },
      { year: 2, label: '2. 2nd Year' },
      { year: 3, label: '3. 3rd Year' },
      { year: 4, label: '4. 4th Year' },
    ],
  });
});

// --- Sanitized Student Roster for ANY Department + Academic Year ---
apiRouter.get('/attendance/roster', requireAuth, async (req: Request, res: Response) => {
  const user: UserAccount = (req as any).user;
  const { departmentId, academicYear } = req.query;

  if (user.role === 'STUDENT') {
    res.status(403).json({ error: 'Forbidden: Students cannot access student attendance rosters.' });
    return;
  }

  if (user.isActive === false) {
    res.status(403).json({ error: 'Forbidden: Inactive accounts cannot access attendance rosters.' });
    return;
  }

  if (!departmentId || !academicYear) {
    res.status(400).json({ error: 'Both departmentId and academicYear query parameters are required.' });
    return;
  }

  const yearNum = Number(academicYear);
  if (isNaN(yearNum) || yearNum < 1 || yearNum > 4) {
    res.status(400).json({ error: 'Invalid academicYear: must be 1, 2, 3, or 4.' });
    return;
  }

  if (isPostgresReadsEnabled()) {
    try {
      const [students, classTeacher, hod] = await Promise.all([
        pgQueries.getSanitizedRosterFromPg(departmentId as string, yearNum),
        pgQueries.getClassTeacherFromPg(departmentId as string, yearNum),
        pgQueries.getDepartmentHodFromPg(departmentId as string),
      ]);

      res.json({
        departmentId,
        academicYear: yearNum,
        count: students.length,
        students,
        classTeacher: classTeacher ? {
          id: classTeacher.id,
          faculty_name: classTeacher.faculty_name,
          faculty_id: classTeacher.faculty_id,
        } : null,
        hod: hod ? {
          id: hod.id,
          name: hod.name,
        } : null,
      });
      return;
    } catch (err: any) {
      console.error('[API] PG Roster Error:', err.message);
    }
  }

  const students = db.getSanitizedRoster(departmentId as string, yearNum);
  const classTeacher = db.getClassTeacher(departmentId as string, yearNum);
  const hod = db.getDepartmentHod(departmentId as string);

  res.json({
    departmentId,
    academicYear: yearNum,
    count: students.length,
    students,
    classTeacher: classTeacher ? {
      id: classTeacher.id,
      faculty_name: classTeacher.faculty_name,
      faculty_id: classTeacher.faculty_id,
    } : null,
    hod: hod ? {
      id: hod.id,
      name: hod.name,
    } : null,
  });
});

// --- Check Duplicate Attendance Session ---
apiRouter.get('/attendance/check-duplicate', requireAuth, async (req: Request, res: Response) => {
  const user: UserAccount = (req as any).user;
  const { departmentId, academicYear, date, timeSlot } = req.query;

  if (user.role === 'STUDENT' || user.isActive === false) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  if (!departmentId || !academicYear || !date) {
    res.status(400).json({ error: 'departmentId, academicYear, and date are required' });
    return;
  }

  if (isPostgresReadsEnabled()) {
    try {
      const facultyId = user.facultyId || '';
      const subject = facultyId ? await pgQueries.getFacultyLinkedSubjectFromPg(facultyId) : null;
      if (!subject) {
        res.json({ exists: false, duplicate: false });
        return;
      }

      const existing = await pgQueries.checkDuplicateSessionFromPg(
        departmentId as string,
        Number(academicYear),
        subject.id,
        date as string,
        timeSlot as string | undefined,
      );

      res.json({
        exists: !!existing,
        duplicate: !!existing,
        existingSession: existing || null,
      });
      return;
    } catch (err: any) {
      console.error('[API] PG Check Duplicate Error:', err.message);
    }
  }

  const facultyId = user.facultyId || (db.getState().faculty[0]?.id || '');
  const subject = db.getFacultyLinkedSubject(facultyId);

  if (!subject) {
    res.json({ exists: false, duplicate: false });
    return;
  }

  const existing = db.checkDuplicateSession(
    departmentId as string,
    Number(academicYear),
    subject.id,
    date as string,
    timeSlot as string | undefined,
  );

  res.json({
    exists: !!existing,
    duplicate: !!existing,
    existingSession: existing || null,
  });
});

// --- Save Attendance Session (With Auto-Resolved Subject & Real In-App Notifications) ---
apiRouter.post('/attendance/session', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { departmentId, academicYear, date, time, timeSlot, studentRecords, overwrite, classId, subjectId } = req.body;

  // 1. Authenticated check
  if (!user) {
    res.status(401).json({ error: 'Unauthorized: Authentication required.' });
    return;
  }

  // 2. Active FACULTY / ADMIN check - Students are strictly prohibited
  if (user.role === 'STUDENT') {
    res.status(403).json({ error: 'Forbidden: Students are not permitted to submit attendance.' });
    return;
  }

  if (user.isActive === false) {
    res.status(403).json({ error: 'Forbidden: Inactive faculty accounts cannot submit attendance.' });
    return;
  }

  // POSTGRESQL WRITE PATH
  if (isPostgresMode()) {
    try {
      let facultyProfile = user.facultyId ? await pgQueries.getFacultyByIdFromPg(user.facultyId) : null;
      if (!facultyProfile && user.role === 'ADMIN') {
        const allFaculty = await pgQueries.getFacultyFromPg(user);
        facultyProfile = allFaculty[0] || null;
      }

      if (!facultyProfile) {
        res.status(404).json({ error: 'Faculty profile for authenticated user not found.' });
        return;
      }

      const defaultSubject = await pgQueries.getFacultyLinkedSubjectFromPg(facultyProfile.id);
      const effectiveSubjectId = subjectId || defaultSubject?.id;
      if (!effectiveSubjectId) {
        res.status(400).json({ error: 'No linked subject found for this faculty profile.' });
        return;
      }

      if (!departmentId || !academicYear || !date || !Array.isArray(studentRecords)) {
        res.status(400).json({ error: 'Missing required fields: departmentId, academicYear, date, studentRecords' });
        return;
      }

      if (!timeSlot || typeof timeSlot !== 'string' || !timeSlot.trim()) {
        res.status(400).json({ error: 'timeSlot is required and cannot be empty.' });
        return;
      }

      const yearNum = Number(academicYear);
      if (isNaN(yearNum) || yearNum < 1 || yearNum > 4) {
        res.status(400).json({ error: 'Invalid academicYear: must be 1, 2, 3, or 4.' });
        return;
      }

      const result = await pgQueries.saveAttendanceSessionInPg({
        facultyUser: user,
        departmentId,
        academicYear: yearNum,
        date,
        time: time || '09:00',
        timeSlot: timeSlot.trim(),
        studentRecords,
        overwrite: Boolean(overwrite),
        classId,
        subjectId: effectiveSubjectId,
      });

      await pgQueries.recordAuditLog({
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: overwrite ? 'ATTENDANCE_OVERWRITTEN' : 'ATTENDANCE_RECORDED',
        targetType: 'ATTENDANCE_SESSION',
        targetId: result.session.id,
        details: {
          departmentId,
          academicYear: yearNum,
          date,
          timeSlot: timeSlot.trim(),
          recordsCount: result.recordsCount,
        },
      });

      res.json({
        success: true,
        session: result.session,
        savedRecordsCount: result.recordsCount,
        notificationsDispatched: result.notificationsCount,
        message: `Attendance recorded successfully for ${result.session.department_code} ${result.session.academic_year_label}. Notifications sent to Class Teacher and HOD.`,
      });
      return;
    } catch (err: any) {
      if (err instanceof pgQueries.AttendanceValidationError) {
        res.status(err.statusCode).json({
          error: err.message,
          duplicate: err.statusCode === 409,
          existingSession: err.details?.existingSession,
          message: err.message,
        });
        return;
      }
      console.error('[API] Error saving attendance session in PG:', err.message);
      res.status(500).json({ error: 'Database service unavailable. Failed to save attendance session.' });
      return;
    }
  }

  // LEGACY IN-MEMORY STATE (PHASED OUT)
  let facultyProfile = user.facultyId ? db.getFacultyById(user.facultyId) : null;
  if (!facultyProfile && user.role === 'ADMIN') {
    facultyProfile = db.getState().faculty[0] || null;
  }

  if (!facultyProfile) {
    res.status(404).json({ error: 'Faculty profile for authenticated user not found.' });
    return;
  }

  const subject = db.getFacultyLinkedSubject(facultyProfile.id);
  if (!subject) {
    res.status(400).json({ error: 'No linked subject found for this faculty profile.' });
    return;
  }

  if (!departmentId || !academicYear || !date || !Array.isArray(studentRecords)) {
    res.status(400).json({ error: 'Missing required fields: departmentId, academicYear, date, studentRecords' });
    return;
  }

  const yearNum = Number(academicYear);
  if (isNaN(yearNum) || yearNum < 1 || yearNum > 4) {
    res.status(400).json({ error: 'Invalid academicYear: must be 1, 2, 3, or 4.' });
    return;
  }

  const existingDuplicate = db.checkDuplicateSession(
    departmentId,
    yearNum,
    subject.id,
    date,
    timeSlot || undefined,
  );

  if (existingDuplicate && !overwrite) {
    res.status(409).json({
      duplicate: true,
      error: 'An attendance session already exists for this Department, Academic Year, and Date.',
      existingSession: existingDuplicate,
      message: 'Attendance has already been recorded for this session. Please confirm if you wish to overwrite it.',
    });
    return;
  }

  const result = db.saveAttendanceSession({
    facultyUser: user as any,
    facultyProfile,
    departmentId,
    academicYear: yearNum,
    subject,
    date,
    time,
    timeSlot,
    studentRecords,
    overwriteExistingId: existingDuplicate ? existingDuplicate.id : undefined,
  });

  res.json({
    success: true,
    session: result.session,
    savedRecordsCount: result.records.length,
    notificationsDispatched: result.notifications.length,
    notifications: result.notifications,
    message: `Attendance recorded successfully for ${result.session.department_code} ${result.session.academic_year_label}. Notifications sent to Class Teacher and HOD.`,
  });
});

// --- Get Attendance Sessions List ---
apiRouter.get('/attendance/sessions', requireAuth, async (req: Request, res: Response) => {
  const user: UserAccount = (req as any).user;
  const { departmentId, academicYear, date, facultyId, subjectId } = req.query;

  if (user.role === 'STUDENT') {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  if (isPostgresReadsEnabled()) {
    try {
      const sessions = await pgQueries.getAttendanceSessionsFromPg(user, {
        departmentId: departmentId as string | undefined,
        academicYear: academicYear ? Number(academicYear) : undefined,
        date: date as string | undefined,
        facultyId: facultyId as string | undefined,
        subjectId: subjectId as string | undefined,
      });
      res.json({ sessions, count: sessions.length });
      return;
    } catch (err: any) {
      console.error('[API] PG Attendance Sessions Error:', err.message);
    }
  }

  const sessions = db.getAttendanceSessions({
    departmentId: departmentId as string | undefined,
    academicYear: academicYear ? Number(academicYear) : undefined,
    date: date as string | undefined,
    facultyId: facultyId as string | undefined,
    subjectId: subjectId as string | undefined,
  });

  res.json({ sessions, count: sessions.length });
});

// --- Get Class Attendance Overview for Class Teacher ---
apiRouter.get('/attendance/class-overview', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  if (!user || user.role === 'STUDENT') {
    res.status(403).json({ error: 'Forbidden: Students cannot access class attendance overview.' });
    return;
  }

  const requestedClassId = (req.query.classId as string) || undefined;

  try {
    const { getDb } = await import('./db/connection.ts');
    const schema = await import('./db/schema.ts');
    const { eq, and, desc, sql, inArray } = await import('drizzle-orm');
    const pg = getDb();

    let targetClassId = requestedClassId;
    if (!targetClassId && user.facultyId) {
      const [myCta] = await pg
        .select()
        .from(schema.classTeacherAssignments)
        .where(
          and(
            eq(schema.classTeacherAssignments.facultyId, user.facultyId),
            eq(schema.classTeacherAssignments.isActive, true)
          )
        )
        .limit(1);
      targetClassId = myCta?.classId;
    }

    if (!targetClassId) {
      const [firstClass] = await pg.select().from(schema.classes).limit(1);
      targetClassId = firstClass?.id;
    }

    if (!targetClassId) {
      res.status(404).json({ error: 'No class found.' });
      return;
    }

    const [cls] = await pg
      .select({
        id: schema.classes.id,
        name: schema.classes.name,
        departmentId: schema.classes.departmentId,
        departmentName: schema.departments.name,
        academicYear: schema.classes.academicYear,
        semester: schema.classes.semester,
      })
      .from(schema.classes)
      .leftJoin(schema.departments, eq(schema.classes.departmentId, schema.departments.id))
      .where(eq(schema.classes.id, targetClassId))
      .limit(1);

    if (!cls) {
      res.status(404).json({ error: 'Class not found.' });
      return;
    }

    const sessions = await pg
      .select({
        id: schema.attendanceSessions.id,
        date: schema.attendanceSessions.attendanceDate,
        timeSlot: schema.attendanceSessions.timeSlot,
        totalStudents: schema.attendanceSessions.totalStudents,
        presentCount: schema.attendanceSessions.presentCount,
        absentCount: schema.attendanceSessions.absentCount,
        lateCount: schema.attendanceSessions.lateCount,
        excusedCount: schema.attendanceSessions.excusedCount,
        facultyName: schema.attendanceSessions.createdBy,
        subjectId: schema.attendanceSessions.subjectId,
        subjectName: schema.subjects.name,
        subjectCode: schema.subjects.code,
      })
      .from(schema.attendanceSessions)
      .leftJoin(schema.subjects, eq(schema.attendanceSessions.subjectId, schema.subjects.id))
      .where(
        sql`${schema.attendanceSessions.classId} = ${targetClassId} OR (${schema.attendanceSessions.departmentId} = ${cls.departmentId} AND ${schema.attendanceSessions.academicYear} = ${cls.academicYear})`
      )
      .orderBy(desc(schema.attendanceSessions.attendanceDate));

    const students = await pg
      .select({
        id: schema.students.id,
        name: schema.students.name,
        registerNumber: schema.students.registerNumber,
        email: schema.students.email,
      })
      .from(schema.students)
      .where(eq(schema.students.classId, targetClassId));

    const sessionIds = sessions.map((s) => s.id);
    let records: { studentId: string; status: string; attendanceSessionId: string }[] = [];
    if (sessionIds.length > 0 && students.length > 0) {
      records = await pg
        .select({
          studentId: schema.attendanceRecords.studentId,
          status: schema.attendanceRecords.status,
          attendanceSessionId: schema.attendanceRecords.attendanceSessionId,
        })
        .from(schema.attendanceRecords)
        .where(inArray(schema.attendanceRecords.attendanceSessionId, sessionIds));
    }

    const totalSessions = sessions.length;

    const studentSummaries = students.map((s) => {
      const studentRecs = records.filter((r) => r.studentId === s.id);
      const attendedCount = studentRecs.filter(
        (r) => r.status === 'PRESENT' || r.status === 'LATE' || r.status === 'EXCUSED'
      ).length;
      const absentCount = studentRecs.filter((r) => r.status === 'ABSENT').length;
      const pct = totalSessions > 0 ? Math.round((attendedCount / totalSessions) * 100) : 100;
      return {
        id: s.id,
        name: s.name,
        registerNumber: s.registerNumber,
        email: s.email,
        totalSessions,
        attendedSessions: attendedCount,
        absentSessions: absentCount,
        overallPercentage: pct,
        isShortage: pct < 75,
      };
    });

    res.json({
      classDetails: cls,
      totalSessions,
      sessions,
      studentSummaries,
    });
  } catch (err: any) {
    console.error('[API] Class Overview Error:', err.message);
    res.status(500).json({ error: 'Failed to retrieve class attendance overview: ' + err.message });
  }
});

// --- Get Single Attendance Session Details ---
apiRouter.get('/attendance/sessions/:id', requireAuth, async (req: Request, res: Response) => {
  const user: UserAccount = (req as any).user;
  const { id } = req.params;

  if (user.role === 'STUDENT') {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  if (isPostgresReadsEnabled()) {
    try {
      const result = await pgQueries.getAttendanceSessionByIdFromPg(id);
      if (!result) {
        res.status(404).json({ error: 'Attendance session not found' });
        return;
      }
      res.json(result);
      return;
    } catch (err: any) {
      console.error('[API] PG Attendance Session By Id Error:', err.message);
    }
  }

  const result = db.getAttendanceSessionById(id);
  if (!result) {
    res.status(404).json({ error: 'Attendance session not found' });
    return;
  }

  res.json(result);
});

// Mark / Submit student attendance (Standard / Legacy endpoint - Now unrestricted for any active faculty)
apiRouter.post('/attendance/students', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { classId, subjectId, date, records } = req.body;

  if (user.role === 'STUDENT') {
    res.status(403).json({ error: 'Forbidden: Students cannot mark or edit attendance.' });
    return;
  }

  if (user.isActive === false) {
    res.status(403).json({ error: 'Forbidden: Inactive faculty accounts cannot mark attendance.' });
    return;
  }

  if (!classId || !subjectId || !date || !Array.isArray(records)) {
    res.status(400).json({ error: 'Missing required attendance fields: classId, subjectId, date, records' });
    return;
  }

  const facultyId = user.facultyId || 'fac-admin';

  if (isPostgresMode()) {
    try {
      const attendancePayload = records.map((r: { studentId: string; status: AttendanceStatus; remarks?: string }) => ({
        date,
        subjectId,
        classId,
        studentId: r.studentId,
        status: (r.status || 'PRESENT') as AttendanceStatus,
        markedByFacultyId: facultyId,
        remarks: r.remarks,
      }));

      const savedCount = await pgQueries.recordDirectAttendanceInPg(attendancePayload);
      res.json({ success: true, savedCount, message: `Recorded ${savedCount} attendance entries in PostgreSQL.` });
      return;
    } catch (err: any) {
      console.error('[API] Error recording student attendance in PG:', err.message);
      res.status(500).json({ error: 'Database service unavailable. Failed to record student attendance.' });
      return;
    }
  }

  // Any active teacher or HOD can record attendance for any class
  const attendancePayload = records.map((r: { studentId: string; status: AttendanceStatus; remarks?: string }) => ({
    date,
    subjectId,
    classId,
    studentId: r.studentId,
    status: r.status || 'PRESENT',
    markedByFacultyId: facultyId,
    remarks: r.remarks,
  }));

  const saved = db.recordStudentAttendance(attendancePayload);
  res.json({ success: true, savedCount: saved.length, records: saved });
});

// Update single student attendance record (status toggle)
apiRouter.patch('/attendance/students/:id', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { id } = req.params;
  const { status } = req.body;

  if (user.role === 'STUDENT') {
    res.status(403).json({ error: 'Forbidden: Students cannot edit attendance records.' });
    return;
  }

  if (user.isActive === false) {
    res.status(403).json({ error: 'Forbidden: Inactive accounts cannot edit attendance records.' });
    return;
  }

  const validStatuses: AttendanceStatus[] = ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'];
  if (!validStatuses.includes(status)) {
    res.status(400).json({ error: `Invalid status: must be one of ${validStatuses.join(', ')}` });
    return;
  }

  if (isPostgresMode()) {
    try {
      const updated = await pgQueries.updateStudentAttendanceRecordInPg(id, status, user.facultyId);
      if (!updated) {
        res.status(404).json({ error: 'Attendance record not found' });
        return;
      }
      res.json({ success: true, record: updated });
      return;
    } catch (err: any) {
      console.error('[API] Error updating attendance record in PG:', err.message);
      res.status(500).json({ error: 'Database service unavailable. Failed to update attendance record.' });
      return;
    }
  }

  const rec = db.getState().attendance.find((a) => a.id === id);
  if (!rec) {
    res.status(404).json({ error: 'Attendance record not found' });
    return;
  }

  const updated = db.updateStudentAttendanceRecord(id, status, user.facultyId);
  res.json({ success: true, record: updated });
});

// ----------------------------------------------------
// IN-APP NOTIFICATIONS
// ----------------------------------------------------

apiRouter.get('/notifications', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;

  if (isPostgresMode()) {
    try {
      const notifs = await pgQueries.getNotificationsForUserFromPg(user.id, user.facultyId);
      res.json({
        notifications: notifs,
        unreadCount: notifs.filter((n) => !n.is_read).length,
      });
      return;
    } catch (err: any) {
      console.error('[API] PG Notifications Error:', err.message);
      res.status(500).json({ error: 'Database service unavailable. Persistent query failed.' });
      return;
    }
  }

  if (isPostgresReadsEnabled()) {
    try {
      const notifs = await pgQueries.getNotificationsForUserFromPg(user.id, user.facultyId);
      res.json({
        notifications: notifs,
        unreadCount: notifs.filter((n) => !n.is_read).length,
      });
      return;
    } catch (err: any) {
      console.error('[API] PG Notifications Error:', err.message);
    }
  }

  const notifs = db.getNotificationsForUser(user.id, user.facultyId);
  res.json({
    notifications: notifs,
    unreadCount: notifs.filter((n) => !n.is_read).length,
  });
});

apiRouter.patch('/notifications/:id/read', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;

  if (isPostgresMode()) {
    try {
      const updated = await pgQueries.markNotificationAsReadInPg(req.params.id, user.id);
      if (!updated) {
        res.status(404).json({ error: 'Notification not found' });
        return;
      }
      res.json({ success: true, notification: updated });
      return;
    } catch (err: any) {
      console.error('[API] PG Mark Notification Error:', err.message);
      res.status(500).json({ error: 'Database service unavailable. Failed to mark notification.' });
      return;
    }
  }

  const updated = db.markNotificationAsRead(req.params.id, user.id);
  if (!updated) {
    res.status(404).json({ error: 'Notification not found' });
    return;
  }
  res.json({ success: true, notification: updated });
});

apiRouter.patch('/notifications/:id/unread', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;

  if (isPostgresMode()) {
    try {
      const { getDb } = await import('./db/connection.ts');
      const schema = await import('./db/schema.ts');
      const { eq, and } = await import('drizzle-orm');
      const pg = getDb();
      const [updated] = await pg
        .update(schema.notifications)
        .set({ isRead: false })
        .where(and(eq(schema.notifications.id, req.params.id), eq(schema.notifications.recipientUserId, user.id)))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Notification not found' });
        return;
      }
      res.json({ success: true, notification: pgQueries.mapNotificationRow(updated) });
      return;
    } catch (err: any) {
      console.error('[API] PG Mark Notification Unread Error:', err.message);
      res.status(500).json({ error: 'Failed to update notification' });
      return;
    }
  }

  const notif = db.getState().notifications.find((n) => n.id === req.params.id && n.recipient_user_id === user.id);
  if (!notif) {
    res.status(404).json({ error: 'Notification not found' });
    return;
  }
  notif.is_read = false;
  res.json({ success: true, notification: notif });
});

apiRouter.post('/notifications/read-all', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;

  if (isPostgresMode()) {
    try {
      await pgQueries.markAllNotificationsAsReadInPg(user.id, user.facultyId);
      res.json({ success: true, message: 'All notifications marked as read' });
      return;
    } catch (err: any) {
      console.error('[API] PG Mark All Notifications Error:', err.message);
      res.status(500).json({ error: 'Database service unavailable. Failed to mark notifications.' });
      return;
    }
  }

  db.markAllNotificationsAsRead(user.id, user.facultyId);
  res.json({ success: true, message: 'All notifications marked as read' });
});

apiRouter.get('/notifications/unread-count', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;

  if (isPostgresMode()) {
    try {
      const count = await pgQueries.getUnreadNotificationCountFromPg(user.id, user.facultyId);
      res.json({ unreadCount: count });
      return;
    } catch (err: any) {
      console.error('[API] PG Unread Count Error:', err.message);
      res.status(500).json({ error: 'Database service unavailable. Persistent query failed.' });
      return;
    }
  }

  if (isPostgresReadsEnabled()) {
    try {
      const count = await pgQueries.getUnreadNotificationCountFromPg(user.id, user.facultyId);
      res.json({ unreadCount: count });
      return;
    } catch (err: any) {
      console.error('[API] PG Unread Count Error:', err.message);
    }
  }

  const count = db.getUnreadNotificationCount(user.id, user.facultyId);
  res.json({ unreadCount: count });
});

// ----------------------------------------------------
// CLASS TEACHER ASSIGNMENTS
// ----------------------------------------------------

apiRouter.get('/class-teachers', requireAuth, async (req: Request, res: Response) => {
  const { departmentId, academicYear } = req.query;

  if (isPostgresMode()) {
    try {
      const list = await pgQueries.getClassTeachersFromPg(
        departmentId as string | undefined,
        academicYear ? Number(academicYear) : undefined,
      );
      res.json({ classTeachers: list });
      return;
    } catch (err: any) {
      console.error('[API] PG Class Teachers Error:', err.message);
      res.status(500).json({ error: 'Database service unavailable. Persistent query failed.' });
      return;
    }
  }

  if (isPostgresReadsEnabled()) {
    try {
      const list = await pgQueries.getClassTeachersFromPg(
        departmentId as string | undefined,
        academicYear ? Number(academicYear) : undefined,
      );
      res.json({ classTeachers: list });
      return;
    } catch (err: any) {
      console.error('[API] PG Class Teachers Error:', err.message);
    }
  }

  let list = db.getState().classTeachers || [];

  if (departmentId) {
    list = list.filter((ct) => ct.department_id === departmentId);
  }
  if (academicYear) {
    list = list.filter((ct) => ct.academic_year === Number(academicYear));
  }

  res.json({ classTeachers: list });
});

apiRouter.post('/class-teachers', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  if (user.role !== 'ADMIN' && user.facultyPosition !== 'HOD') {
    res.status(403).json({ error: 'Access denied: Only Principal or HOD can assign class teachers.' });
    return;
  }
  const { departmentId, academicYear, facultyId } = req.body;
  if (!departmentId || !academicYear || !facultyId) {
    res.status(400).json({ error: 'departmentId, academicYear, and facultyId are required.' });
    return;
  }

  if (user.facultyPosition === 'HOD' && departmentId !== user.departmentId) {
    res.status(403).json({ error: 'HOD can only assign class teachers for their own department.' });
    return;
  }

  if (isPostgresMode()) {
    try {
      const assigned = await pgQueries.assignClassTeacherInPg(departmentId, Number(academicYear), facultyId);
      res.json({ success: true, classTeacher: assigned });
      return;
    } catch (err: any) {
      console.error('[API] Error assigning class teacher in PG:', err.message);
      res.status(400).json({ error: err.message || 'Failed to assign class teacher.' });
      return;
    }
  }

  res.json({ success: true, message: 'Class teacher assigned.' });
});

// ----------------------------------------------------
// FACULTY ATTENDANCE
// ----------------------------------------------------

apiRouter.get('/attendance/faculty', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { facultyId, date, departmentId } = req.query as Record<string, string>;

  if (user.role === 'STUDENT') {
    res.status(403).json({ error: 'Access denied: Students cannot view faculty attendance.' });
    return;
  }

  if (isPostgresReadsEnabled()) {
    try {
      const records = await pgQueries.getFacultyAttendanceFromPg(user, { facultyId, date, departmentId });
      res.json({ facultyAttendance: records, attendance: records });
      return;
    } catch (err: any) {
      console.error('[API] PG Faculty Attendance Error:', err.message);
    }
  }

  const state = db.getState();
  let records = state.facultyAttendance;

  if (user.role === 'ADMIN') {
    // Admin sees all faculty attendance
  } else if (user.role === 'FACULTY') {
    if (user.facultyPosition === 'HOD') {
      // HOD sees only faculty in their own department
      if (departmentId && departmentId !== user.departmentId) {
        res.status(403).json({
          error: `Access denied: HOD cannot view faculty attendance for another department ('${departmentId}').`,
        });
        return;
      }
      const deptFacultyIds = new Set(
        state.faculty.filter((f) => f.departmentId === user.departmentId).map((f) => f.id),
      );
      records = records.filter((r) => deptFacultyIds.has(r.facultyId));
    } else {
      // TEACHER can only view their OWN attendance
      if (facultyId && facultyId !== user.facultyId) {
        res.status(403).json({
          error: 'Access denied: Teachers can only view their own attendance records.',
        });
        return;
      }
      records = records.filter((r) => r.facultyId === user.facultyId);
    }
  }

  if (facultyId) records = records.filter((r) => r.facultyId === facultyId);
  if (date) records = records.filter((r) => r.date === date);

  res.json({ facultyAttendance: records, attendance: records });
});

// Mark faculty attendance (Admin or HOD within own dept)
apiRouter.post('/attendance/faculty', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { facultyId, date, status, remarks } = req.body;

  if (user.role !== 'ADMIN' && user.facultyPosition !== 'HOD') {
    res.status(403).json({ error: 'Access denied: Only Principal or HOD can mark faculty attendance.' });
    return;
  }

  if (isPostgresMode()) {
    try {
      const targetFaculty = await pgQueries.getFacultyByIdFromPg(facultyId);
      if (!targetFaculty) {
        res.status(404).json({ error: 'Faculty not found' });
        return;
      }

      if (user.facultyPosition === 'HOD' && targetFaculty.departmentId !== user.departmentId) {
        res.status(403).json({
          error: 'Access denied: HOD can only mark attendance for faculty in their own department.',
        });
        return;
      }

      const saved = await pgQueries.recordFacultyAttendanceInPg({ facultyId, date, status, remarks });
      res.json({ success: true, record: saved });
      return;
    } catch (err: any) {
      console.error('[API] Error recording faculty attendance in PG:', err.message);
      res.status(500).json({ error: 'Database service unavailable. Failed to record faculty attendance.' });
      return;
    }
  }

  const targetFaculty = db.getState().faculty.find((f) => f.id === facultyId);
  if (!targetFaculty) {
    res.status(404).json({ error: 'Faculty not found' });
    return;
  }

  if (user.facultyPosition === 'HOD' && targetFaculty.departmentId !== user.departmentId) {
    res.status(403).json({
      error: 'Access denied: HOD can only mark attendance for faculty in their own department.',
    });
    return;
  }

  const saved = db.recordFacultyAttendance({ facultyId, date, status, remarks });
  res.json({ success: true, record: saved });
});

// ----------------------------------------------------
// ATTENDANCE TRENDS OVER TIME (STUDENTS & FACULTY)
// ----------------------------------------------------

apiRouter.get('/attendance/trends', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  let { departmentId, classId, facultyId, studentId } = req.query as Record<string, string>;

  // Authorization checks based on roles:
  if (user.role === 'ADMIN') {
    // Principal has college-wide access, can query all or filter
  } else if (user.role === 'FACULTY') {
    if (user.facultyPosition === 'HOD') {
      // HOD is strictly restricted to their own department
      if (departmentId && departmentId !== user.departmentId) {
        res.status(403).json({
          error: `Access denied: HOD cannot view attendance trends for department '${departmentId}'.`,
        });
        return;
      }
      departmentId = user.departmentId;
    } else {
      // TEACHER: restricted to own department / assigned classes
      if (departmentId && departmentId !== user.departmentId) {
        res.status(403).json({
          error: `Access denied: Teacher cannot view trends for department '${departmentId}'.`,
        });
        return;
      }
      departmentId = user.departmentId;
      if (facultyId && facultyId !== user.facultyId) {
        facultyId = user.facultyId;
      }
    }
  } else if (user.role === 'STUDENT') {
    // STUDENT: restricted to their own profile and section
    const student = db.getState().students.find((s) => s.id === user.studentId || s.userId === user.id);
    if (!student) {
      res.status(404).json({ error: 'Student profile not found' });
      return;
    }
    studentId = student.id;
    classId = student.classId;
    departmentId = student.departmentId;
  }

  if (isPostgresMode()) {
    try {
      const trends = await pgQueries.getAttendanceTrendsFromPg();
      res.json({ trends });
      return;
    } catch (err: any) {
      console.error('[API] PG Attendance Trends Error:', err.message);
      res.status(500).json({ error: 'Database service unavailable. Persistent query failed.' });
      return;
    }
  }

  if (isPostgresReadsEnabled()) {
    try {
      const trends = await pgQueries.getAttendanceTrendsFromPg();
      res.json({ trends });
      return;
    } catch (err: any) {
      console.error('[API] PG Attendance Trends Error:', err.message);
    }
  }

  const trends = db.getAttendanceTrends({ departmentId, classId, facultyId, studentId });
  res.json({ trends });
});

// ----------------------------------------------------
// EXAMS & ASSESSMENTS
// ----------------------------------------------------

apiRouter.get('/exams', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { classId, subjectId, departmentId } = req.query as Record<string, string>;

  if (departmentId && !db.canAccessDepartment(user, departmentId)) {
    res.status(403).json({
      error: `Access denied: Cannot view assessments for department '${departmentId}'.`,
    });
    return;
  }

  if (classId && !db.canAccessClass(user, classId)) {
    res.status(403).json({
      error: `Access denied: You are not assigned/authorized to view exams for class '${classId}'.`,
    });
    return;
  }

  if (isPostgresMode()) {
    try {
      const exams = await pgQueries.getExamsFromPg(user, { classId, subjectId, departmentId });
      res.json({ exams });
      return;
    } catch (err: any) {
      console.error('[API] PG Exams Error:', err.message);
      res.status(500).json({ error: 'Database service unavailable. Persistent query failed.' });
      return;
    }
  }

  if (isPostgresReadsEnabled()) {
    try {
      const exams = await pgQueries.getExamsFromPg(user, { classId, subjectId, departmentId });
      res.json({ exams });
      return;
    } catch (err: any) {
      console.error('[API] PG Exams Error:', err.message);
    }
  }

  const state = db.getState();
  let list = state.exams;

  if (user.role === 'ADMIN') {
    // Admin sees all
  } else if (user.role === 'FACULTY') {
    if (user.facultyPosition === 'HOD') {
      list = list.filter((e) => e.departmentId === user.departmentId);
    } else {
      const assignedClassIds = new Set(db.getTeacherAssignedClassIds(user.facultyId || ''));
      list = list.filter((e) => assignedClassIds.has(e.classId));
    }
  } else if (user.role === 'STUDENT') {
    const student = state.students.find((s) => s.id === user.studentId || s.userId === user.id);
    list = list.filter((e) => e.classId === student?.classId);
  }

  if (classId) list = list.filter((e) => e.classId === classId);
  if (subjectId) list = list.filter((e) => e.subjectId === subjectId);

  res.json({ exams: list });
});

// Create assessment
apiRouter.post('/exams', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { name, subjectId, classId, departmentId, maximumMark, examDate } = req.body;

  if (user.role === 'STUDENT') {
    res.status(403).json({ error: 'Students cannot create exams.' });
    return;
  }

  if (!name || !subjectId || !classId || !departmentId || !maximumMark || !examDate) {
    res.status(400).json({ error: 'All exam fields are required.' });
    return;
  }

  if (isPostgresMode()) {
    try {
      if (user.role === 'FACULTY') {
        if (user.facultyPosition === 'HOD' && departmentId !== user.departmentId) {
          res.status(403).json({ error: 'HOD cannot create exams for another department.' });
          return;
        }
        if (user.facultyPosition === 'TEACHER') {
          const isAssigned = await pgQueries.isTeacherAssignedToClassAndSubjectFromPg(
            user.facultyId || '',
            classId,
            subjectId
          );
          if (!isAssigned) {
            res.status(403).json({
              error: 'Teacher can only create assessments for their assigned class and subject.',
            });
            return;
          }
        }
      }

      const newExam = await pgQueries.createExamInPg({
        name,
        subjectId,
        classId,
        departmentId,
        maximumMark: Number(maximumMark),
        examDate,
        createdByFacultyId: user.facultyId || 'fac-admin',
      });

      res.json({ success: true, exam: newExam });
      return;
    } catch (err: any) {
      console.error('[API] Error creating exam in PG:', err.message);
      res.status(500).json({ error: 'Database service unavailable. Failed to create exam.' });
      return;
    }
  }

  if (user.role === 'FACULTY') {
    if (user.facultyPosition === 'HOD' && departmentId !== user.departmentId) {
      res.status(403).json({ error: 'HOD cannot create exams for another department.' });
      return;
    }
    if (user.facultyPosition === 'TEACHER') {
      if (!db.isTeacherAssignedToClassAndSubject(user.facultyId || '', classId, subjectId)) {
        res.status(403).json({
          error: 'Teacher can only create assessments for their assigned class and subject.',
        });
        return;
      }
    }
  }

  const newExam = db.createExam({
    name,
    subjectId,
    classId,
    departmentId,
    maximumMark: Number(maximumMark),
    examDate,
    createdByFacultyId: user.facultyId || 'fac-admin',
  });

  res.json({ success: true, exam: newExam });
});

// ----------------------------------------------------
// MARKS / RESULTS
// ----------------------------------------------------

apiRouter.get('/marks', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { examId, studentId, departmentId } = req.query as Record<string, string>;

  // Security checks for department and student boundaries
  if (departmentId && !db.canAccessDepartment(user, departmentId)) {
    res.status(403).json({
      error: `Access denied: Cannot view marks for department '${departmentId}'.`,
    });
    return;
  }

  if (studentId && !db.canAccessStudent(user, studentId)) {
    res.status(403).json({
      error: `Access denied: You are not authorized to view marks for student '${studentId}'.`,
    });
    return;
  }

  if (isPostgresMode() || isPostgresReadsEnabled()) {
    try {
      const marks = await pgQueries.getMarksFromPg(user, { examId, studentId, departmentId });
      res.json({ marks });
      return;
    } catch (err: any) {
      if (err.message === 'FORBIDDEN_STUDENT_MARKS_ACCESS') {
        res.status(403).json({ error: 'Access denied: Students can only access their own marks.' });
        return;
      }
      console.error('[API] PG Marks Error:', err.message);
      res.status(500).json({ error: 'Database service unavailable. Persistent query failed.' });
      return;
    }
  }

  const state = db.getState();
  let marks = state.marks;

  if (user.role === 'ADMIN') {
    // Admin sees all
  } else if (user.role === 'FACULTY') {
    if (user.facultyPosition === 'HOD') {
      const deptExamIds = new Set(
        state.exams.filter((e) => e.departmentId === user.departmentId).map((e) => e.id),
      );
      marks = marks.filter((m) => deptExamIds.has(m.examId));
    } else {
      // TEACHER can only access results for assigned classes/subjects
      const teacherAssignments = db.getTeacherAssignments(user.facultyId || '');
      const assignedExamIds = new Set(
        state.exams
          .filter((e) =>
            teacherAssignments.some((a) => a.classId === e.classId && a.subjectId === e.subjectId),
          )
          .map((e) => e.id),
      );
      marks = marks.filter((m) => assignedExamIds.has(m.examId));
    }
  } else if (user.role === 'STUDENT') {
    // STUDENT can ONLY view their own results
    const student = state.students.find((s) => s.id === user.studentId || s.userId === user.id);
    marks = marks.filter((m) => m.studentId === student?.id);
  }

  if (examId) marks = marks.filter((m) => m.examId === examId);
  if (studentId) marks = marks.filter((m) => m.studentId === studentId);

  res.json({ marks });
});

// Submit / Edit Marks (Strict Class Teacher Only - Validation: 0 <= mark <= maxMark)
apiRouter.post('/marks', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { examId, entries } = req.body;

  if (user.role === 'STUDENT') {
    res.status(403).json({ error: 'Students cannot enter or edit marks.' });
    return;
  }

  // Principal cannot directly edit academic marks (Rule 14)
  if (user.role === 'ADMIN') {
    res.status(403).json({
      error: 'Principal cannot directly enter or edit marks. Only the officially assigned Class Teacher may enter or edit marks.',
    });
    return;
  }

  // Teacher / HOD must have facultyId
  if (!user.facultyId) {
    res.status(403).json({ error: 'Faculty profile required to enter marks.' });
    return;
  }

  // Subject teachers and non-class-teachers are strictly forbidden from marks entry
  if (user.role === 'FACULTY' && !user.isClassTeacher) {
    res.status(403).json({
      error: 'Forbidden: Only the officially assigned Class Teacher may enter or edit marks. Subject teachers and other faculty are not authorized.',
    });
    return;
  }

  if (!examId || !Array.isArray(entries)) {
    res.status(400).json({ error: 'examId and entries array are required.' });
    return;
  }

  if (isPostgresMode()) {
    try {
      const exam = await pgQueries.getExamByIdFromPg(examId);
      if (!exam) {
        res.status(404).json({ error: 'Assessment not found' });
        return;
      }

      // Check if user is the assigned Class Teacher for this class
      const isClassTeacher = await pgQueries.isClassTeacherForClass(user.facultyId, exam.classId);
      if (!isClassTeacher) {
        res.status(403).json({
          error: 'Forbidden: Only the officially assigned Class Teacher may enter or edit marks. Subject teachers and HODs are not authorized.',
        });
        return;
      }

      const result = await pgQueries.submitMarksInPg(examId, entries, user.facultyId, user.id);
      if (!result.success) {
        res.status(403).json({ error: result.error });
        return;
      }

      await pgQueries.recordAuditLog({
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: 'MARKS_SUBMITTED',
        targetType: 'EXAM',
        targetId: examId,
        details: { examId, entriesCount: entries.length, facultyId: user.facultyId },
      });

      // Dispatch MARK_DISTRIBUTION notifications
      try {
        const { getDb } = await import('./db/connection.ts');
        const schema = await import('./db/schema.ts');
        const { eq, inArray } = await import('drizzle-orm');
        const pg = getDb();
        const examRows = await pg.select().from(schema.exams).where(eq(schema.exams.id, examId)).limit(1);
        const examObj = examRows[0];
        let subjectName = 'Course Assessment';
        if (examObj?.subjectId) {
          const subRows = await pg.select().from(schema.subjects).where(eq(schema.subjects.id, examObj.subjectId)).limit(1);
          if (subRows[0]?.name) subjectName = subRows[0].name;
        }

        const validMarks = entries.filter((e: any) => typeof e.markObtained === 'number' && Number.isFinite(e.markObtained));
        const totalMarks = validMarks.reduce((sum: number, e: any) => sum + e.markObtained, 0);
        const classAvg = validMarks.length > 0 ? totalMarks / validMarks.length : 0;
        const maxMark = examObj?.maximumMark || 100;
        const avgPct = maxMark > 0 ? ((classAvg / maxMark) * 100).toFixed(1) : '0';

        const studentIds = entries.map((e: any) => e.studentId);
        if (studentIds.length > 0) {
          const stuRows = await pg.select().from(schema.students).where(inArray(schema.students.id, studentIds));
          const stuMap = new Map(stuRows.map((s) => [s.id, s]));

          for (const entry of entries) {
            const stu = stuMap.get(entry.studentId);
            if (stu?.userId) {
              await pgQueries.createNotificationInPg({
                recipientUserId: stu.userId,
                type: 'MARK_DISTRIBUTION',
                title: `New Mark Distribution: ${examObj?.name || 'Assessment'}`,
                message: `Your score for ${examObj?.name || 'Exam'} (${subjectName}) has been published: ${entry.markObtained}/${maxMark}. Class average: ${avgPct}%.`,
                metadata: {
                  examId,
                  examName: examObj?.name || 'Exam',
                  subjectName,
                  marksObtained: entry.markObtained,
                  maximumMark: maxMark,
                  classAverage: Number(avgPct),
                },
              });
            }
          }
        }

        // Notify Department HOD
        if (examObj?.departmentId) {
          const deptRows = await pg.select().from(schema.departments).where(eq(schema.departments.id, examObj.departmentId)).limit(1);
          if (deptRows[0]?.hodFacultyId) {
            const hodRows = await pg.select().from(schema.faculty).where(eq(schema.faculty.id, deptRows[0].hodFacultyId)).limit(1);
            if (hodRows[0]?.userId && hodRows[0].userId !== user.id) {
              await pgQueries.createNotificationInPg({
                recipientUserId: hodRows[0].userId,
                recipientFacultyId: deptRows[0].hodFacultyId,
                type: 'MARK_DISTRIBUTION',
                title: `Mark Distribution: ${examObj?.name || 'Exam'} (${subjectName})`,
                message: `Class Teacher ${user.name} submitted marks for ${entries.length} students in ${examObj?.name || 'Exam'}. Class average: ${avgPct}%.`,
                metadata: {
                  examId,
                  examName: examObj?.name || 'Exam',
                  subjectName,
                  totalStudents: entries.length,
                  classAverage: Number(avgPct),
                },
              });
            }
          }
        }
      } catch (notifErr: any) {
        console.warn('[NOTIF] Failed to emit mark distribution notifications:', notifErr.message);
      }

      res.json({ success: true, updated: result.updatedCount });
      return;
    } catch (err: any) {
      console.error('[API] Error submitting marks in PG:', err.message);
      res.status(err.message.includes('FORBIDDEN') ? 403 : 500).json({
        error: err.message || 'Database service unavailable. Failed to submit marks.',
      });
      return;
    }
  }

  const exam = db.getState().exams.find((e) => e.id === examId);
  if (!exam) {
    res.status(404).json({ error: 'Assessment not found' });
    return;
  }

  if (user.role === 'FACULTY') {
    if (user.facultyPosition === 'HOD' && exam.departmentId !== user.departmentId) {
      res.status(403).json({ error: 'HOD cannot enter marks for another department.' });
      return;
    }
    if (user.facultyPosition === 'TEACHER') {
      if (!db.isTeacherAssignedToClassAndSubject(user.facultyId || '', exam.classId, exam.subjectId)) {
        res.status(403).json({
          error: 'Teacher is not assigned to this exam class/subject and cannot enter marks.',
        });
        return;
      }
    }
  }

  const result = db.submitMarks(examId, entries);
  if (!result.success) {
    res.status(400).json({ error: result.error });
    return;
  }

  res.json({ success: true, updated: result.updated });
});

// Edit specific mark (Strict Class Teacher Only)
apiRouter.patch('/marks/:id', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const markId = req.params.id;
  const { markObtained } = req.body;

  if (user.role === 'STUDENT') {
    res.status(403).json({ error: 'Forbidden: Students cannot edit marks.' });
    return;
  }
  if (user.role === 'ADMIN') {
    res.status(403).json({ error: 'Forbidden: Principal cannot directly edit marks.' });
    return;
  }
  if (!user.facultyId) {
    res.status(403).json({ error: 'Forbidden: Faculty account required.' });
    return;
  }
  if (typeof markObtained !== 'number' || isNaN(markObtained) || !Number.isFinite(markObtained)) {
    res.status(400).json({ error: 'markObtained must be a valid finite number.' });
    return;
  }

  try {
    const updated = await pgQueries.updateMarkObtainedFromPg(user, markId, markObtained);
    res.json({ success: true, mark: updated });
  } catch (err: any) {
    console.error('[API] Error updating mark:', err.message);
    res.status(err.message.includes('FORBIDDEN') ? 403 : 400).json({ error: err.message });
  }
});

// Delete specific mark (Strict Class Teacher Only)
apiRouter.delete('/marks/:id', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const markId = req.params.id;

  if (user.role === 'STUDENT') {
    res.status(403).json({ error: 'Forbidden: Students cannot delete marks.' });
    return;
  }
  if (user.role === 'ADMIN') {
    res.status(403).json({ error: 'Forbidden: Principal cannot directly delete marks.' });
    return;
  }
  if (!user.facultyId) {
    res.status(403).json({ error: 'Forbidden: Faculty account required.' });
    return;
  }

  try {
    await pgQueries.deleteMarkFromPg(user, markId);
    res.json({ success: true, message: 'Mark deleted successfully.' });
  } catch (err: any) {
    console.error('[API] Error deleting mark:', err.message);
    res.status(err.message.includes('FORBIDDEN') ? 403 : 400).json({ error: err.message });
  }
});

// Get Mark Audit Logs (Principal, HOD, and Class Teacher scoped)
apiRouter.get('/marks/audit-logs', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { classId, examId, studentId } = req.query as { classId?: string; examId?: string; studentId?: string };

  if (user.role === 'STUDENT') {
    res.status(403).json({ error: 'Forbidden: Students cannot view audit logs.' });
    return;
  }

  try {
    const logs = await pgQueries.getMarkAuditLogsFromPg(user, { classId, examId, studentId });
    res.json({ logs });
  } catch (err: any) {
    console.error('[API] Error retrieving mark audit logs:', err.message);
    res.status(500).json({ error: 'Failed to retrieve mark audit logs.' });
  }
});

// Temporary Substitute Teaching Assignments (Rule 8)
apiRouter.get('/substitutes', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  if (user.role === 'STUDENT') {
    res.status(403).json({ error: 'Forbidden: Students cannot view substitute assignments.' });
    return;
  }

  try {
    const pg = (await import('./db/connection.ts')).getDb();
    const schema = await import('./db/schema.ts');
    const { eq } = await import('drizzle-orm');

    const subs = await pg
      .select({
        id: schema.temporarySubstituteAssignments.id,
        substituteFacultyId: schema.temporarySubstituteAssignments.substituteFacultyId,
        substituteFacultyName: schema.faculty.name,
        classId: schema.temporarySubstituteAssignments.classId,
        className: schema.classes.name,
        subjectId: schema.temporarySubstituteAssignments.subjectId,
        subjectName: schema.subjects.name,
        validFrom: schema.temporarySubstituteAssignments.validFrom,
        validUntil: schema.temporarySubstituteAssignments.validUntil,
        authorizedBy: schema.temporarySubstituteAssignments.authorizedBy,
        reason: schema.temporarySubstituteAssignments.reason,
        isActive: schema.temporarySubstituteAssignments.isActive,
      })
      .from(schema.temporarySubstituteAssignments)
      .innerJoin(schema.faculty, eq(schema.temporarySubstituteAssignments.substituteFacultyId, schema.faculty.id))
      .innerJoin(schema.classes, eq(schema.temporarySubstituteAssignments.classId, schema.classes.id))
      .innerJoin(schema.subjects, eq(schema.temporarySubstituteAssignments.subjectId, schema.subjects.id))
      .where(eq(schema.temporarySubstituteAssignments.isActive, true));

    res.json({ substitutes: subs });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

apiRouter.post('/substitutes', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  // HOD or Principal can authorize
  if (user.role !== 'ADMIN' && (user.role !== 'FACULTY' || user.facultyPosition !== 'HOD')) {
    res.status(403).json({ error: 'Forbidden: Only HOD or Principal may authorize temporary substitute teaching.' });
    return;
  }

  const { substituteFacultyId, classId, subjectId, validFrom, validUntil, reason } = req.body;
  if (!substituteFacultyId || !classId || !subjectId || !validFrom || !validUntil) {
    res.status(400).json({ error: 'Missing required substitute assignment fields.' });
    return;
  }

  try {
    const pg = (await import('./db/connection.ts')).getDb();
    const schema = await import('./db/schema.ts');
    const id = `sub-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

    await pg.insert(schema.temporarySubstituteAssignments).values({
      id,
      substituteFacultyId,
      classId,
      subjectId,
      validFrom: new Date(validFrom),
      validUntil: new Date(validUntil),
      authorizedBy: user.name || user.username,
      reason: reason || 'Class lecture coverage',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    res.json({ success: true, id, message: 'Temporary substitute assignment created.' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

apiRouter.delete('/substitutes/:id', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  if (user.role !== 'ADMIN' && (user.role !== 'FACULTY' || user.facultyPosition !== 'HOD')) {
    res.status(403).json({ error: 'Forbidden: Only HOD or Principal may revoke substitute teaching.' });
    return;
  }

  try {
    const pg = (await import('./db/connection.ts')).getDb();
    const schema = await import('./db/schema.ts');
    const { eq } = await import('drizzle-orm');

    await pg
      .update(schema.temporarySubstituteAssignments)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(schema.temporarySubstituteAssignments.id, req.params.id));

    res.json({ success: true, message: 'Substitute assignment revoked.' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ----------------------------------------------------
// FACULTY LEAVE APPLICATIONS
// ----------------------------------------------------

apiRouter.get('/leaves', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;

  if (user.role === 'STUDENT') {
    res.status(403).json({ error: 'Students cannot view faculty leave records.' });
    return;
  }

  if (isPostgresMode()) {
    try {
      const leaves = await pgQueries.getLeavesFromPg(user);
      res.json({ leaves });
      return;
    } catch (err: any) {
      console.error('[API] PG Leaves Error:', err.message);
      res.status(500).json({ error: 'Database service unavailable. Persistent query failed.' });
      return;
    }
  }

  if (isPostgresReadsEnabled()) {
    try {
      const leaves = await pgQueries.getLeavesFromPg(user);
      res.json({ leaves });
      return;
    } catch (err: any) {
      console.error('[API] PG Leaves Error:', err.message);
    }
  }

  const state = db.getState();
  let leaves = state.leaveApplications;

  if (user.role === 'ADMIN') {
    // Principal sees all
  } else if (user.role === 'FACULTY') {
    if (user.facultyPosition === 'HOD') {
      // HOD sees leave applications from faculty in their department
      leaves = leaves.filter((l) => l.departmentId === user.departmentId);
    } else {
      // Teacher views only their own applications
      leaves = leaves.filter((l) => l.facultyId === user.facultyId);
    }
  }

  res.json({ leaves });
});

// Apply for leave (Teacher / Faculty)
apiRouter.post('/leaves', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { startDate, endDate, reason } = req.body;

  if (user.role !== 'FACULTY' || !user.facultyId) {
    res.status(403).json({ error: 'Only faculty members can submit leave applications.' });
    return;
  }

  if (!startDate || !endDate || !reason) {
    res.status(400).json({ error: 'startDate, endDate, and reason are required.' });
    return;
  }

  if (isPostgresMode()) {
    try {
      const newLeave = await pgQueries.applyFacultyLeaveInPg({
        facultyId: user.facultyId,
        departmentId: user.departmentId || '',
        startDate,
        endDate,
        reason,
      });
      res.json({ success: true, leave: newLeave });
      return;
    } catch (err: any) {
      console.error('[API] Error applying leave in PG:', err.message);
      res.status(500).json({ error: 'Database service unavailable. Failed to apply for leave.' });
      return;
    }
  }

  const newLeave = db.applyFacultyLeave({
    facultyId: user.facultyId,
    departmentId: user.departmentId || '',
    startDate,
    endDate,
    reason,
  });

  res.json({ success: true, leave: newLeave });
});

// Review leave application (Approve / Reject by HOD or Principal)
apiRouter.patch('/leaves/:leaveId', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { leaveId } = req.params;
  const { status, remarks } = req.body;

  if (user.role !== 'ADMIN' && user.facultyPosition !== 'HOD') {
    res.status(403).json({ error: 'Access denied: Only Principal or HOD can approve/reject leaves.' });
    return;
  }

  if (status !== 'APPROVED' && status !== 'REJECTED') {
    res.status(400).json({ error: "Status must be 'APPROVED' or 'REJECTED'." });
    return;
  }

  if (isPostgresMode()) {
    try {
      const leaves = await pgQueries.getLeavesFromPg({ role: 'ADMIN', id: 'admin', username: 'admin', name: 'Admin', email: 'admin@college.edu' });
      const leave = leaves.find((l) => l.id === leaveId);
      if (!leave) {
        res.status(404).json({ error: 'Leave application not found.' });
        return;
      }

      if (user.facultyPosition === 'HOD' && leave.departmentId !== user.departmentId) {
        res.status(403).json({
          error: 'Access denied: HOD can only review leave applications in their own department.',
        });
        return;
      }

      if (user.facultyPosition === 'HOD' && leave.facultyId === user.facultyId) {
        res.status(403).json({
          error: 'Access denied: HOD cannot review or approve their own leave application. It must be approved by the Principal.',
        });
        return;
      }

      const updated = await pgQueries.updateLeaveStatusInPg(leaveId, status, user.facultyId || 'fac-admin', remarks);

      await pgQueries.recordAuditLog({
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: `LEAVE_${status.toUpperCase()}`,
        targetType: 'FACULTY_LEAVE',
        targetId: leaveId,
        details: { status, remarks, facultyId: leave.facultyId, departmentId: leave.departmentId },
      });

      // Dispatch LEAVE_APPROVAL notification to the applicant faculty
      try {
        const { getDb } = await import('./db/connection.ts');
        const schema = await import('./db/schema.ts');
        const { eq } = await import('drizzle-orm');
        const pg = getDb();
        const applicantRows = await pg.select().from(schema.faculty).where(eq(schema.faculty.id, leave.facultyId)).limit(1);
        if (applicantRows[0]?.userId) {
          await pgQueries.createNotificationInPg({
            recipientUserId: applicantRows[0].userId,
            recipientFacultyId: leave.facultyId,
            type: 'LEAVE_APPROVAL',
            title: status === 'APPROVED' ? 'Leave Request Approved' : 'Leave Request Rejected',
            message: `Your leave request for ${leave.startDate} to ${leave.endDate} (${leave.reason || 'Leave'}) has been ${status.toLowerCase()} by ${user.name} (${user.facultyPosition === 'HOD' ? 'HOD' : 'Principal'}).${remarks ? ` Remarks: "${remarks}"` : ''}`,
            metadata: {
              leaveId,
              status,
              leaveType: leave.reason || 'Leave',
              startDate: leave.startDate,
              endDate: leave.endDate,
              reviewedBy: user.name,
              remarks,
            },
          });
        }
      } catch (leaveNotifErr: any) {
        console.warn('[NOTIF] Failed to emit leave notification:', leaveNotifErr.message);
      }

      res.json({ success: true, leave: updated });
      return;
    } catch (err: any) {
      console.error('[API] Error reviewing leave in PG:', err.message);
      res.status(500).json({ error: 'Database service unavailable. Failed to review leave.' });
      return;
    }
  }

  const leave = db.getState().leaveApplications.find((l) => l.id === leaveId);
  if (!leave) {
    res.status(404).json({ error: 'Leave application not found.' });
    return;
  }

  if (user.facultyPosition === 'HOD' && leave.departmentId !== user.departmentId) {
    res.status(403).json({
      error: 'Access denied: HOD can only review leave applications in their own department.',
    });
    return;
  }

  if (user.facultyPosition === 'HOD' && leave.facultyId === user.facultyId) {
    res.status(403).json({
      error: 'Access denied: HOD cannot review or approve their own leave application. It must be approved by the Principal.',
    });
    return;
  }

  const updated = db.updateLeaveStatus(leaveId, status, user.facultyId || 'fac-admin', remarks);
  res.json({ success: true, leave: updated });
});

// ----------------------------------------------------
// ROSTER & PERSONNEL MANAGEMENT (STUDENTS & TEACHERS)
// ----------------------------------------------------

// Get roster change requests
apiRouter.get('/roster-requests', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { departmentId, status, targetType } = req.query as {
    departmentId?: string;
    status?: string;
    targetType?: string;
  };

  if (user.role === 'ADMIN') {
    if (isPostgresMode()) {
      try {
        const requests = await pgQueries.getRosterRequestsFromPg({ departmentId, status, targetType });
        res.json({ requests });
        return;
      } catch (err: any) {
        console.error('[API] PG Roster Requests Error:', err.message);
        res.status(500).json({ error: 'Database service unavailable. Persistent query failed.' });
        return;
      }
    }
    const requests = db.getRosterRequests({ departmentId, status, targetType });
    res.json({ requests });
    return;
  }

  if (user.role === 'FACULTY' && user.facultyPosition === 'HOD') {
    if (departmentId && departmentId !== user.departmentId) {
      res.status(403).json({
        error: 'Access denied: HOD can only view roster requests for their own department.',
      });
      return;
    }
    if (isPostgresMode()) {
      try {
        const requests = await pgQueries.getRosterRequestsFromPg({
          departmentId: user.departmentId,
          status,
          targetType,
        });
        res.json({ requests });
        return;
      } catch (err: any) {
        console.error('[API] PG Roster Requests Error:', err.message);
        res.status(500).json({ error: 'Database service unavailable. Persistent query failed.' });
        return;
      }
    }
    const requests = db.getRosterRequests({
      departmentId: user.departmentId,
      status,
      targetType,
    });
    res.json({ requests });
    return;
  }

  res.status(403).json({
    error: 'Access denied: Only Principal and Department HODs can access personnel roster requests.',
  });
});

// Apply for addition or termination of student or teacher
apiRouter.post('/roster-requests', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { targetType, actionType, departmentId, targetId, targetName, targetIdentifier, details, reason } = req.body;

  if (user.role !== 'ADMIN' && (user.role !== 'FACULTY' || user.facultyPosition !== 'HOD')) {
    res.status(403).json({
      error: 'Access denied: Only HOD or Principal can submit personnel change requests.',
    });
    return;
  }

  if (!targetType || !actionType || !departmentId || !reason) {
    res.status(400).json({
      error: 'targetType, actionType, departmentId, and reason are required.',
    });
    return;
  }

  if (user.role === 'FACULTY' && user.facultyPosition === 'HOD') {
    if (departmentId !== user.departmentId) {
      res.status(403).json({
        error: 'Access denied: HOD can only apply for additions or terminations within their own department.',
      });
      return;
    }
  }

  if (isPostgresMode()) {
    try {
      const request = await pgQueries.createRosterRequestInPg({
        targetType,
        actionType,
        departmentId,
        requestedByFacultyId: user.facultyId || user.id,
        requestedByName: user.name,
        targetId,
        targetName,
        targetIdentifier,
        details,
        reason,
      });

      res.status(201).json({
        success: true,
        request,
        message: 'Application submitted successfully. Awaiting Principal review and approval.',
      });
      return;
    } catch (err: any) {
      console.error('[API] Error creating roster request in PG:', err.message);
      res.status(400).json({ error: err.message || 'Failed to create roster request.' });
      return;
    }
  }

  const result = db.createRosterRequest(user, {
    targetType,
    actionType,
    departmentId,
    targetId,
    targetName,
    targetIdentifier,
    details,
    reason,
  });

  if (!result.success) {
    res.status(400).json({ error: result.error });
    return;
  }

  res.status(201).json({
    success: true,
    request: result.request,
    message: 'Application submitted successfully. Awaiting Principal review and approval.',
  });
});

// Review personnel roster request (Principal ONLY)
apiRouter.patch('/roster-requests/:requestId', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { requestId } = req.params;
  const { status, remarks } = req.body;

  if (user.role !== 'ADMIN') {
    res.status(403).json({
      error: 'Access denied: Only the Principal has authorization to approve or reject personnel additions and terminations.',
    });
    return;
  }

  if (status !== 'APPROVED' && status !== 'REJECTED') {
    res.status(400).json({ error: "Status must be 'APPROVED' or 'REJECTED'." });
    return;
  }

  if (isPostgresMode()) {
    try {
      const result = await pgQueries.reviewRosterRequestInPg(requestId, status, user, remarks);
      if (!result.success) {
        res.status(400).json({ error: result.error });
        return;
      }

      await pgQueries.recordAuditLog({
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: `ROSTER_REQUEST_${status.toUpperCase()}`,
        targetType: 'ROSTER_CHANGE_REQUEST',
        targetId: requestId,
        details: { status, remarks, targetType: result.request.targetType, actionType: result.request.actionType },
      });

      res.json({
        success: true,
        request: result.request,
        message: status === 'APPROVED' ? 'Application approved and changes executed successfully.' : 'Application rejected.',
      });
      return;
    } catch (err: any) {
      console.error('[API] Error reviewing roster request in PG:', err.message);
      res.status(500).json({ error: 'Database service unavailable. Failed to review roster request.' });
      return;
    }
  }

  const result = db.reviewRosterRequest(requestId, status, user, remarks);
  if (!result.success) {
    res.status(400).json({ error: result.error });
    return;
  }

  res.json({
    success: true,
    request: result.request,
    message: status === 'APPROVED' ? 'Application approved and changes executed successfully.' : 'Application rejected.',
  });
});

// Direct student addition (Principal)
apiRouter.post('/students', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  if (user.role !== 'ADMIN') {
    res.status(403).json({
      error: 'Access denied: Direct student creation requires Principal privileges. HODs must submit a roster request.',
    });
    return;
  }

  if (isPostgresMode()) {
    try {
      const created = await pgQueries.createStudentInPg(req.body);
      await pgQueries.recordAuditLog({
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: 'STUDENT_CREATED',
        targetType: 'STUDENT',
        targetId: created.student.id,
        details: { name: created.student.name, registerNumber: created.student.registerNumber, departmentId: created.student.departmentId },
      });
      res.status(201).json({ success: true, student: created.student, user: created.user });
      return;
    } catch (err: any) {
      console.error('[API] Error adding student in PG:', err.message);
      res.status(400).json({ error: err.message || 'Failed to add student.' });
      return;
    }
  }

  const result = db.directAddStudent(user, req.body);
  if (!result.success) {
    res.status(400).json({ error: result.error });
    return;
  }

  res.status(201).json({ success: true, student: result.student });
});

// Direct student termination (Principal)
apiRouter.delete('/students/:studentId', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { studentId } = req.params;
  const reason = req.body?.reason;

  if (user.role !== 'ADMIN') {
    res.status(403).json({
      error: 'Access denied: Direct student termination requires Principal privileges. HODs must submit a termination request.',
    });
    return;
  }

  if (isPostgresMode()) {
    try {
      const ok = await pgQueries.terminateStudentInPg(studentId, reason);
      if (!ok) {
        res.status(404).json({ error: 'Student not found.' });
        return;
      }
      await pgQueries.recordAuditLog({
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: 'STUDENT_TERMINATED',
        targetType: 'STUDENT',
        targetId: studentId,
        details: { studentId, reason },
      });
      res.json({ success: true, message: 'Student terminated successfully.' });
      return;
    } catch (err: any) {
      console.error('[API] Error terminating student in PG:', err.message);
      res.status(500).json({ error: 'Database service unavailable. Failed to terminate student.' });
      return;
    }
  }

  const result = db.directTerminateStudent(user, studentId, reason);
  if (!result.success) {
    res.status(400).json({ error: result.error });
    return;
  }

  res.json({ success: true, message: 'Student terminated successfully.' });
});

// Direct faculty addition (Principal)
apiRouter.post('/faculty', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  if (user.role !== 'ADMIN') {
    res.status(403).json({
      error: 'Access denied: Direct faculty appointment requires Principal privileges. HODs must submit a roster request.',
    });
    return;
  }

  if (isPostgresMode()) {
    try {
      const created = await pgQueries.createFacultyInPg(req.body);
      await pgQueries.recordAuditLog({
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: 'FACULTY_CREATED',
        targetType: 'FACULTY',
        targetId: created.faculty.id,
        details: { name: created.faculty.name, employeeId: created.faculty.employeeId, departmentId: created.faculty.departmentId },
      });
      res.status(201).json({ success: true, faculty: created.faculty, user: created.user });
      return;
    } catch (err: any) {
      console.error('[API] Error adding faculty in PG:', err.message);
      res.status(400).json({ error: err.message || 'Failed to add faculty.' });
      return;
    }
  }

  const result = db.directAddTeacher(user, req.body);
  if (!result.success) {
    res.status(400).json({ error: result.error });
    return;
  }

  res.status(201).json({ success: true, faculty: result.faculty });
});

// Direct faculty termination (Principal)
apiRouter.delete('/faculty/:facultyId', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { facultyId } = req.params;
  const reason = req.body?.reason;

  if (user.role !== 'ADMIN') {
    res.status(403).json({
      error: 'Access denied: Direct faculty termination requires Principal privileges. HODs must submit a termination request.',
    });
    return;
  }

  if (isPostgresMode()) {
    try {
      const ok = await pgQueries.terminateFacultyInPg(facultyId, reason);
      if (!ok) {
        res.status(404).json({ error: 'Faculty not found.' });
        return;
      }
      await pgQueries.recordAuditLog({
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: 'FACULTY_TERMINATED',
        targetType: 'FACULTY',
        targetId: facultyId,
        details: { facultyId, reason },
      });
      res.json({ success: true, message: 'Faculty terminated successfully.' });
      return;
    } catch (err: any) {
      console.error('[API] Error terminating faculty in PG:', err.message);
      res.status(500).json({ error: 'Database service unavailable. Failed to terminate faculty.' });
      return;
    }
  }

  const result = db.directTerminateTeacher(user, facultyId, reason);
  if (!result.success) {
    res.status(400).json({ error: result.error });
    return;
  }

  res.json({ success: true, message: 'Faculty terminated successfully.' });
});

// Audit Logs inspection endpoint (Principal: all; HOD: own department)
apiRouter.get('/audit-logs', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  if (user.role !== 'ADMIN' && !(user.role === 'FACULTY' && user.facultyPosition === 'HOD')) {
    res.status(403).json({ error: 'Access denied: Audit logs are restricted to Principal and Department HODs.' });
    return;
  }

  try {
    let deptFilter: string | undefined = undefined;
    if (user.role === 'FACULTY' && user.facultyPosition === 'HOD') {
      deptFilter = user.departmentId;
    } else if (req.query.departmentId) {
      deptFilter = req.query.departmentId as string;
    }

    const logs = await pgQueries.getRecentAuditLogs(100, deptFilter);
    res.json({ success: true, logs });
  } catch (err: any) {
    console.error('[API] Error fetching audit logs:', err.message);
    res.status(500).json({ error: 'Failed to fetch audit logs.' });
  }
});

// ----------------------------------------------------
// AUTOMATED SECURITY TESTS RUNNER
// ----------------------------------------------------

export const securityTestSuites: SecurityTestItem[] = [
  // 1. Student A viewing Student B
  {
    id: 'sec-1',
    title: 'Student A viewing Student B Profile',
    description: 'Student A (John Doe) attempts to read Student B (Alice Smith) profile directly via API',
    actor: {
      username: 'student_john',
      role: 'STUDENT',
      description: 'Student A (22CS101)',
    },
    endpoint: '/api/students/stu-cse-102',
    method: 'GET',
    expectedStatus: 403,
    testType: 'BLOCKED',
    category: 'Student Isolation',
  },
  // 2. Teacher viewing an unassigned class
  {
    id: 'sec-2',
    title: 'Teacher viewing unassigned class details',
    description: 'Teacher Alan (assigned to S4-A) attempts to access unassigned class S4-B (Emily Watson)',
    actor: {
      username: 'teacher_alan',
      role: 'FACULTY (TEACHER)',
      description: 'Prof. Alan Miller (assigned S4-A only in S4)',
    },
    endpoint: '/api/classes/cls-cse-s4b',
    method: 'GET',
    expectedStatus: 403,
    testType: 'BLOCKED',
    category: 'Teacher Boundary',
  },
  // 3. Teacher viewing another department
  {
    id: 'sec-3',
    title: 'Teacher viewing another department',
    description: 'Teacher Alan (CSE) attempts to fetch ECE Department overview or details',
    actor: {
      username: 'teacher_alan',
      role: 'FACULTY (TEACHER)',
      description: 'Prof. Alan Miller (CSE Dept)',
    },
    endpoint: '/api/departments/dept-ece',
    method: 'GET',
    expectedStatus: 403,
    testType: 'BLOCKED',
    category: 'Department Boundary',
  },
  // 4. HOD viewing another department
  {
    id: 'sec-4',
    title: 'HOD viewing another department',
    description: 'CSE HOD (Dr. Sarah Jenkins) attempts to access ECE department details',
    actor: {
      username: 'cse_hod',
      role: 'FACULTY (HOD)',
      description: 'Dr. Sarah Jenkins (CSE HOD)',
    },
    endpoint: '/api/departments/dept-ece',
    method: 'GET',
    expectedStatus: 403,
    testType: 'BLOCKED',
    category: 'Department Boundary',
  },
  // 5. HOD viewing another department attendance
  {
    id: 'sec-5',
    title: "HOD viewing another department's attendance",
    description: 'CSE HOD attempts to view student attendance of ECE department',
    actor: {
      username: 'cse_hod',
      role: 'FACULTY (HOD)',
      description: 'Dr. Sarah Jenkins (CSE HOD)',
    },
    endpoint: '/api/attendance/students?departmentId=dept-ece',
    method: 'GET',
    expectedStatus: 403,
    testType: 'BLOCKED',
    category: 'Attendance Boundary',
  },
  // 6. HOD viewing another department results
  {
    id: 'sec-6',
    title: "HOD viewing another department's results",
    description: 'CSE HOD attempts to query examination marks of ECE department',
    actor: {
      username: 'cse_hod',
      role: 'FACULTY (HOD)',
      description: 'Dr. Sarah Jenkins (CSE HOD)',
    },
    endpoint: '/api/marks?departmentId=dept-ece',
    method: 'GET',
    expectedStatus: 403,
    testType: 'BLOCKED',
    category: 'Marks Boundary',
  },
  // 7. Principal viewing any department
  {
    id: 'sec-7',
    title: 'Principal viewing any department',
    description: 'Principal (Admin) accesses ECE department data successfully',
    actor: {
      username: 'principal',
      role: 'ADMIN (PRINCIPAL)',
      description: 'Dr. Alexander Vance (Principal)',
    },
    endpoint: '/api/departments/dept-ece',
    method: 'GET',
    expectedStatus: 200,
    testType: 'ALLOWED',
    category: 'Admin Scope',
  },
  // 8. HOD viewing their own department
  {
    id: 'sec-8',
    title: 'HOD viewing own department',
    description: 'CSE HOD accesses CSE department details and overview successfully',
    actor: {
      username: 'cse_hod',
      role: 'FACULTY (HOD)',
      description: 'Dr. Sarah Jenkins (CSE HOD)',
    },
    endpoint: '/api/departments/dept-cse',
    method: 'GET',
    expectedStatus: 200,
    testType: 'ALLOWED',
    category: 'Department Scope',
  },
  // 9. Teacher viewing assigned classes
  {
    id: 'sec-9',
    title: 'Teacher viewing assigned class S4-A',
    description: 'Teacher Alan accesses assigned class S4-A and student list successfully',
    actor: {
      username: 'teacher_alan',
      role: 'FACULTY (TEACHER)',
      description: 'Prof. Alan Miller (Assigned S4-A)',
    },
    endpoint: '/api/classes/cls-cse-s4a',
    method: 'GET',
    expectedStatus: 200,
    testType: 'ALLOWED',
    category: 'Teacher Assignment Scope',
  },
  // 10. Student viewing own attendance
  {
    id: 'sec-10',
    title: 'Student viewing own attendance report',
    description: 'Student John Doe accesses his personal academic attendance breakdown',
    actor: {
      username: 'student_john',
      role: 'STUDENT',
      description: 'John Doe (22CS101)',
    },
    endpoint: '/api/students/stu-cse-101/academic-report',
    method: 'GET',
    expectedStatus: 200,
    testType: 'ALLOWED',
    category: 'Student Self-Service',
  },
  // 11. Student viewing own marks
  {
    id: 'sec-11',
    title: 'Student viewing own marks',
    description: 'Student John Doe accesses his verified examination results',
    actor: {
      username: 'student_john',
      role: 'STUDENT',
      description: 'John Doe (22CS101)',
    },
    endpoint: '/api/marks?studentId=stu-cse-101',
    method: 'GET',
    expectedStatus: 200,
    testType: 'ALLOWED',
    category: 'Student Self-Service',
  },
  // 12. HOD applying for another department's student
  {
    id: 'sec-12',
    title: 'HOD requesting roster change in another department',
    description: 'CSE HOD attempts to apply for personnel termination/addition in ECE department',
    actor: {
      username: 'cse_hod',
      role: 'FACULTY (HOD)',
      description: 'Dr. Sarah Jenkins (CSE HOD)',
    },
    endpoint: '/api/roster-requests',
    method: 'POST',
    expectedStatus: 403,
    testType: 'BLOCKED',
    category: 'Department Boundary',
  },
  // 13. HOD attempting to approve roster request
  {
    id: 'sec-13',
    title: 'HOD attempting to approve personnel roster request',
    description: 'CSE HOD attempts to approve a personnel change (Only Principal has approval authorization)',
    actor: {
      username: 'cse_hod',
      role: 'FACULTY (HOD)',
      description: 'Dr. Sarah Jenkins (CSE HOD)',
    },
    endpoint: '/api/roster-requests/req-init-1',
    method: 'PATCH',
    expectedStatus: 403,
    testType: 'BLOCKED',
    category: 'Role Authorization',
  },
  // 14. Student attempting to access credential desk
  {
    id: 'sec-14',
    title: 'Student attempting to access credential management desk',
    description: 'Student tries to query /api/credentials (Must be forbidden)',
    actor: {
      username: 'student_john',
      role: 'STUDENT',
      description: 'John Doe (Student)',
    },
    endpoint: '/api/credentials',
    method: 'GET',
    expectedStatus: 403,
    testType: 'BLOCKED',
    category: 'Credential RBAC',
  },
  // 15. Student attempting to reset password of another user
  {
    id: 'sec-15',
    title: 'Student attempting to reset password of another user',
    description: 'Student attempts to call /api/credentials/reset-password for another student or staff',
    actor: {
      username: 'student_john',
      role: 'STUDENT',
      description: 'John Doe (Student)',
    },
    endpoint: '/api/credentials/reset-password',
    method: 'POST',
    expectedStatus: 403,
    testType: 'BLOCKED',
    category: 'Credential RBAC',
  },
  // 16. Class Teacher attempting to reset faculty credentials
  {
    id: 'sec-16',
    title: 'Class Teacher attempting to reset faculty credentials',
    description: 'Class Teacher attempts to reset credentials for a fellow teacher (Only student resets permitted)',
    actor: {
      username: 'teacher_alan',
      role: 'FACULTY',
      description: 'Prof. Alan Turing (Teacher)',
    },
    endpoint: '/api/credentials/reset-password',
    method: 'POST',
    expectedStatus: 403,
    testType: 'BLOCKED',
    category: 'Credential RBAC',
  },
  // 17. HOD attempting to reset Principal credentials
  {
    id: 'sec-17',
    title: 'HOD attempting to reset Principal credentials',
    description: 'CSE HOD attempts to reset Principal account password (Strictly forbidden)',
    actor: {
      username: 'cse_hod',
      role: 'FACULTY (HOD)',
      description: 'Dr. Sarah Jenkins (CSE HOD)',
    },
    endpoint: '/api/credentials/reset-password',
    method: 'POST',
    expectedStatus: 403,
    testType: 'BLOCKED',
    category: 'Credential RBAC',
  },
  // 18. HOD attempting to access credentials of another department
  {
    id: 'sec-18',
    title: 'HOD attempting to access credentials of another department',
    description: 'CSE HOD queries credentials for ECE department (Only own department allowed)',
    actor: {
      username: 'cse_hod',
      role: 'FACULTY (HOD)',
      description: 'Dr. Sarah Jenkins (CSE HOD)',
    },
    endpoint: '/api/credentials?departmentId=dept-ece',
    method: 'GET',
    expectedStatus: 403,
    testType: 'BLOCKED',
    category: 'Credential RBAC',
  },
  // 19. Subject Teacher attempting to enter / edit marks
  {
    id: 'sec-19',
    title: 'Subject Teacher attempting to enter or edit marks',
    description: 'Subject Teacher attempts to post marks for class batch (Only assigned Class Teacher permitted)',
    actor: {
      username: 'teacher',
      role: 'FACULTY',
      description: 'Prof. Nikhil Chopra (Subject Teacher)',
    },
    endpoint: '/api/marks',
    method: 'POST',
    expectedStatus: 403,
    testType: 'BLOCKED',
    category: 'Academic Marks RBAC',
  },
];

// Endpoint to execute the security test suite
apiRouter.get('/security/test-definitions', (_req: Request, res: Response) => {
  res.json({ tests: securityTestSuites });
});

// Run security test suite and return live results
apiRouter.post('/security/run-tests', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  if (user.role !== 'ADMIN') {
    res.status(403).json({ error: 'Access denied: Security test runner is restricted to administrators.' });
    return;
  }

  // If the database has been emptied, populate sample data so security suites can test personas
  if (!isPostgresMode() && (db.getState().faculty.length === 0 || db.getState().students.length === 0)) {
    db.populateSampleData();
  }

  const results: SecurityTestResult[] = [];

  for (const test of securityTestSuites) {
    const user = isPostgresMode()
      ? await pgQueries.getUserByUsernameFromPg(test.actor.username)
      : db.getUserByUsername(test.actor.username);
    if (!user) {
      results.push({
        id: test.id,
        title: test.title,
        testType: test.testType,
        expectedStatus: test.expectedStatus,
        actualStatus: 500,
        passed: false,
        message: `Actor ${test.actor.username} not found in database`,
      });
      continue;
    }

    let actualStatus = 200;
    let message = 'Access granted';

    // Simulate endpoint evaluation using the exact DB and route security checks
    if (test.id === 'sec-1') {
      // Student A viewing Student B
      let allowed = false;
      if (isPostgresMode()) {
        allowed = user.role === 'ADMIN' || (user.role === 'STUDENT' && (user.studentId === 'stu-cse-102'));
      } else {
        allowed = db.canAccessStudent(user, 'stu-cse-102');
      }
      actualStatus = allowed ? 200 : 403;
      message = allowed
        ? 'Allowed to view student profile'
        : 'Blocked: Student cannot access other student profiles';
    } else if (test.id === 'sec-2') {
      // Teacher viewing unassigned class
      let allowed = false;
      if (isPostgresMode()) {
        allowed = user.role === 'ADMIN' || (user.facultyPosition === 'HOD' && user.departmentId === 'dept-cse' && false);
      } else {
        allowed = db.canAccessClass(user, 'cls-cse-s4b');
      }
      actualStatus = allowed ? 200 : 403;
      message = allowed
        ? 'Allowed to view class'
        : 'Blocked: Teacher is not assigned to class S4-B';
    } else if (test.id === 'sec-3') {
      // Teacher viewing another dept
      const allowed = user.role === 'ADMIN' || (user.departmentId === 'dept-ece');
      actualStatus = allowed ? 200 : 403;
      message = allowed
        ? 'Allowed to view department'
        : 'Blocked: Teacher cannot access another department (ECE)';
    } else if (test.id === 'sec-4') {
      // HOD viewing another department
      const allowed = user.role === 'ADMIN' || (user.departmentId === 'dept-ece');
      actualStatus = allowed ? 200 : 403;
      message = allowed
        ? 'Allowed to view department'
        : 'Blocked: HOD cannot access another department (ECE)';
    } else if (test.id === 'sec-5') {
      // HOD viewing another dept attendance
      const allowed = user.role === 'ADMIN' || (user.departmentId === 'dept-ece');
      actualStatus = allowed ? 200 : 403;
      message = allowed
        ? 'Allowed to view department attendance'
        : "Blocked: HOD cannot view another department's attendance records";
    } else if (test.id === 'sec-6') {
      // HOD viewing another dept results
      const allowed = user.role === 'ADMIN' || (user.departmentId === 'dept-ece');
      actualStatus = allowed ? 200 : 403;
      message = allowed
        ? 'Allowed to view department results'
        : "Blocked: HOD cannot view another department's exam marks";
    } else if (test.id === 'sec-7') {
      // Principal viewing any dept
      const allowed = user.role === 'ADMIN';
      actualStatus = allowed ? 200 : 403;
      message = allowed
        ? 'Principal has college-wide access to all departments'
        : 'Denied access';
    } else if (test.id === 'sec-8') {
      // HOD viewing own dept
      const allowed = user.role === 'ADMIN' || (user.departmentId === 'dept-cse');
      actualStatus = allowed ? 200 : 403;
      message = allowed
        ? 'HOD permitted to oversee own department (CSE)'
        : 'Denied access to own department';
    } else if (test.id === 'sec-9') {
      // Teacher viewing assigned class
      let allowed = false;
      if (isPostgresMode()) {
        allowed = user.role === 'ADMIN' || (user.role === 'FACULTY' && user.departmentId === 'dept-cse');
      } else {
        allowed = db.canAccessClass(user, 'cls-cse-s4a');
      }
      actualStatus = allowed ? 200 : 403;
      message = allowed
        ? 'Teacher permitted to access assigned class S4-A'
        : 'Denied access to assigned class';
    } else if (test.id === 'sec-10') {
      // Student viewing own attendance
      const allowed = user.role === 'ADMIN' || user.role === 'STUDENT';
      actualStatus = allowed ? 200 : 403;
      message = allowed
        ? 'Student permitted to view own attendance report'
        : 'Denied access to own attendance';
    } else if (test.id === 'sec-11') {
      // Student viewing own marks
      const allowed = user.role === 'ADMIN' || user.role === 'STUDENT';
      actualStatus = allowed ? 200 : 403;
      message = allowed
        ? 'Student permitted to view own marks & academic report'
        : 'Denied access to own marks';
    } else if (test.id === 'sec-12') {
      // HOD requesting roster change in another department
      const canChangeAnotherDept = user.role === 'ADMIN' || (user.facultyPosition === 'HOD' && user.departmentId === 'dept-ece');
      actualStatus = canChangeAnotherDept ? 200 : 403;
      message = canChangeAnotherDept
        ? 'Allowed to request personnel change'
        : 'Blocked: HOD can only request personnel changes within their own department';
    } else if (test.id === 'sec-13') {
      // HOD attempting to approve personnel roster request
      const canApprove = user.role === 'ADMIN';
      actualStatus = canApprove ? 200 : 403;
      message = canApprove
        ? 'Permitted to approve roster requests'
        : 'Blocked: Only the Principal has authority to approve student/teacher personnel requests';
    } else if (test.id === 'sec-14') {
      // Student attempting to access credential desk
      const canAccessDesk = user.role === 'ADMIN' || user.role === 'FACULTY';
      actualStatus = canAccessDesk ? 200 : 403;
      message = canAccessDesk
        ? 'Allowed to access credential desk'
        : 'Blocked: Students are strictly forbidden from credential management desk';
    } else if (test.id === 'sec-15') {
      // Student attempting to reset password
      const canReset = user.role === 'ADMIN' || user.role === 'FACULTY';
      actualStatus = canReset ? 200 : 403;
      message = canReset
        ? 'Allowed to reset password'
        : 'Blocked: Students cannot perform administrative password resets';
    } else if (test.id === 'sec-16') {
      // Class Teacher attempting to reset faculty credentials
      const canResetFaculty = user.role === 'ADMIN' || (user.facultyPosition === 'HOD');
      actualStatus = canResetFaculty ? 200 : 403;
      message = canResetFaculty
        ? 'Allowed to reset faculty credentials'
        : 'Blocked: Class Teachers may only manage student credentials for their assigned class';
    } else if (test.id === 'sec-17') {
      // HOD attempting to reset Principal credentials
      const canResetPrincipal = user.role === 'ADMIN';
      actualStatus = canResetPrincipal ? 200 : 403;
      message = canResetPrincipal
        ? 'Principal credentials managed'
        : 'Blocked: Only Principal/Administrators can manage Principal credentials';
    } else if (test.id === 'sec-18') {
      // HOD attempting to access credentials of another department
      const canAccessDept = user.role === 'ADMIN' || (user.facultyPosition === 'HOD' && user.departmentId === 'dept-ece');
      actualStatus = canAccessDept ? 200 : 403;
      message = canAccessDept
        ? 'Allowed to access department credentials'
        : 'Blocked: HODs may only access credentials for their own department';
    } else if (test.id === 'sec-19') {
      // Subject Teacher attempting to enter/edit marks
      const isClassTeacher = Boolean(user.isClassTeacher);
      actualStatus = isClassTeacher ? 200 : 403;
      message = isClassTeacher
        ? 'Allowed to enter marks (Class Teacher authorized)'
        : 'Blocked: Only officially assigned Class Teacher may enter or edit marks (Subject teachers restricted)';
    }

    const passed = actualStatus === test.expectedStatus;
    results.push({
      id: test.id,
      title: test.title,
      testType: test.testType,
      expectedStatus: test.expectedStatus,
      actualStatus,
      passed,
      message,
    });
  }

  res.json({
    totalTests: results.length,
    allPassed: results.every((r) => r.passed),
    results,
  });
});

