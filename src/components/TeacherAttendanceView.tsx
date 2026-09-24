import React, { useState, useEffect } from 'react';
import { api } from '../lib/api.ts';
import {
  AttendanceStatus,
  AttendanceSession,
  AppNotification,
} from '../types.ts';
import {
  CalendarCheck,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Lock,
  Users,
  Search,
  Bell,
  Check,
  RefreshCw,
  History,
  Send,
  AlertTriangle,
  BookOpen,
} from 'lucide-react';

interface TeacherContext {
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
}

interface SanitizedStudent {
  id: string;
  name: string;
  registerNumber: string;
  departmentId: string;
  academicYear: number;
  semester: number;
  classId: string;
  bloodGroup?: string;
}

export const TeacherAttendanceView: React.FC = () => {
  // Navigation tab: 'take' or 'history'
  const [activeSubTab, setActiveSubTab] = useState<'take' | 'history'>('take');

  // Teacher Context
  const [context, setContext] = useState<TeacherContext | null>(null);
  const [loadingContext, setLoadingContext] = useState<boolean>(true);
  const [contextError, setContextError] = useState<string | null>(null);

  // Step 1: Department & Class
  const [selectedDeptId, setSelectedDeptId] = useState<string>('');
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');

  // Step 2: Academic Year & Session Metadata
  const [selectedYear, setSelectedYear] = useState<number>(1);
  const [date, setDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [timeSlot, setTimeSlot] = useState<string>('09:30 AM - 10:30 AM (Hour 1)');

  // Step 3: Roster & Class Teacher / HOD Info
  const [students, setStudents] = useState<SanitizedStudent[]>([]);
  const [classTeacher, setClassTeacher] = useState<{ id: string; faculty_name: string; faculty_id: string } | null>(null);
  const [hod, setHod] = useState<{ id: string; name: string } | null>(null);
  const [loadingRoster, setLoadingRoster] = useState<boolean>(false);
  const [rosterError, setRosterError] = useState<string | null>(null);

  // Step 4: Attendance status map & remarks
  const [attendanceMap, setAttendanceMap] = useState<Record<string, AttendanceStatus>>({});
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Step 5: Submission, Duplicate Handling & Success Confirmation
  const [saving, setSaving] = useState<boolean>(false);
  const [duplicatePrompt, setDuplicatePrompt] = useState<{
    show: boolean;
    existingSession: AttendanceSession | null;
    message: string;
  }>({ show: false, existingSession: null, message: '' });
  const [submissionSuccess, setSubmissionSuccess] = useState<{
    session: AttendanceSession;
    notifications: AppNotification[];
    message: string;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // History state
  const [sessionsHistory, setSessionsHistory] = useState<AttendanceSession[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);

  // 1. Fetch Teacher Context on mount
  const fetchTeacherContext = async () => {
    setLoadingContext(true);
    setContextError(null);
    try {
      const res = await api.getTeacherAttendanceContext();
      setContext(res);
      if (res.teachingAssignments && res.teachingAssignments.length > 0) {
        const first = res.teachingAssignments[0];
        setSelectedClassId(first.classId);
        setSelectedSubjectId(first.subjectId);
      } else if (res.subject) {
        setSelectedSubjectId(res.subject.id);
      }
      if (res.departments && res.departments.length > 0) {
        // Pre-select first department if none selected
        setSelectedDeptId(res.departments[0].id);
      }
    } catch (err: any) {
      setContextError(err.message || 'Failed to retrieve teacher attendance profile.');
    } finally {
      setLoadingContext(false);
    }
  };

  useEffect(() => {
    fetchTeacherContext();
  }, []);

  // 2. Fetch Student Roster whenever Department or Academic Year changes
  useEffect(() => {
    if (!selectedDeptId || !selectedYear) return;

    const fetchRoster = async () => {
      setLoadingRoster(true);
      setRosterError(null);
      setSubmissionSuccess(null);
      setDuplicatePrompt({ show: false, existingSession: null, message: '' });

      try {
        const res = await api.getAttendanceRoster({
          departmentId: selectedDeptId,
          academicYear: selectedYear,
        });

        setStudents(res.students || []);
        setClassTeacher(res.classTeacher);
        setHod(res.hod);

        // Initialize all students to 'PRESENT' by default for rapid marking
        const initialMap: Record<string, AttendanceStatus> = {};
        (res.students || []).forEach((s) => {
          initialMap[s.id] = 'PRESENT';
        });
        setAttendanceMap(initialMap);
      } catch (err: any) {
        setRosterError(err.message || 'Failed to fetch student roster for selected class.');
      } finally {
        setLoadingRoster(false);
      }
    };

    fetchRoster();
  }, [selectedDeptId, selectedYear]);

  // 3. Fetch History when switching to history tab
  const fetchHistory = async () => {
    setLoadingHistory(true);
    try {
      const res = await api.getAttendanceSessions({});
      setSessionsHistory(res.sessions || []);
    } catch {
      // Ignore
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    if (activeSubTab === 'history') {
      fetchHistory();
    }
  }, [activeSubTab]);

  // Quick Action: Mark All Present
  const handleMarkAllPresent = () => {
    const updated: Record<string, AttendanceStatus> = {};
    students.forEach((s) => {
      updated[s.id] = 'PRESENT';
    });
    setAttendanceMap(updated);
  };

  // Quick Action: Mark All Absent
  const handleMarkAllAbsent = () => {
    const updated: Record<string, AttendanceStatus> = {};
    students.forEach((s) => {
      updated[s.id] = 'ABSENT';
    });
    setAttendanceMap(updated);
  };

  // Single student toggle
  const handleSetStudentStatus = (studentId: string, status: AttendanceStatus) => {
    setAttendanceMap((prev) => ({
      ...prev,
      [studentId]: status,
    }));
  };

  // Step 5: Save Attendance
  const handleSaveAttendance = async (overwrite: boolean = false) => {
    if (!context || !context.subject) {
      setErrorMessage('Cannot submit: No linked subject resolved for your profile.');
      return;
    }
    if (students.length === 0) {
      setErrorMessage('Cannot submit: Student roster is empty.');
      return;
    }

    setSaving(true);
    setErrorMessage(null);
    if (!overwrite) {
      setDuplicatePrompt({ show: false, existingSession: null, message: '' });
    }

    try {
      const studentRecords = students.map((s) => ({
        studentId: s.id,
        status: attendanceMap[s.id] || 'PRESENT',
        remarks: remarksMap[s.id] || undefined,
      }));

      const effectiveSubjectId = selectedSubjectId || context.subject?.id;
      const payload = {
        departmentId: selectedDeptId,
        academicYear: selectedYear,
        classId: selectedClassId || undefined,
        subjectId: effectiveSubjectId,
        date,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        timeSlot,
        studentRecords,
        overwrite,
      };

      const res = await api.submitAttendanceSession(payload);

      setSubmissionSuccess({
        session: res.session,
        notifications: res.notifications || [],
        message: res.message,
      });

      setDuplicatePrompt({ show: false, existingSession: null, message: '' });

      // Refresh sessions history in background
      fetchHistory();
    } catch (err: any) {
      // Check if duplicate session was detected by server
      if (err.duplicate || err.status === 409 || err.message?.includes('already exists')) {
        setDuplicatePrompt({
          show: true,
          existingSession: err.existingSession || null,
          message: err.message || 'An attendance session has already been recorded for this Department, Year, and Date.',
        });
      } else {
        setErrorMessage(err.message || 'Failed to submit attendance session.');
      }
    } finally {
      setSaving(false);
    }
  };

  // Computed counters
  const totalCount = students.length;
  const presentCount = Object.values(attendanceMap).filter((s) => s === 'PRESENT').length;
  const absentCount = Object.values(attendanceMap).filter((s) => s === 'ABSENT').length;
  const lateCount = Object.values(attendanceMap).filter((s) => s === 'LATE').length;
  const excusedCount = Object.values(attendanceMap).filter((s) => s === 'EXCUSED').length;

  // Filtered students for search
  const filteredStudents = students.filter(
    (s) =>
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.registerNumber.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const selectedDeptObj = context?.departments.find((d) => d.id === selectedDeptId);

  if (loadingContext) {
    return (
      <div className="p-12 flex flex-col items-center justify-center space-y-3 bg-white rounded-xl border border-slate-200 shadow-xs">
        <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin" />
        <p className="text-sm font-semibold text-slate-700">Loading College Attendance System...</p>
        <p className="text-xs text-slate-400">Verifying faculty credentials and resolving teaching subject</p>
      </div>
    );
  }

  if (contextError || !context) {
    return (
      <div className="p-6 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 space-y-2">
        <div className="flex items-center space-x-2 font-bold text-sm">
          <AlertCircle className="w-5 h-5 text-rose-600" />
          <span>Attendance System Access Blocked</span>
        </div>
        <p className="text-xs text-rose-700">{contextError || 'Unable to load teacher attendance profile.'}</p>
        <button
          onClick={fetchTeacherContext}
          className="mt-2 px-3 py-1.5 bg-rose-600 text-white rounded text-xs font-semibold hover:bg-rose-700 transition"
        >
          Retry Connection
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Banner: College-Wide Permission Rule Notice */}
      <div className="bg-gradient-to-r from-indigo-900 via-indigo-850 to-slate-900 rounded-2xl p-4 sm:p-5 text-white shadow-md border border-indigo-800/40">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center space-x-1">
                <Check className="w-3 h-3 text-emerald-400" />
                <span>College-Wide Attendance Authority Active</span>
              </span>
              <span className="text-xs text-indigo-200 hidden sm:inline">•</span>
              <span className="text-xs text-indigo-200 hidden sm:inline">
                Faculty: {context.teacher.name} ({context.teacher.employeeId})
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-white mt-1">
              Mark Class Attendance (Any Department & Year)
            </h2>
            <p className="text-xs text-indigo-200/90 mt-0.5 max-w-2xl">
              As an active teacher, you have full college-wide permission to take attendance for{' '}
              <strong className="text-white">ANY Department</strong> and{' '}
              <strong className="text-white">ANY Academic Year</strong>. Your linked subject is automatically applied and notifications are dispatched directly to the Class Teacher and HOD.
            </p>
          </div>

          {/* Sub Tab Switcher */}
          <div className="flex items-center bg-slate-800/80 p-1 rounded-xl border border-slate-700/60 self-start md:self-auto">
            <button
              onClick={() => setActiveSubTab('take')}
              className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeSubTab === 'take'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <CalendarCheck className="w-3.5 h-3.5" />
              <span>Record Attendance</span>
            </button>
            <button
              onClick={() => setActiveSubTab('history')}
              className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeSubTab === 'history'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Sessions History</span>
            </button>
          </div>
        </div>
      </div>

      {activeSubTab === 'history' ? (
        /* History & Audit Logs View */
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">College Attendance Sessions Log</h3>
              <p className="text-xs text-slate-500">
                Detailed record of all attendance sessions with audit logs and notification status
              </p>
            </div>
            <button
              onClick={fetchHistory}
              disabled={loadingHistory}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingHistory ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {loadingHistory ? (
            <div className="py-12 text-center text-slate-400">
              <RefreshCw className="w-6 h-6 mx-auto animate-spin mb-2 text-indigo-600" />
              <p className="text-xs">Loading attendance sessions...</p>
            </div>
          ) : sessionsHistory.length === 0 ? (
            <div className="py-12 text-center text-slate-400">
              <CalendarCheck className="w-10 h-10 mx-auto opacity-30 mb-2" />
              <p className="text-sm font-medium">No attendance sessions recorded yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-y border-slate-200 text-slate-600 uppercase tracking-wider font-semibold">
                    <th className="py-2.5 px-3">Session / Date</th>
                    <th className="py-2.5 px-3">Department & Year</th>
                    <th className="py-2.5 px-3">Subject</th>
                    <th className="py-2.5 px-3">Recorded By</th>
                    <th className="py-2.5 px-3">Present / Total</th>
                    <th className="py-2.5 px-3">Rate</th>
                    <th className="py-2.5 px-3">Audit Trail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sessionsHistory.map((sess) => {
                    const rate =
                      sess.total_students > 0
                        ? Math.round((sess.present_count / sess.total_students) * 100)
                        : 0;
                    return (
                      <tr key={sess.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-900">{sess.date}</div>
                          <div className="text-[11px] text-slate-500">{sess.time || sess.timeSlot || 'Standard'}</div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-indigo-700">
                            {sess.department_code} • {sess.academic_year_label}
                          </div>
                          <div className="text-[11px] text-slate-500">{sess.department_name}</div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-medium text-slate-800">{sess.subject_name}</div>
                          <div className="text-[11px] text-slate-400">{sess.subject_code}</div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-medium text-slate-800">{sess.faculty_name}</div>
                          <div className="text-[11px] text-slate-400">ID: {sess.faculty_id}</div>
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-bold text-emerald-600">{sess.present_count}</span>
                          <span className="text-slate-400"> / {sess.total_students}</span>
                          <div className="text-[10px] text-slate-400">
                            {sess.absent_count} absent{sess.late_count ? `, ${sess.late_count} late` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                              rate >= 75
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            {rate}%
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <div className="text-[11px] text-slate-600">
                            {sess.last_modified_by || sess.created_by}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {sess.last_modified_at
                              ? new Date(sess.last_modified_at).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : ''}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        /* Take Attendance 5-Step Flow */
        <div className="space-y-5">
          {/* Step 1 & 2: Controls Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-xs space-y-4">
            <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
                  <span className="flex items-center justify-center w-5 h-5 rounded-full bg-indigo-600 text-white text-[11px] font-bold">
                    1
                  </span>
                  <span>Target Class & Session Configuration</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select your assigned teaching class or choose any department and academic year
                </p>
              </div>
            </div>

            {/* Quick Selector for Assigned Teaching Classes & Substitutes */}
            {context.teachingAssignments && context.teachingAssignments.length > 0 && (
              <div className="p-3 bg-indigo-50/50 rounded-xl border border-indigo-100 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-900 flex items-center space-x-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                    <span>My Assigned Classes & Active Substitutions:</span>
                  </span>
                  <span className="text-[11px] text-indigo-600 font-medium">
                    Click to auto-configure class & subject
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {Array.from(
                    new Set(context.teachingAssignments.map((a) => a.classId))
                  ).map((cId) => {
                    const assign = context.teachingAssignments!.find((a) => a.classId === cId)!;
                    const isSelected = selectedClassId === cId;
                    const isSub = assign.isSubstitute;

                    return (
                      <button
                        key={cId}
                        type="button"
                        onClick={() => {
                          setSelectedClassId(cId);
                          // Auto-select subject for this class
                          const matching = context.teachingAssignments!.filter(
                            (a) => a.classId === cId
                          );
                          if (matching.length === 1) {
                            setSelectedSubjectId(matching[0].subjectId);
                          } else if (matching.length > 1) {
                            setSelectedSubjectId(matching[0].subjectId);
                          }
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 border ${
                          isSelected
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-indigo-50/50'
                        }`}
                      >
                        <span>{assign.className}</span>
                        {isSub && (
                          <span
                            className={`text-[9px] px-1.5 py-0.2 rounded font-bold uppercase ${
                              isSelected
                                ? 'bg-amber-400 text-amber-950'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            Substitute
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Step 1: Select Department (All 10 Departments) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
                  <span>Step 1: Department</span>
                  <span className="text-[10px] text-indigo-600 font-semibold">10 Departments</span>
                </label>
                <div className="relative">
                  <select
                    id="select-attendance-dept"
                    value={selectedDeptId}
                    onChange={(e) => setSelectedDeptId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                  >
                    {context.departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.code} - {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Step 2: Select Class Division (1st, 2nd, 3rd, 4th Year) */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-700">
                    Step 2: Class Division (4 Years)
                  </label>
                  <span className="text-[10px] text-slate-400 font-medium">Divided into 4 academic years</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mb-2">
                  {[
                    { year: 1, label: '1. 1st Year', sub: 'Sem 1 & 2' },
                    { year: 2, label: '2. 2nd Year', sub: 'Sem 3 & 4' },
                    { year: 3, label: '3. 3rd Year', sub: 'Sem 5 & 6' },
                    { year: 4, label: '4. 4th Year', sub: 'Sem 7 & 8' },
                  ].map((ay) => {
                    const isSelected = selectedYear === ay.year;
                    return (
                      <button
                        key={ay.year}
                        type="button"
                        onClick={() => setSelectedYear(ay.year)}
                        className={`p-2 rounded-xl text-left border transition ${
                          isSelected
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <div className="font-bold text-xs">{ay.label}</div>
                        <div className={`text-[10px] ${isSelected ? 'text-indigo-200' : 'text-slate-400'}`}>
                          {ay.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <select
                  id="select-attendance-year"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                >
                  <option value={1}>1. 1st Year (Semesters 1 & 2)</option>
                  <option value={2}>2. 2nd Year (Semesters 3 & 4)</option>
                  <option value={3}>3. 3rd Year (Semesters 5 & 6)</option>
                  <option value={4}>4. 4th Year (Semesters 7 & 8)</option>
                </select>
              </div>

              {/* Date */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Attendance Date
                </label>
                <input
                  id="input-attendance-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Lecture Hour / Time Slot */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Lecture Hour / Slot
                </label>
                <select
                  value={timeSlot}
                  onChange={(e) => setTimeSlot(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                >
                  <option value="09:30 AM - 10:30 AM (Hour 1)">09:30 AM - 10:30 AM (Hour 1)</option>
                  <option value="10:30 AM - 11:30 AM (Hour 2)">10:30 AM - 11:30 AM (Hour 2)</option>
                  <option value="11:45 AM - 12:45 PM (Hour 3)">11:45 AM - 12:45 PM (Hour 3)</option>
                  <option value="01:30 PM - 02:30 PM (Hour 4)">01:30 PM - 02:30 PM (Hour 4)</option>
                  <option value="02:30 PM - 03:30 PM (Hour 5)">02:30 PM - 03:30 PM (Hour 5)</option>
                  <option value="03:30 PM - 04:30 PM (Hour 6)">03:30 PM - 04:30 PM (Hour 6)</option>
                </select>
              </div>
            </div>

            {/* Step 3: Automatically Resolved Subject Card & Notification Recipients */}
            <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Automatically Resolved Subject */}
              <div className="bg-indigo-50/60 border border-indigo-200/80 rounded-xl p-3 flex items-start space-x-3">
                <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center flex-shrink-0 mt-0.5 shadow-xs">
                  <Lock className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  {(() => {
                    const classAssignedSubjects = (context.teachingAssignments || []).filter(
                      (a) => a.classId === selectedClassId
                    );

                    if (classAssignedSubjects.length > 1) {
                      return (
                        <div>
                          <div className="flex items-center space-x-1.5">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-800">
                              Step 3: Subject (Assigned Options)
                            </span>
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-indigo-200/70 text-indigo-900">
                              {classAssignedSubjects.length} Assigned
                            </span>
                          </div>
                          <select
                            value={selectedSubjectId}
                            onChange={(e) => setSelectedSubjectId(e.target.value)}
                            className="mt-1 w-full px-2.5 py-1.5 bg-white border border-indigo-300 rounded-lg text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          >
                            {classAssignedSubjects.map((s) => (
                              <option key={s.subjectId} value={s.subjectId}>
                                {s.subjectCode} - {s.subjectName} {s.isSubstitute ? '(Substitute)' : ''}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    }

                    const singleAssign = classAssignedSubjects[0];
                    const effectiveSubName =
                      singleAssign?.subjectName || context.subject?.name || 'Assigned Teaching Subject';
                    const effectiveSubCode =
                      singleAssign?.subjectCode || context.subject?.code || 'N/A';
                    const isSub = singleAssign?.isSubstitute;

                    return (
                      <div>
                        <div className="flex items-center space-x-1.5">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-800">
                            Step 3: Subject (Auto-Resolved)
                          </span>
                          <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-indigo-200/70 text-indigo-900">
                            {isSub ? 'Authorized Substitute' : 'Auto-Selected'}
                          </span>
                        </div>
                        <div className="text-sm font-bold text-slate-900 mt-0.5">
                          {effectiveSubName}
                        </div>
                        <div className="text-xs text-indigo-700 font-medium">
                          Code: {effectiveSubCode} • Securely linked to teacher assignment
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Notification Targets (Class Teacher & HOD) */}
              <div className="bg-emerald-50/60 border border-emerald-200/80 rounded-xl p-3 flex items-start space-x-3">
                <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center flex-shrink-0 mt-0.5 shadow-xs">
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                    Real In-App Notification Recipients
                  </span>
                  <div className="text-xs font-bold text-slate-900 mt-0.5 flex flex-wrap items-center gap-x-2">
                    <span>
                      1. Class Teacher:{' '}
                      <strong className="text-emerald-800">{classTeacher?.faculty_name || 'Assigned Faculty'}</strong>
                    </span>
                  </div>
                  <div className="text-xs font-bold text-slate-900 flex flex-wrap items-center gap-x-2">
                    <span>
                      2. Department HOD:{' '}
                      <strong className="text-emerald-800">{hod?.name || `${selectedDeptObj?.code || ''} HOD`}</strong>
                    </span>
                  </div>
                  <div className="text-[11px] text-emerald-700 mt-0.5">
                    Both recipients receive immediate alerts upon submission
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Success Banner */}
          {submissionSuccess && (
            <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-4 sm:p-5 text-emerald-900 space-y-3 shadow-xs animate-in fade-in">
              <div className="flex items-start space-x-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-emerald-950">
                      Attendance Session Recorded Successfully!
                    </h4>
                    <span className="text-[11px] font-bold px-2 py-0.5 bg-emerald-200 text-emerald-900 rounded-full">
                      Audit Logged
                    </span>
                  </div>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    {submissionSuccess.message}
                  </p>

                  {/* Summary Stats Badges */}
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 font-semibold">
                      Class: <strong>{submissionSuccess.session.department_code} {submissionSuccess.session.academic_year_label}</strong>
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 font-semibold">
                      Subject: <strong>{submissionSuccess.session.subject_name}</strong>
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 font-bold">
                      Present: {submissionSuccess.session.present_count} / {submissionSuccess.session.total_students}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-900 font-bold">
                      Absent: {submissionSuccess.session.absent_count}
                    </span>
                    {submissionSuccess.session.late_count > 0 && (
                      <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 font-bold">
                        Late: {submissionSuccess.session.late_count}
                      </span>
                    )}
                    {submissionSuccess.session.excused_count > 0 && (
                      <span className="px-2.5 py-1 rounded-lg bg-sky-100 text-sky-900 font-bold">
                        Excused: {submissionSuccess.session.excused_count}
                      </span>
                    )}
                  </div>

                  {/* Notification confirmation */}
                  <div className="mt-2.5 pt-2.5 border-t border-emerald-200/60 text-xs text-emerald-800 flex items-center space-x-2">
                    <Send className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                    <span>
                      Dispatched {submissionSuccess.notifications.length} in-app alerts: Class Teacher ({classTeacher?.faculty_name || 'CT'}) & HOD ({hod?.name || 'HOD'})
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Duplicate Session Alert Modal / Box */}
          {duplicatePrompt.show && (
            <div className="bg-amber-50 border-2 border-amber-400 rounded-2xl p-4 sm:p-5 text-amber-950 space-y-3 shadow-md animate-in fade-in">
              <div className="flex items-start space-x-3">
                <AlertTriangle className="w-6 h-6 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h4 className="text-sm font-bold text-amber-900">
                    Duplicate Attendance Session Detected
                  </h4>
                  <p className="text-xs text-amber-800 mt-1">
                    An attendance session for{' '}
                    <strong>
                      {selectedDeptObj?.code} Year {selectedYear}
                    </strong>{' '}
                    on <strong>{date}</strong> has already been recorded in the database.
                  </p>

                  {duplicatePrompt.existingSession && (
                    <div className="mt-2 p-2.5 bg-white/80 rounded-lg border border-amber-200 text-xs space-y-1">
                      <div>
                        <strong>Existing Record:</strong> Subject:{' '}
                        {duplicatePrompt.existingSession.subject_name} ({duplicatePrompt.existingSession.subject_code})
                      </div>
                      <div>
                        <strong>Recorded By:</strong> {duplicatePrompt.existingSession.faculty_name} (
                        {duplicatePrompt.existingSession.last_modified_by || duplicatePrompt.existingSession.created_by})
                      </div>
                      <div>
                        <strong>Recorded Stats:</strong> {duplicatePrompt.existingSession.present_count} Present,{' '}
                        {duplicatePrompt.existingSession.absent_count} Absent of{' '}
                        {duplicatePrompt.existingSession.total_students} Students
                      </div>
                    </div>
                  )}

                  <p className="text-xs font-medium text-amber-900 mt-2">
                    Would you like to overwrite this existing session with your updated marks?
                  </p>

                  <div className="mt-3 flex items-center space-x-3">
                    <button
                      id="btn-confirm-overwrite"
                      onClick={() => handleSaveAttendance(true)}
                      disabled={saving}
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition shadow-xs disabled:opacity-50"
                    >
                      {saving ? 'Overwriting...' : 'Yes, Overwrite Existing Session'}
                    </button>
                    <button
                      onClick={() => setDuplicatePrompt({ show: false, existingSession: null, message: '' })}
                      className="px-3 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold transition"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* General Error Banner */}
          {errorMessage && (
            <div className="bg-rose-50 border border-rose-300 rounded-xl p-3.5 text-xs text-rose-800 flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Step 4 & 5: Student Roster & Marking Table */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-xs space-y-4">
            {/* Header with Quick Actions & Counters */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
                  <span className="flex items-center justify-center w-5 h-5 rounded-full bg-indigo-600 text-white text-[11px] font-bold">
                    4
                  </span>
                  <span>
                    Student Roster: {selectedDeptObj?.code} {context.academicYears.find((y) => y.year === selectedYear)?.label}
                  </span>
                  <span className="text-xs font-normal text-slate-500">
                    ({totalCount} Enrolled Students)
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Click status buttons to mark individual attendance, or use quick actions
                </p>
              </div>

              {/* Quick Actions & Live Stat Counters */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  id="btn-mark-all-present"
                  type="button"
                  onClick={handleMarkAllPresent}
                  className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg text-xs font-bold transition flex items-center space-x-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Mark All Present</span>
                </button>
                <button
                  id="btn-mark-all-absent"
                  type="button"
                  onClick={handleMarkAllAbsent}
                  className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-300 rounded-lg text-xs font-bold transition flex items-center space-x-1"
                >
                  <XCircle className="w-3.5 h-3.5 text-rose-600" />
                  <span>Mark All Absent</span>
                </button>

                {/* Counters pill */}
                <div className="flex items-center space-x-1.5 px-3 py-1 bg-slate-100 rounded-lg text-xs font-semibold text-slate-700">
                  <span className="text-emerald-700 font-bold">{presentCount} Present</span>
                  <span className="text-slate-300">•</span>
                  <span className="text-rose-700 font-bold">{absentCount} Absent</span>
                  {lateCount > 0 && (
                    <>
                      <span className="text-slate-300">•</span>
                      <span className="text-amber-700 font-bold">{lateCount} Late</span>
                    </>
                  )}
                  {excusedCount > 0 && (
                    <>
                      <span className="text-slate-300">•</span>
                      <span className="text-sky-700 font-bold">{excusedCount} Excused</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Search Filter Bar */}
            <div className="flex items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Filter student by name or register number..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="text-xs text-slate-500">
                Showing {filteredStudents.length} of {students.length} students
              </div>
            </div>

            {/* Roster Table */}
            {loadingRoster ? (
              <div className="py-16 text-center text-slate-400">
                <RefreshCw className="w-7 h-7 mx-auto animate-spin mb-2 text-indigo-600" />
                <p className="text-xs font-semibold">Fetching sanitized student roster...</p>
              </div>
            ) : rosterError ? (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800">
                {rosterError}
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="py-12 text-center text-slate-400">
                <Users className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p className="text-xs">No students found matching your criteria</p>
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl max-h-[460px] overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200">
                    <tr className="text-slate-600 uppercase tracking-wider font-semibold">
                      <th className="py-2.5 px-3">#</th>
                      <th className="py-2.5 px-3">Register No.</th>
                      <th className="py-2.5 px-3">Student Name</th>
                      <th className="py-2.5 px-3">Semester</th>
                      <th className="py-2.5 px-3 text-center">Attendance Status</th>
                      <th className="py-2.5 px-3">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudents.map((stu, index) => {
                      const currentStatus = attendanceMap[stu.id] || 'PRESENT';
                      return (
                        <tr
                          key={stu.id}
                          className={`transition ${
                            currentStatus === 'PRESENT'
                              ? 'hover:bg-emerald-50/40'
                              : currentStatus === 'ABSENT'
                              ? 'bg-rose-50/30 hover:bg-rose-50/60'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-2 px-3 text-slate-400 text-[11px] font-mono">
                            {index + 1}
                          </td>
                          <td className="py-2 px-3 font-mono font-bold text-slate-800">
                            {stu.registerNumber}
                          </td>
                          <td className="py-2 px-3 font-semibold text-slate-900">
                            {stu.name}
                            {stu.bloodGroup && (
                              <span className="ml-1.5 px-1 py-0.2 rounded text-[10px] bg-slate-100 text-slate-500 font-normal">
                                {stu.bloodGroup}
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-slate-600">
                            Sem {stu.semester}
                          </td>
                          <td className="py-2 px-3">
                            {/* 4-way status toggle */}
                            <div className="flex items-center justify-center space-x-1">
                              <button
                                type="button"
                                onClick={() => handleSetStudentStatus(stu.id, 'PRESENT')}
                                className={`px-2 py-1 rounded text-[11px] font-bold transition ${
                                  currentStatus === 'PRESENT'
                                    ? 'bg-emerald-600 text-white shadow-xs'
                                    : 'bg-slate-100 text-slate-600 hover:bg-emerald-100 hover:text-emerald-800'
                                }`}
                              >
                                Present
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSetStudentStatus(stu.id, 'ABSENT')}
                                className={`px-2 py-1 rounded text-[11px] font-bold transition ${
                                  currentStatus === 'ABSENT'
                                    ? 'bg-rose-600 text-white shadow-xs'
                                    : 'bg-slate-100 text-slate-600 hover:bg-rose-100 hover:text-rose-800'
                                }`}
                              >
                                Absent
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSetStudentStatus(stu.id, 'LATE')}
                                className={`px-2 py-1 rounded text-[11px] font-bold transition ${
                                  currentStatus === 'LATE'
                                    ? 'bg-amber-600 text-white shadow-xs'
                                    : 'bg-slate-100 text-slate-600 hover:bg-amber-100 hover:text-amber-800'
                                }`}
                              >
                                Late
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSetStudentStatus(stu.id, 'EXCUSED')}
                                className={`px-2 py-1 rounded text-[11px] font-bold transition ${
                                  currentStatus === 'EXCUSED'
                                    ? 'bg-sky-600 text-white shadow-xs'
                                    : 'bg-slate-100 text-slate-600 hover:bg-sky-100 hover:text-sky-800'
                                }`}
                              >
                                Excused
                              </button>
                            </div>
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              placeholder="Optional remarks..."
                              value={remarksMap[stu.id] || ''}
                              onChange={(e) =>
                                setRemarksMap((prev) => ({ ...prev, [stu.id]: e.target.value }))
                              }
                              className="px-2 py-1 bg-slate-50 border border-slate-200 rounded text-[11px] focus:outline-none focus:ring-1 focus:ring-indigo-500 w-36"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Step 5: Save Button Footer */}
            <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-slate-500">
                <span>Audit Signature: </span>
                <strong className="text-slate-800">
                  {context.teacher.name} ({context.teacher.employeeId})
                </strong>
                <span className="mx-1">•</span>
                <span>Auto-Dispatches to Class Teacher & HOD</span>
              </div>

              <div className="flex items-center space-x-3">
                <button
                  id="btn-save-attendance-session"
                  type="button"
                  onClick={() => handleSaveAttendance(false)}
                  disabled={saving || loadingRoster || students.length === 0}
                  className="flex items-center space-x-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-md transition disabled:opacity-50 cursor-pointer"
                >
                  <Send className={`w-4 h-4 ${saving ? 'animate-spin' : ''}`} />
                  <span>{saving ? 'Saving & Dispatching Alerts...' : 'Save Attendance & Notify'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
