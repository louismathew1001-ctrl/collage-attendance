import React, { useState, useEffect } from 'react';
import { api } from '../lib/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import {
  Department,
  Faculty,
  Student,
  ClassSection,
  Subject,
  AttendanceRecord,
  FacultyAttendanceRecord,
  ExamAssessment,
  MarkResult,
  FacultyLeaveApplication,
  FacultyAssignment,
  CLASS_YEAR_DIVISIONS,
  getClassYearDivision,
} from '../types.ts';
import {
  Users,
  GraduationCap,
  CalendarCheck,
  CheckCircle2,
  Plus,
  Eye,
  BookOpen,
  Send,
  Edit3,
  Layers,
  Search,
  ArrowUpRight,
  Check,
  X,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Lock,
} from 'lucide-react';
import { TeacherRbacTestScenario } from './TeacherRbacTestScenario.tsx';
import {
  MarkAttendanceModal,
  CreateExamModal,
  EnterMarksModal,
  ApplyLeaveModal,
  StudentProfileModal,
} from './Modals.tsx';
import { AttendanceTrendChart } from './AttendanceTrendChart.tsx';
import { TeacherAttendanceView } from './TeacherAttendanceView.tsx';
import { CredentialManagementView } from './CredentialManagementView.tsx';
import { ClassAttendanceOverviewView } from './ClassAttendanceOverviewView.tsx';
import { TeachingAssignmentsView } from './TeachingAssignmentsView.tsx';
import { TeacherNotificationsView } from './TeacherNotificationsView.tsx';
import { MyClassView } from './MyClassView.tsx';

