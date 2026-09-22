import React, { useState, useEffect } from 'react';
import { api } from '../lib/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import {
  DepartmentOverviewStats,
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
  RosterChangeRequest,
  CLASS_YEAR_DIVISIONS,
  getClassYearDivision,
} from '../types.ts';
import {
  Users,
  GraduationCap,
  CalendarCheck,
  Award,
  Clock,
  Plus,
  Eye,
  ShieldAlert,
  BookOpen,
  FileText,
  UserCheck,
  UserPlus,
  UserMinus,
  ShieldCheck,
} from 'lucide-react';
import {
  MarkAttendanceModal,
  MarkFacultyAttendanceModal,
  StudentProfileModal,
  TeacherProfileModal,
  CreateExamModal,
  ApplyLeaveModal,
} from './Modals.tsx';
import { AttendanceTrendChart } from './AttendanceTrendChart.tsx';
import { RosterManagementModal, RosterModalMode } from './RosterManagementModal.tsx';
import { RosterRequestsView } from './RosterRequestsView.tsx';
import { CredentialManagementView } from './CredentialManagementView.tsx';

interface HodDashboardProps {
  activeTab: string;
}

export const HodDashboard: React.FC<HodDashboardProps> = ({ activeTab }) => {
  const { currentUser } = useAuth();
  const deptId = currentUser?.departmentId || 'dept-cse';

  const [department, setDepartment] = useState<Department | null>(null);
  const [overview, setOverview] = useState<DepartmentOverviewStats | null>(null);
  const [allFaculty, setAllFaculty] = useState<Faculty[]>([]);
  const [teachers, setTeachers] = useState<Faculty[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<ClassSection[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [facultyAttendance, setFacultyAttendance] = useState<FacultyAttendanceRecord[]>([]);
  const [exams, setExams] = useState<ExamAssessment[]>([]);
  const [marks, setMarks] = useState<MarkResult[]>([]);
  const [leaves, setLeaves] = useState<FacultyLeaveApplication[]>([]);
  const [assignments, setAssignments] = useState<FacultyAssignment[]>([]);
  const [classYearFilter, setClassYearFilter] = useState<number | 'ALL'>('ALL');
  const [loading, setLoading] = useState(true);

  // Leave sub-tab filter
  const [leaveTabFilter, setLeaveTabFilter] = useState<'all' | 'requests' | 'my-leaves'>('all');

  // Modals state
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [selectedTeacherId, setSelectedTeacherId] = useState<string | null>(null);
  const [showMarkStudentAtt, setShowMarkStudentAtt] = useState(false);
  const [targetClassId, setTargetClassId] = useState<string | undefined>(undefined);
  const [targetSubjectId, setTargetSubjectId] = useState<string | undefined>(undefined);
  const [showMarkFacAtt, setShowMarkFacAtt] = useState(false);
  const [showCreateExam, setShowCreateExam] = useState(false);
  const [showApplyLeave, setShowApplyLeave] = useState(false);

  // Roster Management Modal state
  const [rosterRequests, setRosterRequests] = useState<RosterChangeRequest[]>([]);
  const [rosterModalMode, setRosterModalMode] = useState<RosterModalMode | null>(null);
  const [targetStudentForTerm, setTargetStudentForTerm] = useState<Student | null>(null);
  const [targetTeacherForTerm, setTargetTeacherForTerm] = useState<Faculty | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [
        deptRes,
        ovRes,
        facRes,
        stuRes,
        clsRes,
        subRes,
        attRes,
        facAttRes,
        exRes,
        mkRes,
        lvRes,
        asgRes,
        rosterRes,
      ] = await Promise.all([
        api.getDepartment(deptId),
        api.getDepartmentOverview(deptId),
        api.getFaculty(),
        api.getStudents(),
        api.getClasses(),
        api.getSubjects(),
        api.getStudentAttendance(),
        api.getFacultyAttendance(),
        api.getExams(),
        api.getMarks(),
        api.getLeaves(),
        api.getAssignments(),
        api.getRosterRequests({ departmentId: deptId }),
      ]);

      setDepartment(deptRes?.department || null);
      setOverview(ovRes?.stats || null);
      const facultyList = facRes?.faculty || [];
      setAllFaculty(facultyList);
      setTeachers(facultyList.filter((f) => f.position === 'TEACHER'));
      setStudents(stuRes?.students || []);
      setClasses(clsRes?.classes || []);
      setSubjects(subRes?.subjects || []);
      setAttendance(attRes?.attendance || []);
      setFacultyAttendance(facAttRes?.facultyAttendance || []);
      setExams(exRes?.exams || []);
      setMarks(mkRes?.marks || []);
      setLeaves(lvRes?.leaves || []);
      setAssignments(asgRes?.assignments || []);
      setRosterRequests(rosterRes?.requests || []);
    } catch (err) {
      console.error('Failed to load HOD data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [deptId]);

  const handleReviewLeave = async (leaveId: string, status: 'APPROVED' | 'REJECTED') => {
    try {
      await api.reviewLeave(leaveId, { status, remarks: `Reviewed by HOD (${status})` });
      loadData();
    } catch (e) {
      console.error('Failed to review leave application', e);
    }
  };

  const handleOpenMarkAttendance = (clsId?: string, subId?: string) => {
    setTargetClassId(clsId);
    setTargetSubjectId(subId);
    setShowMarkStudentAtt(true);
  };

  // Identify HOD's own teaching assignments and applications
  const myFacultyId = currentUser?.facultyId;
  const myTeachingAssignments = assignments.filter((a) => a.facultyId === myFacultyId);
  const myLeaves = leaves.filter((l) => l.facultyId === myFacultyId);
  const facultyLeaveRequests = leaves.filter((l) => l.facultyId !== myFacultyId);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-500 text-xs">
        Loading Departmental Registry for {department?.name || 'Department'}...
      </div>
    );
  }

  // Render tab content
  const renderTabContent = () => {
    // 1. OVERVIEW TAB
    if (activeTab === 'overview') {
      return (
        <div className="space-y-6">
          {/* Department Banner & Dual Role Header */}
          <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-xs font-mono font-bold px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-200 rounded">
                  {department?.code}
                </span>
                <h2 className="text-lg font-bold text-slate-900">{department?.name}</h2>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Head of Department & Active Faculty: <span className="font-semibold text-slate-800">{currentUser?.name}</span> • Location: {department?.location}
              </p>
            </div>
            <div className="flex items-center space-x-2 text-xs text-amber-800 bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-200">
              <ShieldAlert className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <span>Scope: {department?.code} Dept Records & Course Teaching</span>
            </div>
          </div>

          {/* Quick Actions Bar for Teaching & Administration */}
          <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Quick Faculty & Administrative Actions</span>
              <span className="text-[11px] text-slate-400">Available across all active sessions</span>
            </div>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                id="btn-quick-mark-attendance"
                onClick={() => handleOpenMarkAttendance()}
                className="flex items-center space-x-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-xs transition"
              >
                <CalendarCheck className="w-3.5 h-3.5" />
                <span>Mark Student Attendance</span>
              </button>

              <button
                id="btn-quick-apply-leave"
                onClick={() => setShowApplyLeave(true)}
                className="flex items-center space-x-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-xs transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Apply for Faculty Leave</span>
              </button>

              <button
                onClick={() => setShowMarkFacAtt(true)}
                className="flex items-center space-x-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-semibold shadow-xs transition"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Mark Faculty Attendance</span>
              </button>

              <button
                onClick={() => setShowCreateExam(true)}
                className="flex items-center space-x-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-lg text-xs font-semibold transition"
              >
                <Award className="w-3.5 h-3.5 text-slate-600" />
                <span>Create Exam Assessment</span>
              </button>
            </div>
          </div>

          {/* HOD Teaching Responsibilities (HOD as Teacher) */}
          <div className="p-5 bg-gradient-to-r from-indigo-50/70 to-sky-50/50 border border-indigo-200/80 rounded-xl shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <div className="p-2 bg-indigo-600 text-white rounded-lg">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    My Teaching Responsibilities (HOD Course Assignments)
                  </h3>
                  <p className="text-xs text-slate-600">
                    As an active teaching faculty member, you have direct classroom duties and attend to student attendance
                  </p>
                </div>
              </div>
              <button
                onClick={() => handleOpenMarkAttendance()}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-xs transition"
              >
                <CalendarCheck className="w-3.5 h-3.5" />
                <span>Mark Classroom Attendance</span>
              </button>
            </div>

            {myTeachingAssignments.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-1">
                {myTeachingAssignments.map((asg) => {
                  const sub = subjects.find((s) => s.id === asg.subjectId);
                  const cls = classes.find((c) => c.id === asg.classId);
                  const enrolledCount = students.filter((s) => s.classId === asg.classId).length;

                  return (
                    <div
                      key={asg.id}
                      className="p-4 bg-white border border-indigo-100 rounded-xl shadow-2xs flex flex-col justify-between space-y-3"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded">
                            {sub?.code}
                          </span>
                          <span className="text-[10px] text-slate-500 font-medium">Sem {cls?.semester}</span>
                        </div>
                        <h4 className="text-xs font-bold text-slate-900 mt-2 line-clamp-1">{sub?.name}</h4>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          Class: <strong className="text-slate-800">{cls?.name}</strong> (Section {cls?.section})
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Enrolled: {enrolledCount} Students
                        </p>
                      </div>

                      <button
                        onClick={() => handleOpenMarkAttendance(asg.classId, asg.subjectId)}
                        className="w-full flex items-center justify-center space-x-1.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-xs font-semibold transition"
                      >
                        <CalendarCheck className="w-3.5 h-3.5" />
                        <span>Mark Session Attendance</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-3 bg-white border border-indigo-100 rounded-lg text-xs text-slate-600 flex items-center justify-between">
                <span>You can mark student attendance for any class in the {department?.code} department.</span>
                <button
                  onClick={() => handleOpenMarkAttendance()}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  Select Class & Mark &rarr;
                </button>
              </div>
            )}
          </div>

          {/* Stats Row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Dept Teachers</span>
                <Users className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-extrabold text-slate-900 mt-2">
                {overview?.totalTeachers || teachers.length}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Teaching faculty in dept</p>
            </div>

            <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Dept Students</span>
                <GraduationCap className="w-4 h-4 text-sky-600" />
              </div>
              <div className="text-2xl font-extrabold text-slate-900 mt-2">
                {overview?.totalStudents || students.length}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Enrolled departmental students</p>
            </div>

            <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Student Attendance</span>
                <CalendarCheck className="w-4 h-4 text-indigo-600" />
              </div>
              <div className="text-2xl font-extrabold text-indigo-600 mt-2">
                {overview?.averageStudentAttendancePercentage}%
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Departmental average</p>
            </div>

            <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Faculty Attendance</span>
                <CalendarCheck className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-2xl font-extrabold text-amber-600 mt-2">
                {overview?.averageFacultyAttendancePercentage}%
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Departmental faculty average</p>
            </div>
          </div>

          {/* Department Attendance Trends (Recharts) */}
          <AttendanceTrendChart
            departmentId={deptId}
            departmentName={department?.name}
            title={`Attendance Trends: ${department?.name || 'Department'}`}
            subtitle={`Departmental comparison of Student Attendance vs. Faculty Attendance over time`}
          />

          {/* Department Personnel Governance & Roster Changes */}
          <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center space-x-2">
                  <ShieldCheck className="w-4 h-4 text-indigo-600" />
                  <span>Department Personnel Management ({department?.code})</span>
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Apply for student enrollment / termination and faculty appointment / termination. Enacted upon Principal approval.
                </p>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => {
                    setTargetStudentForTerm(null);
                    setRosterModalMode('ADD_STUDENT');
                  }}
                  className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Apply: Add Student</span>
                </button>
                <button
                  onClick={() => {
                    setTargetTeacherForTerm(null);
                    setRosterModalMode('ADD_TEACHER');
                  }}
                  className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Apply: Add Faculty</span>
                </button>
              </div>
            </div>

            {/* Quick Status Bar */}
            <div className="grid grid-cols-3 gap-3 pt-3">
              <div className="p-3 bg-slate-50 rounded-lg text-center">
                <span className="text-xs text-slate-500 font-medium">Total Applications</span>
                <div className="text-lg font-bold text-slate-900 mt-0.5">{rosterRequests.length}</div>
              </div>
              <div className="p-3 bg-amber-50 rounded-lg text-center">
                <span className="text-xs text-amber-700 font-medium">Pending Principal Review</span>
                <div className="text-lg font-bold text-amber-800 mt-0.5">
                  {rosterRequests.filter((r) => r.status === 'PENDING').length}
                </div>
              </div>
              <div className="p-3 bg-emerald-50 rounded-lg text-center">
                <span className="text-xs text-emerald-700 font-medium">Approved & Executed</span>
                <div className="text-lg font-bold text-emerald-800 mt-0.5">
                  {rosterRequests.filter((r) => r.status === 'APPROVED').length}
                </div>
              </div>
            </div>
          </div>

          {/* Pending Departmental Faculty Leaves for Approval */}
          {facultyLeaveRequests.filter((l) => l.status === 'PENDING').length > 0 && (
            <div className="p-5 bg-amber-50/50 border border-amber-200 rounded-xl">
              <h4 className="text-xs font-bold uppercase tracking-wider text-amber-900 mb-3 flex items-center space-x-2">
                <Clock className="w-4 h-4 text-amber-700" />
                <span>
                  Department Faculty Leave Requests ({facultyLeaveRequests.filter((l) => l.status === 'PENDING').length})
                </span>
              </h4>
              <div className="space-y-2">
                {facultyLeaveRequests
                  .filter((l) => l.status === 'PENDING')
                  .map((leave) => {
                    const fac = allFaculty.find((f) => f.id === leave.facultyId) || teachers.find((f) => f.id === leave.facultyId);
                    return (
                      <div
                        key={leave.id}
                        className="p-3 bg-white border border-amber-200 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <div className="font-bold text-slate-900">{fac?.name || 'Department Faculty'}</div>
                          <p className="text-slate-600 text-[11px] mt-0.5">
                            Dates: {leave.startDate} to {leave.endDate} • Reason: "{leave.reason}"
                          </p>
                        </div>
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => handleReviewLeave(leave.id, 'APPROVED')}
                            className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-medium shadow-xs"
                          >
                            Approve Leave
                          </button>
                          <button
                            onClick={() => handleReviewLeave(leave.id, 'REJECTED')}
                            className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded font-medium shadow-xs"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* My Leave Applications Status (HOD's submitted leaves) */}
          {myLeaves.length > 0 && (
            <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center space-x-2">
                  <FileText className="w-4 h-4 text-slate-600" />
                  <span>My Faculty Leave Applications ({myLeaves.length})</span>
                </h4>
                <button
                  onClick={() => setShowApplyLeave(true)}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  + Apply New Leave
                </button>
              </div>
              <div className="space-y-2">
                {myLeaves.slice(0, 3).map((l) => (
                  <div
                    key={l.id}
                    className="p-3 bg-white border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">
                        {l.startDate} to {l.endDate}
                      </div>
                      <p className="text-slate-500 text-[11px] mt-0.5">Reason: "{l.reason}"</p>
                      {l.reviewRemarks && (
                        <p className="text-[10px] text-slate-400 mt-0.5">Principal Remark: {l.reviewRemarks}</p>
                      )}
                    </div>
                    <div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          l.status === 'APPROVED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : l.status === 'REJECTED'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {l.status === 'PENDING' ? 'Under Review by Principal' : l.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }

    // 2. TEACHERS TAB
    if (activeTab === 'teachers') {
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {department?.code} Department Teaching Faculty
              </h3>
              <p className="text-xs text-slate-500">
                Teaching staff assigned to {department?.name}
              </p>
            </div>
            <button
              onClick={() => {
                setTargetTeacherForTerm(null);
                setRosterModalMode('ADD_TEACHER');
              }}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition shadow-xs"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Apply: Add Faculty</span>
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-xs">
            <table className="min-w-[620px] w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Teacher Name</th>
                  <th className="py-3 px-4">Emp. ID</th>
                  <th className="py-3 px-4">Designation</th>
                  <th className="py-3 px-4">Qualification</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Phone</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {teachers.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-bold text-slate-900">{t.name}</td>
                    <td className="py-3 px-4 font-mono text-slate-500">{t.employeeId}</td>
                    <td className="py-3 px-4 text-slate-700">{t.designation}</td>
                    <td className="py-3 px-4 text-slate-600">{t.qualification}</td>
                    <td className="py-3 px-4 text-slate-500">{t.email}</td>
                    <td className="py-3 px-4 text-slate-500">{t.phone}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end space-x-1.5">
                        <button
                          onClick={() => setSelectedTeacherId(t.id)}
                          className="inline-flex items-center space-x-1 px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold rounded transition"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View Portfolio</span>
                        </button>
                        {t.facultyPosition !== 'HOD' && (
                          <button
                            onClick={() => {
                              setTargetTeacherForTerm(t);
                              setRosterModalMode('TERMINATE_TEACHER');
                            }}
                            className="inline-flex items-center space-x-1 px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold rounded transition"
                            title="Apply to Principal for termination"
                          >
                            <UserMinus className="w-3 h-3" />
                            <span>Apply Termination</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    // 3. STUDENTS TAB
    if (activeTab === 'students') {
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {department?.code} Department Students
              </h3>
              <p className="text-xs text-slate-500">
                Undergraduate students registered in {department?.name}
              </p>
            </div>
            <button
              onClick={() => {
                setTargetStudentForTerm(null);
                setRosterModalMode('ADD_STUDENT');
              }}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition shadow-xs"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Apply: Add Student</span>
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-xs">
            <table className="min-w-[600px] w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4">Register Number</th>
                  <th className="py-3 px-4">Class / Section</th>
                  <th className="py-3 px-4">Semester</th>
                  <th className="py-3 px-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((s) => {
                  const cls = classes.find((c) => c.id === s.classId);
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-bold text-slate-900">{s.name}</td>
                      <td className="py-3 px-4 font-mono text-slate-500">{s.registerNumber}</td>
                      <td className="py-3 px-4 text-slate-700">{cls?.name}</td>
                      <td className="py-3 px-4 text-slate-600">Sem {s.semester}</td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center space-x-1.5">
                          <button
                            onClick={() => setSelectedStudentId(s.id)}
                            className="inline-flex items-center space-x-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded font-medium transition"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Profile</span>
                          </button>
                          <button
                            onClick={() => {
                              setTargetStudentForTerm(s);
                              setRosterModalMode('TERMINATE_STUDENT');
                            }}
                            className="inline-flex items-center space-x-1 px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded font-medium transition"
                            title="Apply to Principal for termination"
                          >
                            <UserMinus className="w-3.5 h-3.5" />
                            <span>Apply Termination</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    // 4. CLASSES TAB
    if (activeTab === 'classes') {
      const filteredClasses = classes.filter((cls) => {
        const yearNum = cls.year || getClassYearDivision(cls.semester).year;
        if (classYearFilter !== 'ALL' && yearNum !== classYearFilter) return false;
        return true;
      });

      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {department?.code} Classes & Sections
              </h3>
              <p className="text-xs text-slate-500">
                Classes divided into 4: 1st Year, 2nd Year, 3rd Year, and 4th Year
              </p>
            </div>
            <button
              onClick={() => handleOpenMarkAttendance()}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-xs transition"
            >
              <CalendarCheck className="w-3.5 h-3.5" />
              <span>Mark Class Attendance</span>
            </button>
          </div>

          {/* 4 Academic Year Filter Pills */}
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
              All Years ({classes.length})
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

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {filteredClasses.length === 0 ? (
              <div className="col-span-3 p-8 bg-white border border-slate-200 rounded-xl text-center text-xs text-slate-400">
                No classes found in this year division.
              </div>
            ) : (
              filteredClasses.map((cls) => {
                const yearInfo = getClassYearDivision(cls.semester);
                const yearNum = cls.year || yearInfo.year;
                const yearLabel = cls.yearLabel || yearInfo.label;
                const clsStudents = students.filter((s) => s.classId === cls.id);
                const isTaughtByMe = myTeachingAssignments.some((a) => a.classId === cls.id);

                return (
                  <div key={cls.id} className="p-5 bg-white border border-slate-200 rounded-xl shadow-xs space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold px-2 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded">
                        {yearNum}. {yearLabel} • Sem {cls.semester}
                      </span>
                      <div className="flex items-center space-x-1.5">
                        {isTaughtByMe && (
                          <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded">
                            Your Class
                          </span>
                        )}
                        <span className="text-xs text-slate-500 font-medium">Sec {cls.section}</span>
                      </div>
                    </div>
                    <h4 className="text-base font-bold text-slate-900">{cls.name}</h4>
                    <div className="pt-2 border-t border-slate-100 text-xs text-slate-600 flex justify-between">
                      <span>Enrolled Students:</span>
                      <strong className="text-slate-900">{clsStudents.length} Students</strong>
                    </div>

                    <button
                      onClick={() => handleOpenMarkAttendance(cls.id)}
                      className="w-full flex items-center justify-center space-x-1.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-xs font-semibold transition"
                    >
                      <CalendarCheck className="w-3.5 h-3.5" />
                      <span>Mark Attendance</span>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      );
    }

    // 5. SUBJECTS TAB
    if (activeTab === 'subjects') {
      return (
        <div className="space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">{department?.code} Curriculum Subjects</h3>
            <p className="text-xs text-slate-500">Courses taught within this department</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Subject Code</th>
                  <th className="py-3 px-4">Subject Name</th>
                  <th className="py-3 px-4">Semester</th>
                  <th className="py-3 px-4 text-right">Academic Credits</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subjects.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-bold text-indigo-600">{sub.code}</td>
                    <td className="py-3 px-4 font-bold text-slate-900">{sub.name}</td>
                    <td className="py-3 px-4 text-slate-600">Semester {sub.semester}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-800">{sub.credits} Credits</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    // 6. STUDENT ATTENDANCE TAB
    if (activeTab === 'student-attendance') {
      return (
        <div className="space-y-4">
          {/* Visual Attendance Trend Line */}
          <AttendanceTrendChart
            departmentId={deptId}
            departmentName={department?.name}
            title={`Attendance Percentage Trends (${department?.code})`}
            subtitle={`Daily time-series of student and faculty attendance records for ${department?.name}`}
          />

          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {department?.code} Student Attendance Registry
              </h3>
              <p className="text-xs text-slate-500">Department attendance sessions</p>
            </div>
            <button
              id="btn-mark-student-attendance"
              onClick={() => handleOpenMarkAttendance()}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-xs transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Mark Student Attendance</span>
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-xs">
            <table className="min-w-[600px] w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Class</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Recorded By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attendance.map((rec) => {
                  const stu = students.find((s) => s.id === rec.studentId);
                  const cls = classes.find((c) => c.id === rec.classId);
                  const sub = subjects.find((s) => s.id === rec.subjectId);
                  const markedByFac = allFaculty.find((f) => f.id === rec.markedByFacultyId);
                  const isMarkedByMe = rec.markedByFacultyId === myFacultyId;

                  return (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-slate-600">{rec.date}</td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{stu?.name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{stu?.registerNumber}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-700">{cls?.name}</td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-slate-800">{sub?.code}</span> - {sub?.name}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            rec.status === 'PRESENT'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {rec.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {isMarkedByMe ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-semibold text-[10px]">
                            You (HOD)
                          </span>
                        ) : (
                          <span className="text-slate-600 text-[11px]">{markedByFac?.name || 'Faculty Member'}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    // 7. FACULTY ATTENDANCE TAB
    if (activeTab === 'faculty-attendance') {
      return (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {department?.code} Faculty Attendance Registry
              </h3>
              <p className="text-xs text-slate-500">Record and track attendance for department teachers</p>
            </div>
            <button
              onClick={() => setShowMarkFacAtt(true)}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-xs transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Mark Faculty Attendance</span>
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-xs">
            <table className="min-w-[600px] w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Teacher Name</th>
                  <th className="py-3 px-4">Designation</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {facultyAttendance.map((fa) => {
                  const teacher = teachers.find((t) => t.id === fa.facultyId);
                  return (
                    <tr key={fa.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-slate-600">{fa.date}</td>
                      <td className="py-3 px-4 font-bold text-slate-900">{teacher?.name}</td>
                      <td className="py-3 px-4 text-slate-600">{teacher?.designation}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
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
                      <td className="py-3 px-4 text-slate-500">{fa.remarks || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    // 8. EXAMS & RESULTS TAB
    if (activeTab === 'exams') {
      return (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {department?.code} Exam Assessments & Results
              </h3>
              <p className="text-xs text-slate-500">Department exams and student mark distributions</p>
            </div>
            <button
              onClick={() => setShowCreateExam(true)}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-xs transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Assessment</span>
            </button>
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
                <div key={exam.id} className="p-5 bg-white border border-slate-200 rounded-xl shadow-xs space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded">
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

                  <div className="p-3 bg-slate-50 rounded-lg grid grid-cols-2 gap-2 text-center text-xs">
                    <div>
                      <div className="text-[10px] text-slate-400">Evaluated</div>
                      <div className="font-bold text-slate-800">{examMarks.length} Students</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">Class Average</div>
                      <div className="font-bold text-indigo-600">
                        {avgMark} / {exam.maximumMark}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    // 9. LEAVE APPLICATIONS TAB
    if (activeTab === 'leaves') {
      const displayLeaves =
        leaveTabFilter === 'requests'
          ? facultyLeaveRequests
          : leaveTabFilter === 'my-leaves'
          ? myLeaves
          : leaves;

      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {department?.code} Faculty Leave Management
              </h3>
              <p className="text-xs text-slate-500">
                Submit faculty leave requests to Principal and review department teachers' leave applications
              </p>
            </div>
            <button
              id="btn-apply-leave"
              onClick={() => setShowApplyLeave(true)}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-xs transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Apply for Faculty Leave</span>
            </button>
          </div>

          {/* Sub-navigation Filters */}
          <div className="flex items-center space-x-2 border-b border-slate-200 pb-2">
            <button
              onClick={() => setLeaveTabFilter('all')}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition ${
                leaveTabFilter === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              All Applications ({leaves.length})
            </button>
            <button
              onClick={() => setLeaveTabFilter('requests')}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition ${
                leaveTabFilter === 'requests'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              Teacher Requests to Review ({facultyLeaveRequests.length})
            </button>
            <button
              onClick={() => setLeaveTabFilter('my-leaves')}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition ${
                leaveTabFilter === 'my-leaves'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              My Leave Applications ({myLeaves.length})
            </button>
          </div>

          {/* Leaves Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-xs">
            <table className="min-w-[600px] w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Faculty Member</th>
                  <th className="py-3 px-4">Dates</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-center">Action / Reviewer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayLeaves.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      No leave applications found for this filter.
                    </td>
                  </tr>
                ) : (
                  displayLeaves.map((l) => {
                    const fac = allFaculty.find((f) => f.id === l.facultyId) || teachers.find((f) => f.id === l.facultyId);
                    const isSelf = l.facultyId === myFacultyId;

                    return (
                      <tr key={l.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">
                            {fac?.name || (isSelf ? currentUser?.name : 'Faculty Member')}
                          </div>
                          {isSelf && (
                            <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded">
                              Your Application (HOD)
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-600">
                          {l.startDate} to {l.endDate}
                        </td>
                        <td className="py-3 px-4 text-slate-700">{l.reason}</td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                              l.status === 'APPROVED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : l.status === 'REJECTED'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {l.status === 'PENDING' && isSelf ? 'Pending Principal Approval' : l.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          {isSelf ? (
                            <span className="text-[11px] text-slate-500 italic">
                              {l.status === 'PENDING'
                                ? 'Awaiting Principal Review'
                                : l.reviewRemarks || 'Reviewed by Principal'}
                            </span>
                          ) : l.status === 'PENDING' ? (
                            <div className="flex items-center justify-center space-x-1.5">
                              <button
                                onClick={() => handleReviewLeave(l.id, 'APPROVED')}
                                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-medium"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => handleReviewLeave(l.id, 'REJECTED')}
                                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded font-medium"
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">Decided</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    // CREDENTIALS TAB
    if (activeTab === 'credentials') {
      return <CredentialManagementView />;
    }

    // 7. ROSTER REQUESTS TAB (Personnel Requests)
    if (activeTab === 'roster-requests') {
      return (
        <RosterRequestsView
          currentUser={currentUser!}
          departments={department ? [department] : []}
          classes={classes}
          onDataChanged={loadData}
        />
      );
    }

    return null;
  };

  return (
    <div className="space-y-6">
      {renderTabContent()}

      {/* Global Modals Accessible to HOD Across All Tabs */}
      {showMarkStudentAtt && (
        <MarkAttendanceModal
          isOpen={showMarkStudentAtt}
          onClose={() => {
            setShowMarkStudentAtt(false);
            setTargetClassId(undefined);
            setTargetSubjectId(undefined);
          }}
          classes={classes}
          subjects={subjects}
          defaultClassId={targetClassId}
          defaultSubjectId={targetSubjectId}
          onSuccess={loadData}
        />
      )}

      {showApplyLeave && (
        <ApplyLeaveModal
          isOpen={showApplyLeave}
          onClose={() => setShowApplyLeave(false)}
          subtitle="Application submitted directly to College Principal for administrative review"
          onSuccess={loadData}
        />
      )}

      {showMarkFacAtt && (
        <MarkFacultyAttendanceModal
          isOpen={showMarkFacAtt}
          onClose={() => setShowMarkFacAtt(false)}
          facultyList={teachers}
          onSuccess={loadData}
        />
      )}

      {showCreateExam && (
        <CreateExamModal
          isOpen={showCreateExam}
          onClose={() => setShowCreateExam(false)}
          classes={classes}
          subjects={subjects}
          departmentId={deptId}
          onSuccess={loadData}
        />
      )}

      {selectedStudentId && (
        <StudentProfileModal
          isOpen={!!selectedStudentId}
          onClose={() => setSelectedStudentId(null)}
          studentId={selectedStudentId}
        />
      )}

      {selectedTeacherId && (
        <TeacherProfileModal
          isOpen={!!selectedTeacherId}
          onClose={() => setSelectedTeacherId(null)}
          facultyId={selectedTeacherId}
        />
      )}

      {rosterModalMode && (
        <RosterManagementModal
          isOpen={true}
          mode={rosterModalMode}
          currentUser={currentUser!}
          departments={department ? [department] : []}
          classes={classes}
          targetStudent={targetStudentForTerm}
          targetTeacher={targetTeacherForTerm}
          onClose={() => {
            setRosterModalMode(null);
            setTargetStudentForTerm(null);
            setTargetTeacherForTerm(null);
          }}
          onSuccess={loadData}
        />
      )}
    </div>
  );
};
