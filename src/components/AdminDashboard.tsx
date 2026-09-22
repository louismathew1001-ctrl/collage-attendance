import React, { useState, useEffect } from 'react';
import { api } from '../lib/api.ts';
import {
  CollegeOverviewStats,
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
  RosterChangeRequest,
} from '../types.ts';
import {
  Building2,
  Users,
  GraduationCap,
  CalendarCheck,
  Award,
  Clock,
  Plus,
  Eye,
  Search,
  UserPlus,
  UserMinus,
  ShieldCheck,
  Trash2,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import {
  MarkFacultyAttendanceModal,
  StudentProfileModal,
  TeacherProfileModal,
} from './Modals.tsx';
import { DepartmentDetailsView } from './DepartmentDetailsView.tsx';
import { AttendanceTrendChart } from './AttendanceTrendChart.tsx';
import { RosterManagementModal, RosterModalMode } from './RosterManagementModal.tsx';
import { RosterRequestsView } from './RosterRequestsView.tsx';
import { CredentialManagementView } from './CredentialManagementView.tsx';

interface AdminDashboardProps {
  activeTab: string;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ activeTab }) => {
  const { currentUser } = useAuth();
  const [overview, setOverview] = useState<CollegeOverviewStats | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [faculty, setFaculty] = useState<Faculty[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<ClassSection[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [facultyAttendance, setFacultyAttendance] = useState<FacultyAttendanceRecord[]>([]);
  const [exams, setExams] = useState<ExamAssessment[]>([]);
  const [marks, setMarks] = useState<MarkResult[]>([]);
  const [leaves, setLeaves] = useState<FacultyLeaveApplication[]>([]);
  const [rosterRequests, setRosterRequests] = useState<RosterChangeRequest[]>([]);
  const [loading, setLoading] = useState(true);

  // Department Drilldown & Modals
  const [selectedDepartment, setSelectedDepartment] = useState<Department | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [selectedTeacherId, setSelectedTeacherId] = useState<string | null>(null);
  const [showFacultyAttModal, setShowFacultyAttModal] = useState(false);

  // Roster modal states
  const [rosterModalMode, setRosterModalMode] = useState<RosterModalMode | null>(null);
  const [targetStudentForTerm, setTargetStudentForTerm] = useState<Student | null>(null);
  const [targetTeacherForTerm, setTargetTeacherForTerm] = useState<Faculty | null>(null);

  // Filters
  const [deptFilter, setDeptFilter] = useState('');
  const [studentYearFilter, setStudentYearFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // College Database Management
  const [dbActionLoading, setDbActionLoading] = useState(false);
  const [dbMessage, setDbMessage] = useState<string | null>(null);

  const handleEmptyCollege = async () => {
    if (!window.confirm('Empty out the entire college? Total students and teachers will be set to 0.')) return;
    setDbActionLoading(true);
    setDbMessage(null);
    try {
      await api.emptyDatabase();
      setDbMessage('College registry successfully emptied (Total students: 0, Total faculty: 0).');
      await loadAllData();
    } catch (e: any) {
      setDbMessage(e?.message || 'Failed to empty database');
    } finally {
      setDbActionLoading(false);
    }
  };

  const handlePopulateSample = async () => {
    setDbActionLoading(true);
    setDbMessage(null);
    try {
      await api.populateSampleDatabase();
      setDbMessage('Sample college dataset loaded: 3,000 students and 100 faculty across 10 departments.');
      await loadAllData();
    } catch (e: any) {
      setDbMessage(e?.message || 'Failed to populate database');
    } finally {
      setDbActionLoading(false);
    }
  };

  const loadAllData = async () => {
    setLoading(true);
    try {
      const [
        ovRes,
        deptRes,
        facRes,
        stuRes,
        clsRes,
        subRes,
        attRes,
        facAttRes,
        exRes,
        mkRes,
        lvRes,
        rosterRes,
      ] = await Promise.all([
        api.getCollegeOverview(),
        api.getDepartments(),
        api.getFaculty(),
        api.getStudents(),
        api.getClasses(),
        api.getSubjects(),
        api.getStudentAttendance(),
        api.getFacultyAttendance(),
        api.getExams(),
        api.getMarks(),
        api.getLeaves(),
        api.getRosterRequests(),
      ]);

      setOverview(ovRes?.stats || null);
      setDepartments(deptRes?.departments || []);
      setFaculty(facRes?.faculty || []);
      setStudents(stuRes?.students || []);
      setClasses(clsRes?.classes || []);
      setSubjects(subRes?.subjects || []);
      setAttendance(attRes?.attendance || []);
      setFacultyAttendance(facAttRes?.facultyAttendance || []);
      setExams(exRes?.exams || []);
      setMarks(mkRes?.marks || []);
      setLeaves(lvRes?.leaves || []);
      setRosterRequests(rosterRes?.requests || []);
    } catch (e) {
      console.error('Failed loading Principal admin data', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  const handleReviewLeave = async (leaveId: string, status: 'APPROVED' | 'REJECTED') => {
    try {
      await api.reviewLeave(leaveId, { status, remarks: `Reviewed by Principal (${status})` });
      loadAllData();
    } catch (e) {
      console.error(e);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-500 text-xs">
        Loading College-wide registry records...
      </div>
    );
  }

  // If a department is clicked, drill down to its comprehensive details view
  if (selectedDepartment) {
    return (
      <DepartmentDetailsView
        department={selectedDepartment}
        onBack={() => setSelectedDepartment(null)}
      />
    );
  }

  const renderTabContent = () => {
    // OVERVIEW TAB
    if (activeTab === 'overview') {
    return (
      <div className="space-y-6">
        {/* College Database Management Control Card */}
        <div className="p-4 bg-slate-900 text-white rounded-xl shadow-xs border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-lg bg-indigo-950/80 text-indigo-400 border border-indigo-800 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-bold text-white tracking-wide uppercase">
                  College Database Control
                </h3>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded font-mono font-bold ${
                    students.length === 0 && faculty.length === 0
                      ? 'bg-amber-950 text-amber-300 border border-amber-800'
                      : 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                  }`}
                >
                  {students.length === 0 && faculty.length === 0
                    ? 'ALL EMPTY (0 Students • 0 Teachers)'
                    : `ACTIVE (${students.length} Students • ${faculty.length} Faculty)`}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {students.length === 0 && faculty.length === 0
                  ? 'The college database is currently emptied out (all students and teachers are 0). You can enroll personnel or restore sample data.'
                  : 'College database loaded with students, faculty, and departments across all 4 academic years.'}
              </p>
              {dbMessage && (
                <p className="text-[11px] text-emerald-400 mt-1 font-medium">{dbMessage}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleEmptyCollege}
              disabled={dbActionLoading || (students.length === 0 && faculty.length === 0)}
              className="px-3.5 py-1.5 bg-red-950/70 hover:bg-red-900/80 text-red-300 border border-red-800/80 rounded-lg text-xs font-semibold transition flex items-center space-x-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Empty College (All 0)</span>
            </button>
            <button
              onClick={handlePopulateSample}
              disabled={dbActionLoading}
              className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold transition flex items-center space-x-1.5 disabled:opacity-40"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Populate Sample (3k Students)</span>
            </button>
          </div>
        </div>

        {/* Pending Personnel Requests Alert for Principal */}
        {rosterRequests.filter((r) => r.status === 'PENDING').length > 0 && (
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-amber-900">
                  {rosterRequests.filter((r) => r.status === 'PENDING').length} Personnel Change Applications Awaiting Your Decision
                </h4>
                <p className="text-[11px] text-amber-700 mt-0.5">
                  Department Heads have submitted applications for adding or terminating students and faculty members. Action is executed upon your approval.
                </p>
              </div>
            </div>
            <button
              onClick={() => {
                const btn = document.querySelector('[data-tab="roster-requests"]') as HTMLButtonElement;
                if (btn) btn.click();
              }}
              className="px-3.5 py-1.5 bg-amber-800 hover:bg-amber-900 text-white rounded-lg text-xs font-semibold shrink-0 transition flex items-center space-x-1"
            >
              <span>Review Applications &rarr;</span>
            </button>
          </div>
        )}

        {/* Top Metric Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Total Departments</span>
              <Building2 className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-2">
              {overview?.totalDepartments ?? departments.length}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Autonomous academic depts</p>
          </div>

          <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Total Faculty</span>
              <Users className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-2">
              {overview?.totalFaculty ?? faculty.length}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">HODs, Professors & Lecturers</p>
          </div>

          <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Total Students</span>
              <GraduationCap className="w-4 h-4 text-sky-600" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-2">
              {overview?.totalStudents ?? students.length}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Enrolled undergraduates</p>
          </div>

          <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Pending Leaves</span>
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-2xl font-extrabold text-amber-600 mt-2">
              {overview?.pendingFacultyLeavesCount || 0}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Awaiting review</p>
          </div>
        </div>

        {/* Secondary KPI Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center space-x-2">
                <CalendarCheck className="w-4 h-4 text-indigo-600" />
                <span>Attendance Health Summary</span>
              </h4>
              <span className="text-xs font-mono font-bold text-slate-500">College-wide</span>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-semibold text-slate-700">Student Attendance Average</span>
                  <span className="font-bold text-indigo-600">
                    {overview?.overallStudentAttendancePercentage}%
                  </span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                  <div
                    className="bg-indigo-600 h-2.5 rounded-full transition-all"
                    style={{ width: `${overview?.overallStudentAttendancePercentage}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-semibold text-slate-700">Faculty Attendance Average</span>
                  <span className="font-bold text-emerald-600">
                    {overview?.overallFacultyAttendancePercentage}%
                  </span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                  <div
                    className="bg-emerald-600 h-2.5 rounded-full transition-all"
                    style={{ width: `${overview?.overallFacultyAttendancePercentage}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center space-x-2">
                <Award className="w-4 h-4 text-amber-600" />
                <span>Exams & Mark Distribution Summary</span>
              </h4>
              <span className="text-xs font-mono font-bold text-slate-500">
                {exams.length} Assessments
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-lg flex items-center justify-between">
                <span className="text-slate-600">Total Assessments Conducted</span>
                <strong className="text-slate-900 font-mono text-sm">{exams.length}</strong>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg flex items-center justify-between">
                <span className="text-slate-600">Total Student Marks Evaluated</span>
                <strong className="text-slate-900 font-mono text-sm">{marks.length}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Principal Personnel Governance Card */}
        <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center space-x-2">
                <ShieldCheck className="w-4 h-4 text-indigo-600" />
                <span>Personnel Roster Management & Governance</span>
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Institutional oversight of student enrollments, faculty appointments, and department terminations.
              </p>
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => {
                  setTargetStudentForTerm(null);
                  setRosterModalMode('ADD_STUDENT');
                }}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition shadow-xs"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Direct: Enroll Student</span>
              </button>
              <button
                onClick={() => {
                  setTargetTeacherForTerm(null);
                  setRosterModalMode('ADD_TEACHER');
                }}
                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition shadow-xs"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Direct: Appoint Faculty</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3">
            <div className="p-3 bg-slate-50 rounded-lg text-center">
              <span className="text-xs text-slate-500 font-medium">Total Applications</span>
              <div className="text-lg font-bold text-slate-900 mt-0.5">{rosterRequests.length}</div>
            </div>
            <div className="p-3 bg-amber-50 rounded-lg text-center">
              <span className="text-xs text-amber-700 font-medium">Pending Approvals</span>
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
            <div className="p-3 bg-rose-50 rounded-lg text-center">
              <span className="text-xs text-rose-700 font-medium">Rejected Requests</span>
              <div className="text-lg font-bold text-rose-800 mt-0.5">
                {rosterRequests.filter((r) => r.status === 'REJECTED').length}
              </div>
            </div>
          </div>
        </div>

        {/* Attendance Percentage Trend Line (Recharts) */}
        <AttendanceTrendChart
          showDepartmentFilter={true}
          departments={departments}
          title="Attendance Percentage Trend Line Over Time"
          subtitle="Real-time multi-series comparison of Student vs. Teacher attendance percentage across the semester"
        />

        {/* Academic Departments Quick-Access Purview */}
        <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center space-x-2">
                <Building2 className="w-4 h-4 text-indigo-600" />
                <span>Academic Departments Overview</span>
              </h4>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Click any department to inspect complete student records, staff, classes, subjects, attendance & results
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            {departments.map((dept) => {
              const deptStudents = students.filter((s) => s.departmentId === dept.id);
              const deptTeachers = faculty.filter(
                (f) => f.departmentId === dept.id && f.position === 'TEACHER',
              );
              return (
                <button
                  key={dept.id}
                  onClick={() => setSelectedDepartment(dept)}
                  className="p-3 bg-slate-50 hover:bg-indigo-50/70 border border-slate-200 hover:border-indigo-300 rounded-xl text-left transition group cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-mono font-bold px-2 py-0.5 bg-white text-indigo-800 border border-indigo-200 rounded shadow-2xs">
                      {dept.code}
                    </span>
                    <span className="text-[11px] font-bold text-indigo-600 group-hover:translate-x-0.5 transition">
                      →
                    </span>
                  </div>
                  <div className="font-bold text-xs text-slate-900 group-hover:text-indigo-900 truncate">
                    {dept.name}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-1">
                    {deptStudents.length} Students • {deptTeachers.length} Teachers
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick Pending Leaves Review Section */}
        {leaves.filter((l) => l.status === 'PENDING').length > 0 && (
          <div className="p-5 bg-amber-50/50 border border-amber-200 rounded-xl">
            <h4 className="text-xs font-bold uppercase tracking-wider text-amber-900 mb-3 flex items-center space-x-2">
              <Clock className="w-4 h-4 text-amber-700" />
              <span>Pending Faculty Leave Applications ({leaves.filter((l) => l.status === 'PENDING').length})</span>
            </h4>
            <div className="space-y-2">
              {leaves
                .filter((l) => l.status === 'PENDING')
                .map((leave) => {
                  const fac = faculty.find((f) => f.id === leave.facultyId);
                  const dept = departments.find((d) => d.id === leave.departmentId);
                  return (
                    <div
                      key={leave.id}
                      className="p-3 bg-white border border-amber-200 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-bold text-slate-900">
                          {fac?.name} <span className="font-normal text-slate-500">({dept?.code})</span>
                        </div>
                        <p className="text-slate-600 text-[11px] mt-0.5">
                          Dates: {leave.startDate} to {leave.endDate} • Reason: "{leave.reason}"
                        </p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => handleReviewLeave(leave.id, 'APPROVED')}
                          className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-medium shadow-xs"
                        >
                          Approve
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
      </div>
    );
  }

  // DEPARTMENTS TAB
  if (activeTab === 'departments') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">College Academic Departments</h3>
            <p className="text-xs text-slate-500">Click any department to view complete departmental records & purge</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {departments.map((dept) => {
            const hod = faculty.find((f) => f.id === dept.hodFacultyId);
            const deptTeachers = faculty.filter(
              (f) => f.departmentId === dept.id && f.position === 'TEACHER',
            );
            const deptStudents = students.filter((s) => s.departmentId === dept.id);
            const deptClasses = classes.filter((c) => c.departmentId === dept.id);

            return (
              <div
                key={dept.id}
                onClick={() => setSelectedDepartment(dept)}
                className="p-5 bg-white border border-slate-200 hover:border-indigo-300 rounded-xl shadow-xs space-y-3 cursor-pointer hover:shadow-md transition flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-xs font-mono font-bold px-2 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded">
                        {dept.code}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900 mt-2">{dept.name}</h4>
                    </div>
                    <Building2 className="w-5 h-5 text-indigo-600" />
                  </div>

                  <div className="pt-2 border-t border-slate-100 text-xs space-y-1.5 text-slate-600">
                    <div>
                      HOD: <strong className="text-slate-900">{hod?.name || 'Assigned HOD'}</strong>
                    </div>
                    <div>
                      Established: <strong className="text-slate-900">{dept.established}</strong>
                    </div>
                    <div>
                      Location: <strong className="text-slate-900">{dept.location}</strong>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="p-2 bg-slate-50 rounded">
                      <div className="text-[10px] text-slate-400">Teachers</div>
                      <div className="font-bold text-slate-800">{deptTeachers.length}</div>
                    </div>
                    <div className="p-2 bg-slate-50 rounded">
                      <div className="text-[10px] text-slate-400">Students</div>
                      <div className="font-bold text-slate-800">{deptStudents.length}</div>
                    </div>
                    <div className="p-2 bg-slate-50 rounded">
                      <div className="text-[10px] text-slate-400">Classes</div>
                      <div className="font-bold text-slate-800">{deptClasses.length}</div>
                    </div>
                  </div>
                </div>

                <button
                  id={`btn-open-dept-${dept.code.toLowerCase()}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedDepartment(dept);
                  }}
                  className="w-full mt-2 py-2 px-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-xs font-bold transition flex items-center justify-center space-x-1"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Open {dept.code} Details →</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // FACULTY TAB
  if (activeTab === 'faculty') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">All College Faculty Members</h3>
            <p className="text-xs text-slate-500">Every HOD, Senior Professor, and Teaching Staff</p>
          </div>
          <button
            onClick={() => {
              setTargetTeacherForTerm(null);
              setRosterModalMode('ADD_TEACHER');
            }}
            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition shadow-xs"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Appoint Faculty</span>
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-xs">
          <table className="min-w-[640px] w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Faculty Name</th>
                <th className="py-3 px-4">Emp. ID</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Position</th>
                <th className="py-3 px-4">Designation</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {faculty.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    <Users className="w-8 h-8 text-slate-400 mx-auto mb-2 opacity-50" />
                    <p className="font-semibold text-slate-700">No faculty members found (0 active)</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      College personnel list is empty. Appoint a faculty member above or restore sample data.
                    </p>
                  </td>
                </tr>
              ) : (
                faculty.map((f) => {
                const dept = departments.find((d) => d.id === f.departmentId);
                return (
                  <tr key={f.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-bold text-slate-900">{f.name}</td>
                    <td className="py-3 px-4 font-mono text-slate-500">{f.employeeId}</td>
                    <td className="py-3 px-4">
                      {dept ? (
                        <span className="px-2 py-0.5 font-bold rounded bg-slate-100 text-slate-700">
                          {dept.code}
                        </span>
                      ) : (
                        <span className="text-slate-400 italic">Central Administration</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          f.position === 'PRINCIPAL'
                            ? 'bg-indigo-100 text-indigo-800'
                            : f.position === 'HOD'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {f.position}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{f.designation}</td>
                    <td className="py-3 px-4 text-slate-500">
                      <div>{f.email}</div>
                      <div className="text-[10px]">{f.phone}</div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end space-x-1.5">
                        <button
                          onClick={() => setSelectedTeacherId(f.id)}
                          className="inline-flex items-center space-x-1 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-md transition"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View Portfolio</span>
                        </button>
                        {f.position !== 'PRINCIPAL' && (
                          <button
                            onClick={() => {
                              setTargetTeacherForTerm(f);
                              setRosterModalMode('TERMINATE_TEACHER');
                            }}
                            className="inline-flex items-center space-x-1 px-2.5 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-md transition"
                            title="Terminate faculty member"
                          >
                            <UserMinus className="w-3 h-3" />
                            <span>Terminate</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              }))}
            </tbody>
          </table>
        </div>

        {selectedTeacherId && (
          <TeacherProfileModal
            isOpen={!!selectedTeacherId}
            onClose={() => setSelectedTeacherId(null)}
            facultyId={selectedTeacherId}
          />
        )}
      </div>
    );
  }

  // STUDENTS TAB
  if (activeTab === 'students') {
    const filteredStudents = students.filter((s) => {
      if (deptFilter && s.departmentId !== deptFilter) return false;
      if (studentYearFilter) {
        const targetYear = Number(studentYearFilter);
        const cls = classes.find((c) => c.id === s.classId);
        const year = cls?.year || (s.semester <= 2 ? 1 : s.semester <= 4 ? 2 : s.semester <= 6 ? 3 : 4);
        if (year !== targetYear) return false;
      }
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return s.name.toLowerCase().includes(q) || s.registerNumber.toLowerCase().includes(q);
      }
      return true;
    });

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Student Directory (College-wide)</h3>
            <p className="text-xs text-slate-500">
              Principal view of student records across all 4 years: 1st, 2nd, 3rd, and 4th Year
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => {
                setTargetStudentForTerm(null);
                setRosterModalMode('ADD_STUDENT');
              }}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition shadow-xs"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Enroll Student</span>
            </button>

            <select
              value={studentYearFilter}
              onChange={(e) => setStudentYearFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-medium text-slate-700"
            >
              <option value="">All Academic Years</option>
              <option value="1">1. 1st Year (Sem 1-2)</option>
              <option value="2">2. 2nd Year (Sem 3-4)</option>
              <option value="3">3. 3rd Year (Sem 5-6)</option>
              <option value="4">4. 4th Year (Sem 7-8)</option>
            </select>

            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search student or reg no..."
                className="text-xs pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-xs">
          <table className="min-w-[640px] w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Student Name</th>
                <th className="py-3 px-4">Register Number</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Class / Section</th>
                <th className="py-3 px-4">Semester</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    <GraduationCap className="w-8 h-8 text-slate-400 mx-auto mb-2 opacity-50" />
                    <p className="font-semibold text-slate-700">No students enrolled in registry (0 active)</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      College student roster is currently empty. Enroll a student above or restore sample data.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredStudents.map((s) => {
                const dept = departments.find((d) => d.id === s.departmentId);
                const cls = classes.find((c) => c.id === s.classId);
                return (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-bold text-slate-900">{s.name}</td>
                    <td className="py-3 px-4 font-mono text-slate-500">{s.registerNumber}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded font-bold bg-indigo-50 text-indigo-700">
                        {dept?.code}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700 font-medium">{cls?.name}</td>
                    <td className="py-3 px-4 text-slate-600">Semester {s.semester}</td>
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
                          title="Terminate student enrollment"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                          <span>Terminate</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              }))}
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

  // STUDENT ATTENDANCE TAB
  if (activeTab === 'student-attendance') {
    return (
      <div className="space-y-4">
        {/* Visual Student Attendance Trend Line */}
        <AttendanceTrendChart
          showDepartmentFilter={true}
          departments={departments}
          allowRoleFocus="STUDENT_ONLY"
          title="Student Attendance Percentage Trends Over Time"
          subtitle="Aggregate and department-specific student attendance trends against statutory 75% minimum threshold"
        />

        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Student Attendance Registry</h3>
            <p className="text-xs text-slate-500">College-wide student attendance sessions and log</p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-xs">
          <table className="min-w-[640px] w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Class</th>
                <th className="py-3 px-4">Subject</th>
                <th className="py-3 px-4">Marked By Faculty</th>
                <th className="py-3 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {attendance.map((rec) => {
                const student = students.find((s) => s.id === rec.studentId);
                const cls = classes.find((c) => c.id === rec.classId);
                const sub = subjects.find((s) => s.id === rec.subjectId);
                const fac = faculty.find((f) => f.id === rec.markedByFacultyId);
                const isPresent = rec.status === 'PRESENT';

                return (
                  <tr key={rec.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-slate-600">{rec.date}</td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{student?.name}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{student?.registerNumber}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{cls?.name}</td>
                    <td className="py-3 px-4">
                      <span className="font-semibold text-slate-800">{sub?.code}</span> - {sub?.name}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{fac?.name || 'Administrator'}</td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          isPresent
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {rec.status}
                      </span>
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

  // FACULTY ATTENDANCE TAB
  if (activeTab === 'faculty-attendance') {
    return (
      <div className="space-y-4">
        {/* Visual Faculty Attendance Trend Line */}
        <AttendanceTrendChart
          showDepartmentFilter={true}
          departments={departments}
          allowRoleFocus="FACULTY_ONLY"
          title="Faculty Attendance Percentage Trends Over Time"
          subtitle="Daily presence, leave tracking, and compliance rates across academic departments"
        />

        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Faculty Attendance Logs</h3>
            <p className="text-xs text-slate-500">Track and log attendance for all college faculty</p>
          </div>
          <button
            onClick={() => setShowFacultyAttModal(true)}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-xs transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Mark Faculty Attendance</span>
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-xs">
          <table className="min-w-[640px] w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Faculty Member</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Position</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {facultyAttendance.map((fa) => {
                const fac = faculty.find((f) => f.id === fa.facultyId);
                const dept = departments.find((d) => d.id === fac?.departmentId);

                return (
                  <tr key={fa.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-slate-600">{fa.date}</td>
                    <td className="py-3 px-4 font-bold text-slate-900">{fac?.name}</td>
                    <td className="py-3 px-4">{dept?.code || 'Central Admin'}</td>
                    <td className="py-3 px-4 text-slate-600">{fac?.position}</td>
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

        {showFacultyAttModal && (
          <MarkFacultyAttendanceModal
            isOpen={showFacultyAttModal}
            onClose={() => setShowFacultyAttModal(false)}
            facultyList={faculty}
            onSuccess={loadAllData}
          />
        )}
      </div>
    );
  }

  // EXAMS & RESULTS TAB
  if (activeTab === 'exams') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Exams & Mark Distribution</h3>
            <p className="text-xs text-slate-500">College-wide examination assessments and student scores</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {exams.map((exam) => {
            const subject = subjects.find((s) => s.id === exam.subjectId);
            const cls = classes.find((c) => c.id === exam.classId);
            const dept = departments.find((d) => d.id === exam.departmentId);
            const examMarks = marks.filter((m) => m.examId === exam.id);
            const highestMark = examMarks.length > 0 ? Math.max(...examMarks.map((m) => m.markObtained)) : 0;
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
                      {dept?.code} • {cls?.name}
                    </span>
                    <h4 className="text-sm font-bold text-slate-900 mt-1">{exam.name}</h4>
                    <p className="text-xs text-slate-500">{subject?.name}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-slate-800">Max: {exam.maximumMark}</span>
                    <div className="text-[10px] text-slate-400 font-mono">{exam.examDate}</div>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-lg grid grid-cols-3 gap-2 text-center text-xs">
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
                  <div>
                    <div className="text-[10px] text-slate-400">Highest Score</div>
                    <div className="font-bold text-emerald-600">
                      {highestMark} / {exam.maximumMark}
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

  // LEAVE APPLICATIONS TAB
  if (activeTab === 'leaves') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Faculty Leave Applications</h3>
            <p className="text-xs text-slate-500">Overview of all faculty leaves across the college</p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-xs">
          <table className="min-w-[640px] w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Faculty</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Dates</th>
                <th className="py-3 px-4">Reason</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Principal Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {leaves.map((l) => {
                const fac = faculty.find((f) => f.id === l.facultyId);
                const dept = departments.find((d) => d.id === l.departmentId);

                return (
                  <tr key={l.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-bold text-slate-900">{fac?.name}</td>
                    <td className="py-3 px-4">{dept?.code}</td>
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
                        {l.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      {l.status === 'PENDING' ? (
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
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // CREDENTIAL DESK TAB
  if (activeTab === 'credentials') {
    return <CredentialManagementView />;
  }

  // ROSTER REQUESTS & APPROVALS TAB
  if (activeTab === 'roster-requests') {
    return (
      <RosterRequestsView
        currentUser={currentUser!}
        departments={departments}
        classes={classes}
        onDataChanged={loadAllData}
      />
    );
  }

  return null;
};

return (
  <>
    {renderTabContent()}

    {rosterModalMode && currentUser && (
      <RosterManagementModal
        isOpen={true}
        mode={rosterModalMode}
        currentUser={currentUser}
        departments={departments}
        classes={classes}
        targetStudent={targetStudentForTerm}
        targetTeacher={targetTeacherForTerm}
        onClose={() => {
          setRosterModalMode(null);
          setTargetStudentForTerm(null);
          setTargetTeacherForTerm(null);
        }}
        onSuccess={loadAllData}
      />
    )}
  </>
);
};