interface TeacherDashboardProps {
  activeTab: string;
  onNavigateTab?: (tab: string) => void;
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({ activeTab, onNavigateTab }) => {
  const { currentUser } = useAuth();

  const [profile, setProfile] = useState<Faculty | null>(null);
  const [department, setDepartment] = useState<Department | null>(null);
  const [assignments, setAssignments] = useState<FacultyAssignment[]>([]);
  const [teachingAssignments, setTeachingAssignments] = useState<any[]>([]);
  const [classes, setClasses] = useState<ClassSection[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [personalAttendance, setPersonalAttendance] = useState<FacultyAttendanceRecord[]>([]);
  const [exams, setExams] = useState<ExamAssessment[]>([]);
  const [marks, setMarks] = useState<MarkResult[]>([]);
  const [leaves, setLeaves] = useState<FacultyLeaveApplication[]>([]);
  const [loading, setLoading] = useState(true);

  const [togglingAttId, setTogglingAttId] = useState<string | null>(null);

  const [stuClassFilter, setStuClassFilter] = useState<string>('ALL');
  const [stuSearchText, setStuSearchText] = useState<string>('');

  const [examClassFilter, setExamClassFilter] = useState<string>('ALL');
  const [classYearFilter, setClassYearFilter] = useState<number | 'ALL'>('ALL');

  // Modals
  const [showMarkAttendance, setShowMarkAttendance] = useState(false);
  const [modalDefaultClassId, setModalDefaultClassId] = useState<string | undefined>(undefined);
  const [modalDefaultSubjectId, setModalDefaultSubjectId] = useState<string | undefined>(undefined);
  const [showCreateExam, setShowCreateExam] = useState(false);
  const [selectedExamForMarks, setSelectedExamForMarks] = useState<ExamAssessment | null>(null);
  const [showApplyLeave, setShowApplyLeave] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  const loadTeacherData = async () => {
    if (!currentUser) return;
    setLoading(true);
    try {
      const [
        facRes,
        clsRes,
        subRes,
        stuRes,
        attRes,
        facAttRes,
        exRes,
        mkRes,
        lvRes,
      ] = await Promise.all([
        api.getFaculty(),
        api.getClasses(),
        api.getSubjects(),
        api.getStudents(),
        api.getStudentAttendance(),
        api.getFacultyAttendance(),
        api.getExams(),
        api.getMarks(),
        api.getLeaves(),
      ]);

      const allFac = facRes?.faculty || [];
      const myProfile = allFac.find(
        (f) =>
          f.userId === currentUser.id ||
          f.id === currentUser.facultyId ||
          (currentUser.email && f.email?.toLowerCase() === currentUser.email?.toLowerCase()),
      );
      setProfile(myProfile || null);

      const targetDeptId = myProfile?.departmentId || currentUser.departmentId;
      if (targetDeptId) {
        const deptRes = await api.getDepartment(targetDeptId);
        setDepartment(deptRes?.department || null);
      }

      const assignRes = await api.getAssignments();
      // Filter assignments for this teacher
      const allAssignments = assignRes?.assignments || [];
      const myAssignments = allAssignments.filter((a) => a.facultyId === myProfile?.id);
      setAssignments(myAssignments.length > 0 ? myAssignments : allAssignments);

      setClasses(clsRes?.classes || []);
      setSubjects(subRes?.subjects || []);
      setStudents(stuRes?.students || []);
      setAttendance(attRes?.attendance || []);
      setPersonalAttendance(facAttRes?.facultyAttendance || []);
      setExams(exRes?.exams || []);
      setMarks(mkRes?.marks || []);
      setLeaves(lvRes?.leaves || []);

      const teacherCtx = await api.getTeacherAttendanceContext().catch(() => null);
      if (teacherCtx?.teachingAssignments) {
        setTeachingAssignments(teacherCtx.teachingAssignments);
      }
    } catch (e) {
      console.error('Failed to load teacher dashboard', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTeacherData();
  }, [currentUser]);

  // Quick attendance toggle handler
  const handleToggleAttendanceStatus = async (record: AttendanceRecord) => {
    const newStatus: 'PRESENT' | 'ABSENT' = record.status === 'PRESENT' ? 'ABSENT' : 'PRESENT';
    setTogglingAttId(record.id);
    try {
      // Optimistic update
      setAttendance((prev) =>
        prev.map((a) => (a.id === record.id ? { ...a, status: newStatus } : a)),
      );
      await api.updateStudentAttendance(record.id, newStatus);
    } catch (err: any) {
      console.error('Failed to toggle attendance', err);
      // Revert on error
      setAttendance((prev) =>
        prev.map((a) => (a.id === record.id ? { ...a, status: record.status } : a)),
      );
      alert(err.message || 'Failed to update attendance status');
    } finally {
      setTogglingAttId(null);
    }
  };

  const openMarkModalForClassAndSubject = (classId?: string, subjectId?: string) => {
    setModalDefaultClassId(classId);
    setModalDefaultSubjectId(subjectId);
    setShowMarkAttendance(true);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-slate-500 space-y-3">
        <RefreshCw className="w-6 h-6 animate-spin text-emerald-600" />
        <span className="text-xs font-semibold">Loading Teaching Assignment Console...</span>
      </div>
    );
  }

  // Calculate high-level stats
  const totalStudentsInAssignedClasses = students.length;
  const totalClassesCount = classes.length;
  const totalSubjectsCount = subjects.length;

  const totalAttRecords = attendance.length;
  const totalPresentCount = attendance.filter((a) => a.status === 'PRESENT').length;
  const avgAttendancePercentage =
    totalAttRecords > 0 ? Math.round((totalPresentCount / totalAttRecords) * 1000) / 10 : 100;

  // Filtered students list
  const filteredStudents = students.filter((stu) => {
    if (stuClassFilter !== 'ALL' && stu.classId !== stuClassFilter) return false;
    if (stuSearchText.trim()) {
      const q = stuSearchText.toLowerCase();
      if (!stu.name.toLowerCase().includes(q) && !stu.registerNumber.toLowerCase().includes(q)) {
        return false;
      }
    }
    return true;
  });

  // Filtered exams list
  const filteredExams = exams.filter((ex) => {
    if (examClassFilter !== 'ALL' && ex.classId !== examClassFilter) return false;
    return true;
  });

  // ========================================================
  // TAB 1: TEACHING OVERVIEW (Cockpit)
  // ========================================================
  if (activeTab === 'overview') {
    return (
      <div className="space-y-6">
        {/* Header Hero Banner */}
        <div className="p-6 bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white rounded-2xl shadow-sm border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center space-x-4">
            <div className="w-14 h-14 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300 font-bold text-xl">
              {(profile?.name || currentUser?.name || 'T').charAt(0)}
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-xl font-bold">{profile?.name || currentUser?.name}</h2>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300 border border-emerald-400/30">
                  {profile?.designation || 'Faculty Member'}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                {department?.name || 'Department'} ({department?.code || 'FAC'}) • Employee ID: <span className="font-mono">{profile?.employeeId || currentUser?.username?.toUpperCase()}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => openMarkModalForClassAndSubject()}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center space-x-1.5 shadow-sm transition"
            >
              <CalendarCheck className="w-4 h-4" />
              <span>Mark Attendance</span>
            </button>
            {currentUser?.isClassTeacher && (
              <button
                onClick={() => setShowCreateExam(true)}
                className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold flex items-center space-x-1.5 shadow-sm transition"
              >
                <Plus className="w-4 h-4" />
                <span>Create Assessment</span>
              </button>
            )}
            <button
              id="btn-header-verify-rbac"
              onClick={() => {
                const elem = document.getElementById('test-scenario-subject-teacher-rbac');
                if (elem) {
                  elem.scrollIntoView({ behavior: 'smooth' });
                } else if (onNavigateTab) {
                  onNavigateTab('overview');
                }
              }}
              className="px-3.5 py-2 bg-purple-600 hover:bg-purple-700 active:bg-purple-800 text-white rounded-lg text-xs font-semibold flex items-center space-x-1.5 shadow-sm transition"
              title="Verify Subject Teacher Tab RBAC Scenario"
            >
              <ShieldCheck className="w-4 h-4 text-purple-200" />
              <span>Verify Tab RBAC</span>
            </button>
          </div>
        </div>

        {/* Live RBAC Verification Test Scenario for Subject vs Class Teacher */}
        <TeacherRbacTestScenario onNavigateTab={onNavigateTab} />

        {/* 4 Key Performance Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Assigned Classes</span>
              <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Layers className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-2">{totalClassesCount}</div>
            <p className="text-[11px] text-slate-500 mt-1">
              {classes.map((c) => c.name).join(', ')}
            </p>
          </div>

          <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Curriculum Subjects</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <BookOpen className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-2">{totalSubjectsCount}</div>
            <p className="text-[11px] text-slate-500 mt-1">
              {subjects.map((s) => s.code).join(' • ')}
            </p>
          </div>

          <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Students Under Care</span>
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <GraduationCap className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-2">{totalStudentsInAssignedClasses}</div>
            <p className="text-[11px] text-slate-500 mt-1">Enrolled across assigned sections</p>
          </div>

          <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Average Attendance</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <CalendarCheck className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-bold text-emerald-700 mt-2">{avgAttendancePercentage}%</div>
            <div className="w-full bg-slate-100 rounded-full h-1.5 mt-2 overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  avgAttendancePercentage >= 75 ? 'bg-emerald-600' : 'bg-rose-500'
                }`}
                style={{ width: `${Math.min(100, avgAttendancePercentage)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Visual Trend Line of Attendance (Students & Faculty) */}
        <AttendanceTrendChart
          departmentId={department?.id}
          facultyId={profile?.id}
          title="Attendance Percentage Trend Line Over Time"
          subtitle={`Tracking student attendance trends across ${department?.name || 'department'} alongside your personal faculty presence timeline`}
        />

        {/* Assigned Responsibilities Grid */}
        <div className="p-6 bg-white border border-slate-200 rounded-xl shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
              <BookOpen className="w-4 h-4 text-indigo-600" />
              <span>Teaching Workload & Class Allotments</span>
            </h3>
            <span className="text-xs font-medium text-slate-500">
              Department of {department?.name}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {assignments.map((asgn) => {
              const cls = classes.find((c) => c.id === asgn.classId);
              const sub = subjects.find((s) => s.id === asgn.subjectId);
              const classStudents = students.filter((s) => s.classId === asgn.classId);
              const subAtt = attendance.filter(
                (a) => a.classId === asgn.classId && a.subjectId === asgn.subjectId,
              );
              const subPresent = subAtt.filter((a) => a.status === 'PRESENT').length;
              const subPct =
                subAtt.length > 0 ? Math.round((subPresent / subAtt.length) * 1000) / 10 : 100;

              return (
                <div
                  key={asgn.id}
                  className="p-4 bg-slate-50/70 border border-slate-200 rounded-xl space-y-3 hover:border-indigo-300 transition"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-slate-900 text-sm">{cls?.name}</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded">
                          Sem {cls?.semester}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-indigo-700 mt-1">
                        {sub?.name} <span className="font-mono text-slate-500">({sub?.code})</span>
                      </p>
                    </div>
                    <span className="text-xs font-bold text-slate-700 bg-white px-2 py-1 rounded border border-slate-200 shadow-2xs">
                      {sub?.credits} Credits
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 text-[11px]">
                    <div>
                      <span className="text-slate-400 block">Enrolled</span>
                      <strong className="text-slate-800">{classStudents.length} Students</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Sessions</span>
                      <strong className="text-slate-800">{new Set(subAtt.map((a) => a.date)).size} Recorded</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Attendance</span>
                      <strong className={subPct >= 75 ? 'text-emerald-700' : 'text-rose-600'}>
                        {subPct}%
                      </strong>
                    </div>
                  </div>

                  <div className="pt-2 flex items-center space-x-2">
                    <button
                      onClick={() => openMarkModalForClassAndSubject(asgn.classId, asgn.subjectId)}
                      className="flex-1 py-1.5 bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-semibold flex items-center justify-center space-x-1 transition"
                    >
                      <CalendarCheck className="w-3.5 h-3.5" />
                      <span>Take Attendance</span>
                    </button>
                    <button
                      onClick={() => setSelectedStudentId(classStudents[0]?.id || null)}
                      className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg text-xs font-medium flex items-center space-x-1 transition"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Class Roster</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Attendance Session Quick List */}
        <div className="p-6 bg-white border border-slate-200 rounded-xl shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Recent Student Attendance Activity</h3>
              <p className="text-xs text-slate-500">Live attendance log with quick status toggle</p>
            </div>
            <button
              onClick={() => openMarkModalForClassAndSubject()}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center space-x-1"
            >
              <span>Mark New Session</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-[580px] w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Student Name</th>
                  <th className="py-2.5 px-3">Class & Section</th>
                  <th className="py-2.5 px-3">Subject</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-center">Quick Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attendance.slice(0, 6).map((rec) => {
                  const stu = students.find((s) => s.id === rec.studentId);
                  const cls = classes.find((c) => c.id === rec.classId);
                  const sub = subjects.find((s) => s.id === rec.subjectId);
                  const isPresent = rec.status === 'PRESENT';
                  const isToggling = togglingAttId === rec.id;

                  return (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-mono text-slate-600">{rec.date}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">{stu?.name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{stu?.registerNumber}</div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{cls?.name}</td>
                      <td className="py-2.5 px-3 text-slate-700 font-medium">{sub?.name}</td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isPresent
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {rec.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          onClick={() => handleToggleAttendanceStatus(rec)}
                          disabled={isToggling}
                          className={`px-2 py-1 rounded text-[11px] font-semibold border transition inline-flex items-center space-x-1 ${
                            isPresent
                              ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                              : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                          } disabled:opacity-50`}
                          title={`Toggle to ${isPresent ? 'ABSENT' : 'PRESENT'}`}
                        >
                          {isToggling ? (
                            <RefreshCw className="w-3 h-3 animate-spin" />
                          ) : isPresent ? (
                            <>
                              <X className="w-3 h-3 text-rose-600" />
                              <span>Mark Absent</span>
                            </>
                          ) : (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" />
                              <span>Mark Present</span>
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Exam Assessments */}
        <div className="p-6 bg-white border border-slate-200 rounded-xl shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-sm font-bold text-slate-900">Active Exam Assessments</h3>
                {!currentUser?.isClassTeacher && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                    Read-Only (Subject Teacher)
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                {!currentUser?.isClassTeacher
                  ? 'Continuous internal evaluation review • Marks modification restricted to Class Teacher'
                  : 'Continuous internal evaluation and marks'}
              </p>
            </div>
            {currentUser?.isClassTeacher ? (
              <button
                onClick={() => setShowCreateExam(true)}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center space-x-1"
              >
                <span>Configure Assessment</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <span className="text-[11px] font-medium text-slate-400">Class Teacher Managed</span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {exams.map((exam) => {
              const subject = subjects.find((s) => s.id === exam.subjectId);
              const cls = classes.find((c) => c.id === exam.classId);
              const examMarks = marks.filter((m) => m.examId === exam.id);
              const avgMark =
                examMarks.length > 0
                  ? Math.round(
                      (examMarks.reduce((acc, m) => acc + m.markObtained, 0) / examMarks.length) * 10,
                    ) / 10
                  : 0;

              return (
                <div key={exam.id} className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] font-bold px-2 py-0.5 bg-indigo-100 text-indigo-800 rounded">
                        {cls?.name}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900 mt-1">{exam.name}</h4>
                      <p className="text-xs text-slate-500">{subject?.name}</p>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-bold text-slate-800">Max: {exam.maximumMark}</span>
                      <div className="text-[10px] text-slate-400 font-mono">{exam.examDate}</div>
                    </div>
                  </div>

                  <div className="p-2.5 bg-white border border-slate-200 rounded-lg flex items-center justify-between text-xs">
                    <div>
                      <span className="text-slate-400">Evaluated:</span>{' '}
                      <strong className="text-slate-800">{examMarks.length} Students</strong>
                    </div>
                    <div>
                      <span className="text-slate-400">Class Average:</span>{' '}
                      <strong className="text-indigo-600">
                        {avgMark} / {exam.maximumMark}
                      </strong>
                    </div>
                  </div>

                  {!currentUser?.isClassTeacher ? (
                    <button
                      onClick={() => {
                        alert(
                          'Academic Marks Entry Restricted: Only the officially designated Class Teacher has administrative authority to enter, update, or edit marks for this class batch. Your role is Subject Teacher (authorized for attendance recording).',
                        );
                      }}
                      className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-500 rounded-lg text-xs font-semibold flex items-center justify-center space-x-1.5 border border-slate-200 transition"
                      title="Marks Entry Restricted to Class Teacher"
                    >
                      <Lock className="w-3.5 h-3.5 text-slate-400" />
                      <span>Marks Entry Restricted (Class Teacher Only)</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => setSelectedExamForMarks(exam)}
                      className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold flex items-center justify-center space-x-1.5 shadow-xs transition"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Enter / Edit Marks</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Modals on Overview */}
        {showMarkAttendance && (
          <MarkAttendanceModal
            isOpen={showMarkAttendance}
            onClose={() => setShowMarkAttendance(false)}
            classes={classes}
            subjects={subjects}
            defaultClassId={modalDefaultClassId}
            defaultSubjectId={modalDefaultSubjectId}
            onSuccess={loadTeacherData}
          />
        )}
        {showCreateExam && (
          <CreateExamModal
            isOpen={showCreateExam}
            onClose={() => setShowCreateExam(false)}
            classes={classes}
            subjects={subjects}
            departmentId={department?.id || 'dept-cse'}
            onSuccess={loadTeacherData}
          />
        )}
        {selectedExamForMarks && (
          <EnterMarksModal
            isOpen={!!selectedExamForMarks}
            onClose={() => setSelectedExamForMarks(null)}
            exam={selectedExamForMarks}
            onSuccess={loadTeacherData}
          />
        )}
        {selectedStudentId && (
          <StudentProfileModal
            isOpen={!!selectedStudentId}
            onClose={() => setSelectedStudentId(null)}
            studentId={selectedStudentId}
          />
        )}
      </div>
    );
  }

  // ========================================================
  // TAB 2: MY PROFILE
  // ========================================================
  if (activeTab === 'profile') {
    return (
      <div className="space-y-6">
        <div className="p-6 bg-white border border-slate-200 rounded-xl shadow-xs space-y-6">
          <div className="flex items-start justify-between">
            <div className="flex items-center space-x-4">
              <div className="w-16 h-16 rounded-full bg-emerald-600 text-white flex items-center justify-center text-2xl font-bold shadow-sm">
                {profile?.name.charAt(0) || 'T'}
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">{profile?.name}</h3>
                <p className="text-xs text-slate-500">
                  {profile?.designation} • Department of {department?.name}
                </p>
                <div className="flex items-center space-x-2 mt-2">
                  <span className="text-xs font-mono font-bold px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                    Employee ID: {profile?.employeeId}
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 bg-slate-100 text-slate-700 rounded">
                    {profile?.qualification}
                  </span>
                </div>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xs px-2.5 py-1 bg-emerald-100 text-emerald-800 font-bold rounded-full">
                Active Faculty
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 text-xs">
            <div>
              <span className="text-slate-400 block mb-0.5">Email Address</span>
              <strong className="text-slate-900">{profile?.email}</strong>
            </div>
            <div>
              <span className="text-slate-400 block mb-0.5">Contact Phone</span>
              <strong className="text-slate-900">{profile?.phone}</strong>
            </div>
            <div>
              <span className="text-slate-400 block mb-0.5">Department Code</span>
              <strong className="text-slate-900">{department?.code}</strong>
            </div>
          </div>
        </div>

        {/* Assigned Responsibilities */}
        <div className="p-6 bg-white border border-slate-200 rounded-xl shadow-xs space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center space-x-2">
            <BookOpen className="w-4 h-4 text-emerald-600" />
            <span>Assigned Teaching Load & Classes</span>
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {assignments.map((asgn) => {
              const cls = classes.find((c) => c.id === asgn.classId);
              const sub = subjects.find((s) => s.id === asgn.subjectId);
              return (
                <div key={asgn.id} className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-slate-900">{cls?.name}</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold">
                      Sem {cls?.semester}
                    </span>
                  </div>
                  <div className="mt-1.5 text-slate-600">
                    Subject: <strong>{sub?.name}</strong> ({sub?.code})
                  </div>
                  <div className="mt-1 text-slate-500 text-[11px]">
                    Curriculum Credits: {sub?.credits} Credits
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ========================================================
  // TAB 3: MY DEPARTMENT
  // ========================================================
  if (activeTab === 'department') {
    return (
      <div className="space-y-6">
        <div className="p-6 bg-white border border-slate-200 rounded-xl shadow-xs space-y-4">
          <div className="flex items-center space-x-2">
            <span className="text-xs font-mono font-bold px-2 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded">
              {department?.code}
            </span>
            <h3 className="text-base font-bold text-slate-900">{department?.name}</h3>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            Autonomous academic department located in {department?.location}. Established in {department?.established}.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100 text-xs">
            <div>
              <span className="text-slate-400 block mb-0.5">Assigned Department</span>
              <strong className="text-slate-900">{department?.name}</strong>
            </div>
            <div>
              <span className="text-slate-400 block mb-0.5">Complex / Building</span>
              <strong className="text-slate-900">{department?.location}</strong>
            </div>
            <div>
              <span className="text-slate-400 block mb-0.5">Security Boundary</span>
              <strong className="text-emerald-700 font-semibold">Assigned Class Access Only</strong>
            </div>
          </div>
        </div>

        <div className="p-5 bg-emerald-50/70 border border-emerald-200 rounded-xl text-xs space-y-2">
          <div className="flex items-center space-x-2 text-emerald-900 font-bold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Role-Based Access Enforcement Active</span>
          </div>
          <p className="text-emerald-800 leading-relaxed">
            As a faculty member in {department?.name}, your academic records and grade entry controls are strictly isolated to the classes and subjects explicitly allotted to you. Cross-department or unassigned class modifications are automatically blocked by the institutional security layer.
          </p>
        </div>
      </div>
    );
  }

  // ========================================================
  // TAB 4: MY CLASSES
  // ========================================================
  if (activeTab === 'classes') {
    const filteredClasses = classes.filter((cls) => {
      const yearNum = cls.year || getClassYearDivision(cls.semester).year;
      if (classYearFilter !== 'ALL' && yearNum !== classYearFilter) return false;
      return true;
    });

    return (
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">My Assigned Classes</h3>
            <p className="text-xs text-slate-500">
              Classes are divided into 4: 1st Year, 2nd Year, 3rd Year, and 4th Year
            </p>
          </div>
          <span className="text-xs px-2.5 py-1 bg-slate-100 text-slate-700 font-semibold rounded-lg self-start sm:self-auto">
            {filteredClasses.length} of {classes.length} Classes
          </span>
        </div>

        {/* 4 Class Year Divisions Filter */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 border border-slate-200 rounded-xl overflow-x-auto text-xs">
          <button
            type="button"
            onClick={() => setClassYearFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap transition ${
              classYearFilter === 'ALL'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Classes ({classes.length})
          </button>
          {CLASS_YEAR_DIVISIONS.map((div) => {
            const count = classes.filter(
              (c) => (c.year || getClassYearDivision(c.semester).year) === div.year
            ).length;
            const isSelected = classYearFilter === div.year;
            return (
              <button
                key={div.year}
                type="button"
                onClick={() => setClassYearFilter(div.year)}
                className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap transition flex items-center space-x-1.5 ${
                  isSelected
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                <span>{div.fullLabel}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                    isSelected ? 'bg-indigo-700 text-white' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {filteredClasses.length === 0 ? (
            <div className="col-span-2 p-8 bg-white border border-slate-200 rounded-xl text-center text-xs text-slate-400">
              No assigned classes found in this year division.
            </div>
          ) : (
            filteredClasses.map((cls) => {
              const yearInfo = getClassYearDivision(cls.semester);
              const yearNum = cls.year || yearInfo.year;
              const yearLabel = cls.yearLabel || yearInfo.label;
              const classStudents = students.filter((s) => s.classId === cls.id);
              const myAssignedSubjects = assignments
                .filter((a) => a.classId === cls.id)
                .map((a) => subjects.find((s) => s.id === a.subjectId))
                .filter(Boolean);

              const classAtt = attendance.filter((a) => a.classId === cls.id);
              const classPresent = classAtt.filter((a) => a.status === 'PRESENT').length;
              const classPct =
                classAtt.length > 0 ? Math.round((classPresent / classAtt.length) * 1000) / 10 : 100;

              return (
                <div key={cls.id} className="p-5 bg-white border border-slate-200 rounded-xl shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold px-2.5 py-0.5 bg-indigo-50 text-indigo-800 border border-indigo-200 rounded-md">
                      {yearNum}. {yearLabel} • Sem {cls.semester}
                    </span>
                    <span className="text-xs font-semibold text-slate-600">
                      {classStudents.length} Students Enrolled
                    </span>
                  </div>

                  <div>
                    <h4 className="text-base font-bold text-slate-900">{cls.name}</h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Assigned Subjects:{' '}
                      <strong className="text-slate-700">
                        {myAssignedSubjects.map((s) => s?.name).join(', ') || 'Academic Subject'}
                      </strong>
                    </p>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg flex items-center justify-between text-xs">
                    <div>
                      <span className="text-slate-400 block text-[10px]">Average Attendance</span>
                      <strong className={classPct >= 75 ? 'text-emerald-700' : 'text-rose-600'}>
                        {classPct}%
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">Academic Term</span>
                      <strong className="text-slate-800">{cls.academicYear}</strong>
                    </div>
                  </div>

                  <div className="pt-2 flex items-center space-x-2">
                    <button
                      onClick={() => openMarkModalForClassAndSubject(cls.id, myAssignedSubjects[0]?.id)}
                      className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center space-x-1 shadow-2xs transition"
                    >
                      <CalendarCheck className="w-3.5 h-3.5" />
                      <span>Mark Attendance</span>
                    </button>
                    <button
                      onClick={() => {
                        setStuClassFilter(cls.id);
                        setSelectedStudentId(classStudents[0]?.id || null);
                      }}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-medium flex items-center space-x-1 transition"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>View Students</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  // ========================================================
  // TAB 5: MY SUBJECTS
  // ========================================================
  if (activeTab === 'subjects') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">My Assigned Curriculum Subjects</h3>
            <p className="text-xs text-slate-500">Course curriculum handled by you for the current semester</p>
          </div>
          <span className="text-xs px-2.5 py-1 bg-slate-100 text-slate-700 font-semibold rounded-lg">
            {subjects.length} Subjects
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {subjects.map((sub) => {
            const subAtt = attendance.filter((a) => a.subjectId === sub.id);
            const totalRecordedDates = new Set(subAtt.map((a) => a.date)).size;

            return (
              <div key={sub.id} className="p-5 bg-white border border-slate-200 rounded-xl shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded">
                    {sub.code}
                  </span>
                  <span className="text-xs font-bold text-slate-700">{sub.credits} Credits</span>
                </div>

                <h4 className="text-base font-bold text-slate-900">{sub.name}</h4>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
                  <div>
                    <span className="text-slate-400 block text-[10px]">Curriculum Semester</span>
                    <strong className="text-slate-800">Semester {sub.semester}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Recorded Sessions</span>
                    <strong className="text-slate-800">{totalRecordedDates} Classes Logged</strong>
                  </div>
                </div>

                <div className="pt-2 flex items-center space-x-2">
                  <button
                    onClick={() => openMarkModalForClassAndSubject(undefined, sub.id)}
                    className="flex-1 py-1.5 bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold flex items-center justify-center space-x-1 transition"
                  >
                    <CalendarCheck className="w-3.5 h-3.5" />
                    <span>Take Subject Attendance</span>
                  </button>
                  <button
                    onClick={() => setShowCreateExam(true)}
                    className="px-3 py-1.5 bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-semibold flex items-center space-x-1 transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create Exam</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ========================================================
  // TAB 6: MY STUDENTS
  // ========================================================
  if (activeTab === 'students') {
    return (
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Students in My Assigned Classes</h3>
            <p className="text-xs text-slate-500">Students registered in classes taught by you</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search student or reg no..."
                value={stuSearchText}
                onChange={(e) => setStuSearchText(e.target.value)}
                className="text-xs pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 w-48"
              />
            </div>

            <select
              value={stuClassFilter}
              onChange={(e) => setStuClassFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
            >
              <option value="ALL">All Assigned Classes</option>
              {CLASS_YEAR_DIVISIONS.map((div) => {
                const yrClasses = classes.filter(
                  (c) => (c.year || getClassYearDivision(c.semester).year) === div.year
                );
                if (yrClasses.length === 0) return null;
                return (
                  <optgroup key={div.year} label={div.fullLabel}>
                    {yrClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-xs">
          <table className="min-w-[620px] w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Student Name</th>
                <th className="py-3 px-4">Register Number</th>
                <th className="py-3 px-4">Class</th>
                <th className="py-3 px-4">Semester</th>
                <th className="py-3 px-4 text-center">Attendance Standing</th>
                <th className="py-3 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400 text-xs">
                    No students match your filter criteria.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((s) => {
                  const cls = classes.find((c) => c.id === s.classId);
                  const stuAtt = attendance.filter((a) => a.studentId === s.id);
                  const stuPresent = stuAtt.filter((a) => a.status === 'PRESENT').length;
                  const stuPct =
                    stuAtt.length > 0 ? Math.round((stuPresent / stuAtt.length) * 1000) / 10 : 100;

                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{s.name}</div>
                        <div className="text-[10px] text-slate-400">{s.email}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 font-semibold">
                        {s.registerNumber}
                      </td>
                      <td className="py-3 px-4 text-slate-700">{cls?.name}</td>
                      <td className="py-3 px-4 text-slate-600">Sem {s.semester}</td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            stuPct >= 75
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {stuPct}% {stuPct < 75 && '• Shortage Warning'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => setSelectedStudentId(s.id)}
                          className="inline-flex items-center space-x-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded font-medium transition"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Academic Profile</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {selectedStudentId && (
          <StudentProfileModal
            isOpen={!!selectedStudentId}
            onClose={() => setSelectedStudentId(null)}
            studentId={selectedStudentId}
          />
        )}
      </div>
    );
  }

  // ========================================================
  // TAB 7: ATTENDANCE (College-Wide Attendance System)
  // ========================================================
  if (activeTab === 'attendance' || activeTab === 'student-attendance') {
    return <TeacherAttendanceView />;
  }

  // ========================================================
  // TAB: MY TEACHING ASSIGNMENTS
  // ========================================================
  if (activeTab === 'my-teaching') {
    return (
      <TeachingAssignmentsView
        assignments={teachingAssignments}
        onTakeAttendanceForAssignment={(classId, subjectId) => {
          if (onNavigateTab) {
            onNavigateTab('attendance');
          }
        }}
      />
    );
  }

  // ========================================================
  // TAB: MY CLASS (Class Teacher Exclusive)
  // ========================================================
  if (activeTab === 'my-class') {
    return <MyClassView onNavigateTab={onNavigateTab || (() => {})} />;
  }

  // ========================================================
  // TAB: CLASS ATTENDANCE OVERVIEW (Class Teacher Exclusive)
  // ========================================================
  if (activeTab === 'class-attendance') {
    return <ClassAttendanceOverviewView classId={currentUser?.classTeacherClassId} />;
  }

  // ========================================================
  // TAB: NOTIFICATIONS
  // ========================================================
  if (activeTab === 'notifications') {
    return <TeacherNotificationsView />;
  }

  // ========================================================
  // TAB 8: EXAMS & MARK DISTRIBUTION (Class Teacher Exclusive)
  // ========================================================
  if (activeTab === 'exams' || activeTab === 'marks') {
    if (!currentUser?.isClassTeacher) {
      return (
        <div className="space-y-6">
          <div className="p-8 bg-white border border-rose-200 rounded-2xl shadow-xs text-center max-w-2xl mx-auto">
            <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4 border border-rose-100 shadow-xs">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Academic Marks Entry Restricted</h3>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              <strong>College Academic Policy:</strong> ONLY the officially designated <strong>Class Teacher</strong> has administrative authority to enter, update, correct, or delete student marks for their assigned class batch.
            </p>
            <div className="mt-4 p-3 bg-slate-50 border border-slate-200 rounded-xl text-left text-xs space-y-1.5">
              <div className="flex items-center space-x-2 text-slate-700">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span><strong>Your Role:</strong> Subject Teacher — Authorized for class attendance recording</span>
              </div>
              <div className="flex items-center space-x-2 text-slate-700">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                <span><strong>Marks Status:</strong> Restricted to the Class Teacher (Server-enforced authorization)</span>
              </div>
            </div>
            {onNavigateTab && (
              <button
                onClick={() => onNavigateTab('attendance')}
                className="mt-5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-xs transition"
              >
                Go to Attendance Recording
              </button>
            )}
          </div>

          {/* Test Scenario Card */}
          <TeacherRbacTestScenario onNavigateTab={onNavigateTab} />
        </div>
      );
    }
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Exam Assessments & Mark Distribution</h3>
            <p className="text-xs text-slate-500">
              Configure assessment tests and enter verified marks for students in your assigned subjects
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <select
              value={examClassFilter}
              onChange={(e) => setExamClassFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg focus:outline-none font-medium"
            >
              <option value="ALL">All Classes</option>
              {CLASS_YEAR_DIVISIONS.map((div) => {
                const yrClasses = classes.filter(
                  (c) => (c.year || getClassYearDivision(c.semester).year) === div.year
                );
                if (yrClasses.length === 0) return null;
                return (
                  <optgroup key={div.year} label={div.fullLabel}>
                    {yrClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
            <button
              onClick={() => setShowCreateExam(true)}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-xs transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Assessment</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredExams.map((exam) => {
            const subject = subjects.find((s) => s.id === exam.subjectId);
            const cls = classes.find((c) => c.id === exam.classId);
            const examMarks = marks.filter((m) => m.examId === exam.id);
            const classStudents = students.filter((s) => s.classId === exam.classId);

            const avgMark =
              examMarks.length > 0
                ? Math.round(
                    (examMarks.reduce((acc, m) => acc + m.markObtained, 0) / examMarks.length) * 10,
                  ) / 10
                : 0;

            const highestMark =
              examMarks.length > 0 ? Math.max(...examMarks.map((m) => m.markObtained)) : 0;

            const passCount = examMarks.filter(
              (m) => m.markObtained / exam.maximumMark >= 0.5,
            ).length;
            const passPct =
              examMarks.length > 0 ? Math.round((passCount / examMarks.length) * 100) : 0;

            return (
              <div key={exam.id} className="p-5 bg-white border border-slate-200 rounded-xl shadow-xs space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded">
                      {cls?.name}
                    </span>
                    <h4 className="text-base font-bold text-slate-900 mt-1">{exam.name}</h4>
                    <p className="text-xs text-slate-500">{subject?.name}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-slate-800">Max Marks: {exam.maximumMark}</span>
                    <div className="text-[10px] text-slate-400 font-mono mt-0.5">{exam.examDate}</div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 p-3 bg-slate-50 rounded-lg text-xs">
                  <div>
                    <span className="text-slate-400 block text-[10px]">Evaluated</span>
                    <strong className="text-slate-800">
                      {examMarks.length} / {classStudents.length} Students
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Class Average</span>
                    <strong className="text-indigo-600">
                      {avgMark} / {exam.maximumMark}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Pass Rate</span>
                    <strong className={passPct >= 50 ? 'text-emerald-600' : 'text-rose-600'}>
                      {passPct}% (High: {highestMark})
                    </strong>
                  </div>
                </div>

                {/* Mark Distribution Preview */}
                {examMarks.length > 0 && (
                  <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <div className="bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-600 border-b border-slate-200 flex justify-between">
                      <span>Evaluated Students ({examMarks.length})</span>
                      <span>Marks Obtained</span>
                    </div>
                    <div className="max-h-36 overflow-y-auto divide-y divide-slate-100 text-xs">
                      {examMarks.map((m) => {
                        const s = students.find((stu) => stu.id === m.studentId);
                        const pct = Math.round((m.markObtained / exam.maximumMark) * 100);
                        const isPass = pct >= 50;

                        return (
                          <div key={m.id} className="px-3 py-1.5 flex items-center justify-between">
                            <span className="text-slate-800 font-medium">{s?.name || m.studentId}</span>
                            <div className="flex items-center space-x-2">
                              <span className="font-mono font-bold text-slate-900">
                                {m.markObtained} / {exam.maximumMark}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                                  isPass ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                                }`}
                              >
                                {pct}%
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <button
                  onClick={() => setSelectedExamForMarks(exam)}
                  className="w-full flex items-center justify-center space-x-1.5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold shadow-xs transition"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Enter / Edit Student Marks</span>
                </button>
              </div>
            );
          })}
        </div>

        {showCreateExam && (
          <CreateExamModal
            isOpen={showCreateExam}
            onClose={() => setShowCreateExam(false)}
            classes={classes}
            subjects={subjects}
            departmentId={department?.id || 'dept-cse'}
            onSuccess={loadTeacherData}
          />
        )}

        {selectedExamForMarks && (
          <EnterMarksModal
            isOpen={!!selectedExamForMarks}
            onClose={() => setSelectedExamForMarks(null)}
            exam={selectedExamForMarks}
            onSuccess={loadTeacherData}
          />
        )}
      </div>
    );
  }

  // ========================================================
  // TAB 9: MY ATTENDANCE (Personal Duty Log)
  // ========================================================
  if (activeTab === 'my-attendance') {
    const presentDutyDays = personalAttendance.filter((fa) => fa.status === 'PRESENT').length;
    const dutyCompliance =
      personalAttendance.length > 0
        ? Math.round((presentDutyDays / personalAttendance.length) * 1000) / 10
        : 100;

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">My Faculty Attendance Log</h3>
            <p className="text-xs text-slate-500">Official log of your institutional duty and presence</p>
          </div>
          <div className="flex items-center space-x-2 text-xs">
            <span className="px-2.5 py-1 bg-emerald-50 text-emerald-800 font-bold rounded-lg border border-emerald-200">
              {dutyCompliance}% Duty Compliance
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-xs">
          <table className="min-w-[480px] w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Attendance Status</th>
                <th className="py-3 px-4">Duty Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {personalAttendance.map((fa) => (
                <tr key={fa.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono text-slate-700 font-semibold">{fa.date}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2.5 py-0.5 rounded text-[10px] font-bold ${
                        fa.status === 'PRESENT'
                          ? 'bg-emerald-100 text-emerald-800'
                          : fa.status === 'ABSENT'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {fa.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-500">{fa.remarks || 'Standard Academic Duty'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ========================================================
  // TAB 10: LEAVE APPLICATIONS
  // ========================================================
  if (activeTab === 'leaves') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">My Leave Applications</h3>
            <p className="text-xs text-slate-500">Track and apply for faculty leave</p>
          </div>
          <button
            onClick={() => setShowApplyLeave(true)}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-xs transition"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Apply for Leave</span>
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-xs">
          <table className="min-w-[560px] w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Start Date</th>
                <th className="py-3 px-4">End Date</th>
                <th className="py-3 px-4">Reason</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4">Review Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {leaves.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400 text-xs">
                    No leave applications submitted yet.
                  </td>
                </tr>
              ) : (
                leaves.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-slate-600">{l.startDate}</td>
                    <td className="py-3 px-4 font-mono text-slate-600">{l.endDate}</td>
                    <td className="py-3 px-4 text-slate-700 font-medium">{l.reason}</td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`px-2.5 py-0.5 rounded font-bold text-[10px] ${
                          l.status === 'APPROVED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : l.status === 'REJECTED'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {l.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-500">{l.reviewRemarks || 'Under Review by HOD / Principal'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {showApplyLeave && (
          <ApplyLeaveModal
            isOpen={showApplyLeave}
            onClose={() => setShowApplyLeave(false)}
            onSuccess={loadTeacherData}
          />
        )}
      </div>
    );
  }

  // CREDENTIALS / CLASS PASSWORDS TAB
  if (activeTab === 'credentials') {
    return <CredentialManagementView />;
  }

  // RBAC TEST SCENARIO DEDICATED TAB
  if (activeTab === 'rbac-test' || activeTab === 'test-scenario') {
    return (
      <div className="space-y-6">
        <TeacherRbacTestScenario onNavigateTab={onNavigateTab} />
      </div>
    );
  }

  return null;
};
