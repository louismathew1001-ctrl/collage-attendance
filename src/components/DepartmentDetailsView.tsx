import React, { useState, useEffect } from 'react';
import { api } from '../lib/api.ts';
import {
  Department,
  Faculty,
  Student,
  ClassSection,
  Subject,
  AttendanceRecord,
  ExamAssessment,
  MarkResult,
  FacultyLeaveApplication,
  DepartmentOverviewStats,
  CLASS_YEAR_DIVISIONS,
  getClassYearDivision,
} from '../types.ts';
import {
  Building2,
  Users,
  GraduationCap,
  CalendarCheck,
  Award,
  Clock,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Eye,
  Filter,
  Search,
  BookOpen,
  Mail,
  Phone,
  Layers,
} from 'lucide-react';
import { StudentProfileModal, TeacherProfileModal } from './Modals.tsx';
import { AttendanceTrendChart } from './AttendanceTrendChart.tsx';

interface DepartmentDetailsViewProps {
  department: Department;
  onBack: () => void;
  canReviewLeaves?: boolean;
}

type DeptSubTab =
  | 'overview'
  | 'students'
  | 'faculty'
  | 'classes'
  | 'subjects'
  | 'attendance'
  | 'results'
  | 'leaves';

export const DepartmentDetailsView: React.FC<DepartmentDetailsViewProps> = ({
  department,
  onBack,
  canReviewLeaves = true,
}) => {
  const [subTab, setSubTab] = useState<DeptSubTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Department data states
  const [deptStats, setDeptStats] = useState<DepartmentOverviewStats | null>(null);
  const [facultyList, setFacultyList] = useState<Faculty[]>([]);
  const [studentsList, setStudentsList] = useState<Student[]>([]);
  const [classesList, setClassesList] = useState<ClassSection[]>([]);
  const [subjectsList, setSubjectsList] = useState<Subject[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [examsList, setExamsList] = useState<ExamAssessment[]>([]);
  const [marksList, setMarksList] = useState<MarkResult[]>([]);
  const [leavesList, setLeavesList] = useState<FacultyLeaveApplication[]>([]);
  const [assignmentsList, setAssignmentsList] = useState<any[]>([]);

  // Modals
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [selectedTeacherId, setSelectedTeacherId] = useState<string | null>(null);

  // Filters for sub-tabs
  const [studentClassFilter, setStudentClassFilter] = useState('');
  const [studentSearch, setStudentSearch] = useState('');

  const [attendanceDateFilter, setAttendanceDateFilter] = useState('');
  const [attendanceClassFilter, setAttendanceClassFilter] = useState('');
  const [attendanceSubjectFilter, setAttendanceSubjectFilter] = useState('');

  const [examFilter, setExamFilter] = useState('');
  const [examClassFilter, setExamClassFilter] = useState('');
  const [classYearFilter, setClassYearFilter] = useState<number | 'ALL'>('ALL');

  const loadDeptData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [
        statsRes,
        facRes,
        stuRes,
        clsRes,
        subRes,
        attRes,
        exRes,
        mkRes,
        lvRes,
        asRes,
      ] = await Promise.all([
        api.getDepartmentOverview(department.id),
        api.getFaculty(),
        api.getStudents({ departmentId: department.id }),
        api.getClasses(),
        api.getSubjects(),
        api.getStudentAttendance({ departmentId: department.id }),
        api.getExams({ departmentId: department.id }),
        api.getMarks({ departmentId: department.id }),
        api.getLeaves(),
        api.getAssignments(),
      ]);

      setDeptStats(statsRes?.stats || null);
      setFacultyList((facRes?.faculty || []).filter((f) => f.departmentId === department.id));
      setStudentsList(stuRes?.students || []);
      setClassesList((clsRes?.classes || []).filter((c) => c.departmentId === department.id));
      setSubjectsList((subRes?.subjects || []).filter((s) => s.departmentId === department.id));
      setAttendanceRecords(attRes?.attendance || []);
      setExamsList(exRes?.exams || []);
      setMarksList(mkRes?.marks || []);
      setLeavesList((lvRes?.leaves || []).filter((l) => l.departmentId === department.id));
      setAssignmentsList((asRes?.assignments || []).filter((a: any) => a.departmentId === department.id));
    } catch (err: any) {
      setError(err.message || 'Failed to load department details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDeptData();
  }, [department.id]);

  const handleReviewLeave = async (leaveId: string, status: 'APPROVED' | 'REJECTED') => {
    try {
      await api.reviewLeave(leaveId, {
        status,
        remarks: `Reviewed by Principal for ${department.code}`,
      });
      await loadDeptData();
    } catch (err: any) {
      alert(err.message || 'Action failed');
    }
  };

  const hodFaculty = facultyList.find((f) => f.id === department.hodFacultyId);

  // Filtered Students
  const filteredStudents = studentsList.filter((s) => {
    if (studentClassFilter && s.classId !== studentClassFilter) return false;
    if (
      studentSearch &&
      !s.name.toLowerCase().includes(studentSearch.toLowerCase()) &&
      !s.registerNumber.toLowerCase().includes(studentSearch.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  // Calculate attendance % per student for students list
  const getStudentAttPct = (studentId: string) => {
    const records = attendanceRecords.filter((a) => a.studentId === studentId);
    if (records.length === 0) return 100;
    const attended = records.filter((a) => a.status === 'PRESENT').length;
    return Math.round((attended / records.length) * 1000) / 10;
  };

  // Filtered Attendance Records
  const filteredAttendance = attendanceRecords.filter((rec) => {
    if (attendanceDateFilter && rec.date !== attendanceDateFilter) return false;
    if (attendanceClassFilter && rec.classId !== attendanceClassFilter) return false;
    if (attendanceSubjectFilter && rec.subjectId !== attendanceSubjectFilter) return false;
    return true;
  });

  const totalFilteredAtt = filteredAttendance.length;
  const attendedFilteredAtt = filteredAttendance.filter((a) => a.status === 'PRESENT').length;
  const absentFilteredAtt = totalFilteredAtt - attendedFilteredAtt;
  const filteredAttPct =
    totalFilteredAtt > 0 ? Math.round((attendedFilteredAtt / totalFilteredAtt) * 1000) / 10 : 100;

  // Filtered Marks & Exams
  const filteredExams = examsList.filter((ex) => {
    if (examClassFilter && ex.classId !== examClassFilter) return false;
    return true;
  });

  const selectedExam = examsList.find((e) => e.id === examFilter) || (filteredExams.length > 0 ? filteredExams[0] : null);
  const examMarksList = selectedExam
    ? marksList.filter((m) => m.examId === selectedExam.id)
    : [];

  const examMarkScores = examMarksList.map((m) => m.markObtained);
  const highestMark = examMarkScores.length > 0 ? Math.max(...examMarkScores) : 0;
  const lowestMark = examMarkScores.length > 0 ? Math.min(...examMarkScores) : 0;
  const avgMark =
    examMarkScores.length > 0
      ? Math.round(
          (examMarkScores.reduce((acc, curr) => acc + curr, 0) / examMarkScores.length) * 10,
        ) / 10
      : 0;

  return (
    <div className="space-y-6">
      {/* Department Header & Breadcrumb */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <button
            id="btn-back-to-departments"
            onClick={onBack}
            className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
            title="Back to All Departments"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs font-mono font-bold px-2 py-0.5 bg-indigo-100 text-indigo-800 rounded">
                {department.code}
              </span>
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Department Record & Purview
              </span>
            </div>
            <h2 className="text-xl font-extrabold text-slate-900 mt-1">
              {department.name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Head of Department: <strong className="text-slate-800">{hodFaculty?.name || 'Assigned HOD'}</strong> • {department.location}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={onBack}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition"
          >
            ← Back to All Departments
          </button>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="bg-white border border-slate-200 rounded-xl p-1.5 shadow-xs flex overflow-x-auto gap-1">
        {[
          { id: 'overview', label: '1. Overview', icon: Building2 },
          { id: 'students', label: `2. Students (${studentsList.length})`, icon: GraduationCap },
          { id: 'faculty', label: `3. Faculty (${facultyList.length})`, icon: Users },
          { id: 'classes', label: `4. Classes (${classesList.length})`, icon: Layers },
          { id: 'subjects', label: `5. Subjects (${subjectsList.length})`, icon: BookOpen },
          { id: 'attendance', label: '6. Attendance', icon: CalendarCheck },
          { id: 'results', label: '7. Results / Marks', icon: Award },
          { id: 'leaves', label: `8. Leave Apps (${leavesList.length})`, icon: Clock },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = subTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`dept-tab-${tab.id}`}
              onClick={() => setSubTab(tab.id as DeptSubTab)}
              className={`flex items-center space-x-1.5 px-3 py-2 rounded-lg text-xs font-bold transition ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-xs text-slate-500">
          Loading {department.name} registry data...
        </div>
      ) : error ? (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-rose-700 text-xs">
          <strong>Error:</strong> {error}
        </div>
      ) : (
        <>
          {/* TAB 1: OVERVIEW */}
          {subTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">Total Students</span>
                    <GraduationCap className="w-4 h-4 text-indigo-600" />
                  </div>
                  <div className="text-2xl font-extrabold text-slate-900 mt-2">
                    {studentsList.length}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">Enrolled undergraduates</p>
                </div>

                <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">Teaching Faculty</span>
                    <Users className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="text-2xl font-extrabold text-slate-900 mt-2">
                    {facultyList.length}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">HOD & Professors</p>
                </div>

                <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">Classes / Sections</span>
                    <Layers className="w-4 h-4 text-sky-600" />
                  </div>
                  <div className="text-2xl font-extrabold text-slate-900 mt-2">
                    {classesList.length}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">Active sections</p>
                </div>

                <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">Curriculum Subjects</span>
                    <BookOpen className="w-4 h-4 text-amber-600" />
                  </div>
                  <div className="text-2xl font-extrabold text-slate-900 mt-2">
                    {subjectsList.length}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">Course modules</p>
                </div>
              </div>

              {/* HOD & Department Bio Card */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-xs space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center space-x-2">
                    <Building2 className="w-4 h-4 text-indigo-600" />
                    <span>Department Information</span>
                  </h4>
                  <div className="text-xs space-y-2 text-slate-600">
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span>Full Department Name:</span>
                      <strong className="text-slate-900">{department.name}</strong>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span>Department Code:</span>
                      <strong className="text-slate-900 font-mono">{department.code}</strong>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span>Year Established:</span>
                      <strong className="text-slate-900">{department.established}</strong>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span>Campus Block / Location:</span>
                      <strong className="text-slate-900">{department.location}</strong>
                    </div>
                    <div className="flex justify-between py-1">
                      <span>Avg Student Attendance:</span>
                      <strong className="text-emerald-700 font-bold">
                        {deptStats?.averageStudentAttendancePercentage || 85}%
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-xs space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center space-x-2">
                    <Users className="w-4 h-4 text-amber-600" />
                    <span>Head of Department (HOD)</span>
                  </h4>
                  {hodFaculty ? (
                    <div className="text-xs space-y-2 text-slate-600">
                      <div className="flex items-center space-x-3 mb-2">
                        <div className="w-10 h-10 rounded-full bg-amber-600 text-white flex items-center justify-center font-bold text-sm">
                          {hodFaculty.name.charAt(0)}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 text-sm">{hodFaculty.name}</div>
                          <div className="text-amber-800 text-[11px] font-semibold">{hodFaculty.designation}</div>
                        </div>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span>Employee ID:</span>
                        <strong className="font-mono text-slate-800">{hodFaculty.employeeId}</strong>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span>Qualification:</span>
                        <strong className="text-slate-800">{hodFaculty.qualification}</strong>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span>Email:</span>
                        <strong className="text-slate-800">{hodFaculty.email}</strong>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span>Contact Phone:</span>
                        <strong className="text-slate-800">{hodFaculty.phone}</strong>
                      </div>
                      <div className="flex justify-between py-1">
                        <span>Office Room:</span>
                        <strong className="text-slate-800">{hodFaculty.officeRoom}</strong>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 italic">No assigned HOD record found.</p>
                  )}
                </div>
              </div>

              {/* Department Attendance Trends Over Time */}
              <AttendanceTrendChart
                departmentId={department.id}
                departmentName={department.name}
                title={`Department Attendance Trends: ${department.name}`}
                subtitle={`Multi-series tracking of Student Attendance vs. Teacher Attendance in ${department.name} (${department.code})`}
              />
            </div>
          )}

          {/* TAB 2: STUDENTS */}
          {subTab === 'students' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 border border-slate-200 rounded-xl shadow-xs">
                <div className="flex items-center space-x-2 flex-1 max-w-sm">
                  <div className="relative w-full">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      placeholder="Search student name or reg no..."
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      className="w-full text-xs pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <Filter className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    value={studentClassFilter}
                    onChange={(e) => setStudentClassFilter(e.target.value)}
                    className="text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="">All Classes / Sections</option>
                    {classesList.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (Sem {c.semester})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-xs">
                <table className="min-w-[640px] w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Reg No</th>
                      <th className="py-3 px-4">Student Name</th>
                      <th className="py-3 px-4">Class</th>
                      <th className="py-3 px-4">Contact</th>
                      <th className="py-3 px-4 text-center">Attendance Rate</th>
                      <th className="py-3 px-4 text-center">Status</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudents.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-xs text-slate-400">
                          No students match the selected filter.
                        </td>
                      </tr>
                    ) : (
                      filteredStudents.map((s) => {
                        const cls = classesList.find((c) => c.id === s.classId);
                        const attPct = getStudentAttPct(s.id);
                        return (
                          <tr key={s.id} className="hover:bg-slate-50/80 transition">
                            <td className="py-3 px-4 font-mono font-bold text-indigo-700">
                              {s.registerNumber}
                            </td>
                            <td className="py-3 px-4 font-bold text-slate-900">{s.name}</td>
                            <td className="py-3 px-4 text-slate-600">{cls?.name || 'Class'}</td>
                            <td className="py-3 px-4 text-slate-600">
                              <div>{s.email}</div>
                              <div className="text-[10px] text-slate-400">{s.phone}</div>
                            </td>
                            <td className="py-3 px-4 text-center font-mono font-bold">
                              <span
                                className={`px-2 py-0.5 rounded text-[11px] ${
                                  attPct >= 75
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-rose-100 text-rose-800 font-bold'
                                }`}
                              >
                                {attPct}%
                              </span>
                            </td>
                            <td className="py-3 px-4 text-center">
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                {s.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                onClick={() => setSelectedStudentId(s.id)}
                                className="inline-flex items-center space-x-1 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-md transition"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>View Profile & Marks</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: FACULTY / TEACHERS */}
          {subTab === 'faculty' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-xs">
                <table className="min-w-[650px] w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Faculty Member</th>
                      <th className="py-3 px-4">Employee ID</th>
                      <th className="py-3 px-4">Designation</th>
                      <th className="py-3 px-4">Qualification</th>
                      <th className="py-3 px-4">Classes Assigned</th>
                      <th className="py-3 px-4">Subjects Taught</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {facultyList.map((fac) => {
                      const isHod = fac.id === department.hodFacultyId || fac.position === 'HOD';
                      const teacherAssignments = assignmentsList.filter(
                        (a: any) => a.facultyId === fac.id,
                      );
                      const assignedClassNames = Array.from(
                        new Set(
                          teacherAssignments
                            .map((a: any) => classesList.find((c) => c.id === a.classId)?.name)
                            .filter(Boolean),
                        ),
                      ).join(', ');

                      const assignedSubNames = Array.from(
                        new Set(
                          teacherAssignments
                            .map((a: any) => subjectsList.find((s) => s.id === a.subjectId)?.code)
                            .filter(Boolean),
                        ),
                      ).join(', ');

                      return (
                        <tr
                          key={fac.id}
                          className={`hover:bg-slate-50 transition ${
                            isHod ? 'bg-amber-50/30' : ''
                          }`}
                        >
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900 flex items-center space-x-2">
                              <span>{fac.name}</span>
                              {isHod && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                                  HOD
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500">{fac.email}</div>
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-slate-700">
                            {fac.employeeId}
                          </td>
                          <td className="py-3 px-4 text-slate-800 font-medium">
                            {fac.designation}
                          </td>
                          <td className="py-3 px-4 text-slate-600">{fac.qualification}</td>
                          <td className="py-3 px-4 text-slate-700">
                            {assignedClassNames || 'None assigned'}
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-indigo-700">
                            {assignedSubNames || '—'}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={() => setSelectedTeacherId(fac.id)}
                              className="inline-flex items-center space-x-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md transition"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>View Teacher Portfolio</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: CLASSES / SECTIONS */}
          {subTab === 'classes' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {deptStats?.department.name} Classes & Sections
                  </h3>
                  <p className="text-xs text-slate-500">
                    Classes divided into 4: 1st Year, 2nd Year, 3rd Year, and 4th Year
                  </p>
                </div>
                <span className="text-xs px-2.5 py-1 bg-slate-100 text-slate-700 font-semibold rounded-lg self-start sm:self-auto">
                  {classesList.length} Total Sections
                </span>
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
                  All Years ({classesList.length})
                </button>
                {CLASS_YEAR_DIVISIONS.map((div) => {
                  const count = classesList.filter(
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

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {classesList
                  .filter((cls) => {
                    const yearNum = cls.year || getClassYearDivision(cls.semester).year;
                    if (classYearFilter !== 'ALL' && yearNum !== classYearFilter) return false;
                    return true;
                  })
                  .map((cls) => {
                    const yearInfo = getClassYearDivision(cls.semester);
                    const yearNum = cls.year || yearInfo.year;
                    const yearLabel = cls.yearLabel || yearInfo.label;
                    const classStudents = studentsList.filter((s) => s.classId === cls.id);
                    const teacherAssignments = assignmentsList.filter(
                      (a: any) => a.classId === cls.id,
                    );
                    return (
                      <div
                        key={cls.id}
                        className="p-5 bg-white border border-slate-200 rounded-xl shadow-xs space-y-3"
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <span className="text-xs font-bold px-2 py-0.5 bg-sky-50 text-sky-700 border border-sky-200 rounded">
                              {yearNum}. {yearLabel} • Sem {cls.semester}
                            </span>
                            <h4 className="text-base font-bold text-slate-900 mt-1">{cls.name}</h4>
                            <p className="text-xs text-slate-400">Academic Year: {cls.academicYear}</p>
                          </div>
                          <span className="text-sm font-extrabold text-indigo-700 bg-indigo-50 px-3 py-1 rounded-lg">
                            {classStudents.length} Students
                          </span>
                        </div>

                        <div className="pt-2 border-t border-slate-100 text-xs space-y-1.5 text-slate-600">
                          <div>
                            Assigned Teachers ({teacherAssignments.length}):
                          </div>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {teacherAssignments.map((a: any, idx: number) => {
                              const fac = facultyList.find((f) => f.id === a.facultyId);
                              const sub = subjectsList.find((s) => s.id === a.subjectId);
                              return (
                                <span
                                  key={idx}
                                  className="px-2 py-0.5 bg-slate-100 border border-slate-200 rounded text-[11px] text-slate-800"
                                >
                                  {sub?.code}: <strong>{fac?.name}</strong>
                                </span>
                              );
                            })}
                          </div>
                        </div>

                        <div className="pt-2 border-t border-slate-100 flex justify-end">
                          <button
                            onClick={() => {
                              setStudentClassFilter(cls.id);
                              setSubTab('students');
                            }}
                            className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold flex items-center space-x-1"
                          >
                            <span>View {cls.name} Student Roster →</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* TAB 5: SUBJECTS */}
          {subTab === 'subjects' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-xs">
                <table className="min-w-[540px] w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Subject Code</th>
                      <th className="py-3 px-4">Subject Name</th>
                      <th className="py-3 px-4 text-center">Semester</th>
                      <th className="py-3 px-4 text-center">Credits</th>
                      <th className="py-3 px-4">Assigned Teachers</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {subjectsList.map((sub) => {
                      const subjectAssignments = assignmentsList.filter(
                        (a: any) => a.subjectId === sub.id,
                      );
                      const assignedTeachers = subjectAssignments
                        .map((a: any) => facultyList.find((f) => f.id === a.facultyId)?.name)
                        .filter(Boolean)
                        .join(', ');

                      return (
                        <tr key={sub.id} className="hover:bg-slate-50 transition">
                          <td className="py-3 px-4 font-mono font-bold text-indigo-700">
                            {sub.code}
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-900">{sub.name}</td>
                          <td className="py-3 px-4 text-center font-semibold text-slate-700">
                            Sem {sub.semester}
                          </td>
                          <td className="py-3 px-4 text-center font-mono font-bold text-slate-700">
                            {sub.credits}
                          </td>
                          <td className="py-3 px-4 text-slate-800">
                            {assignedTeachers || 'Unassigned'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 6: ATTENDANCE */}
          {subTab === 'attendance' && (
            <div className="space-y-4">
              {/* Visual Trend Line for Department Attendance */}
              <AttendanceTrendChart
                departmentId={department.id}
                departmentName={department.name}
                title={`Attendance Trend Line: ${department.name}`}
                subtitle={`Session-by-session student vs. faculty percentage trend in ${department.code}`}
              />

              {/* Summary KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="p-4 bg-white border border-slate-200 rounded-xl text-center shadow-xs">
                  <span className="text-xs font-semibold text-slate-500">Classes Conducted</span>
                  <div className="text-xl font-bold text-slate-900 mt-1">{totalFilteredAtt}</div>
                </div>
                <div className="p-4 bg-white border border-slate-200 rounded-xl text-center shadow-xs">
                  <span className="text-xs font-semibold text-slate-500">Total Attended</span>
                  <div className="text-xl font-bold text-emerald-700 mt-1">
                    {attendedFilteredAtt}
                  </div>
                </div>
                <div className="p-4 bg-white border border-slate-200 rounded-xl text-center shadow-xs">
                  <span className="text-xs font-semibold text-slate-500">Total Absent</span>
                  <div className="text-xl font-bold text-rose-700 mt-1">{absentFilteredAtt}</div>
                </div>
                <div className="p-4 bg-white border border-slate-200 rounded-xl text-center shadow-xs">
                  <span className="text-xs font-semibold text-slate-500">Average Rate</span>
                  <div
                    className={`text-xl font-bold mt-1 ${
                      filteredAttPct >= 75 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {filteredAttPct}%
                  </div>
                </div>
              </div>

              {/* Filters */}
              <div className="bg-white p-4 border border-slate-200 rounded-xl shadow-xs flex flex-wrap gap-3 items-center">
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-bold text-slate-500">Date:</span>
                  <input
                    type="date"
                    value={attendanceDateFilter}
                    onChange={(e) => setAttendanceDateFilter(e.target.value)}
                    className="text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50 focus:outline-none"
                  />
                  {attendanceDateFilter && (
                    <button
                      onClick={() => setAttendanceDateFilter('')}
                      className="text-[11px] text-slate-400 hover:text-slate-600 underline"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="flex items-center space-x-2">
                  <span className="text-xs font-bold text-slate-500">Class:</span>
                  <select
                    value={attendanceClassFilter}
                    onChange={(e) => setAttendanceClassFilter(e.target.value)}
                    className="text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50 focus:outline-none"
                  >
                    <option value="">All Classes</option>
                    {classesList.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center space-x-2">
                  <span className="text-xs font-bold text-slate-500">Subject:</span>
                  <select
                    value={attendanceSubjectFilter}
                    onChange={(e) => setAttendanceSubjectFilter(e.target.value)}
                    className="text-xs px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50 focus:outline-none"
                  >
                    <option value="">All Subjects</option>
                    {subjectsList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} - {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Attendance Table */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-xs max-h-96 overflow-y-auto">
                <table className="min-w-[640px] w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200 sticky top-0">
                    <tr>
                      <th className="py-2.5 px-4">Date</th>
                      <th className="py-2.5 px-3">Time Slot</th>
                      <th className="py-2.5 px-4">Student</th>
                      <th className="py-2.5 px-3">Class</th>
                      <th className="py-2.5 px-4">Subject</th>
                      <th className="py-2.5 px-4 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredAttendance.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-xs text-slate-400">
                          No attendance sessions recorded for the selected parameters.
                        </td>
                      </tr>
                    ) : (
                      filteredAttendance.slice(0, 100).map((a) => {
                        const stu = studentsList.find((s) => s.id === a.studentId);
                        const cls = classesList.find((c) => c.id === a.classId);
                        const sub = subjectsList.find((s) => s.id === a.subjectId);
                        return (
                          <tr
                            key={a.id}
                            className={`hover:bg-slate-50 transition ${
                              a.status === 'ABSENT' ? 'bg-rose-50/40' : ''
                            }`}
                          >
                            <td className="py-2 px-4 font-mono text-slate-700">{a.date}</td>
                            <td className="py-2 px-3 text-slate-500">{a.timeSlot || '09:00 AM'}</td>
                            <td className="py-2 px-4">
                              <div className="font-semibold text-slate-900">{stu?.name || a.studentId}</div>
                              <div className="text-[10px] font-mono text-slate-500">
                                {stu?.registerNumber}
                              </div>
                            </td>
                            <td className="py-2 px-3 text-slate-600">{cls?.name}</td>
                            <td className="py-2 px-4">
                              <div className="font-medium text-slate-800">{sub?.name}</div>
                              <div className="text-[10px] font-mono text-slate-500">{sub?.code}</div>
                            </td>
                            <td className="py-2 px-4 text-center">
                              <span
                                className={`px-2 py-0.5 rounded font-bold text-[10px] inline-flex items-center space-x-1 ${
                                  a.status === 'PRESENT'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-rose-100 text-rose-800'
                                }`}
                              >
                                {a.status === 'PRESENT' ? (
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600 inline mr-1" />
                                ) : (
                                  <XCircle className="w-3 h-3 text-rose-600 inline mr-1" />
                                )}
                                {a.status}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 7: RESULTS / MARKS */}
          {subTab === 'results' && (
            <div className="space-y-4">
              <div className="bg-white p-4 border border-slate-200 rounded-xl shadow-xs flex flex-wrap gap-4 items-center justify-between">
                <div className="flex items-center space-x-3">
                  <span className="text-xs font-bold text-slate-700">Select Exam:</span>
                  <select
                    value={selectedExam?.id || ''}
                    onChange={(e) => setExamFilter(e.target.value)}
                    className="text-xs px-3 py-1.5 border border-slate-300 rounded-lg bg-slate-50 focus:outline-none"
                  >
                    {filteredExams.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name} ({classesList.find((c) => c.id === ex.classId)?.name}) - Max: {ex.maximumMark}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedExam && (
                  <div className="flex items-center space-x-4 text-xs">
                    <div className="text-slate-600">
                      Highest: <strong className="text-emerald-700">{highestMark}</strong>
                    </div>
                    <div className="text-slate-600">
                      Lowest: <strong className="text-rose-700">{lowestMark}</strong>
                    </div>
                    <div className="text-slate-600">
                      Average: <strong className="text-indigo-700">{avgMark}</strong>
                    </div>
                  </div>
                )}
              </div>

              {selectedExam && (
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Reg No</th>
                        <th className="py-3 px-4">Student Name</th>
                        <th className="py-3 px-4 text-center">Marks Obtained</th>
                        <th className="py-3 px-4 text-center">Percentage</th>
                        <th className="py-3 px-4 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {examMarksList.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-xs text-slate-400">
                            No student marks submitted for this exam yet.
                          </td>
                        </tr>
                      ) : (
                        examMarksList.map((m) => {
                          const stu = studentsList.find((s) => s.id === m.studentId);
                          const pct = Math.round((m.markObtained / selectedExam.maximumMark) * 1000) / 10;
                          const isPass = pct >= 50;
                          return (
                            <tr key={m.id} className="hover:bg-slate-50 transition">
                              <td className="py-3 px-4 font-mono font-bold text-indigo-700">
                                {stu?.registerNumber}
                              </td>
                              <td className="py-3 px-4 font-bold text-slate-900">{stu?.name}</td>
                              <td className="py-3 px-4 text-center font-mono font-bold text-slate-800">
                                {m.markObtained} / {selectedExam.maximumMark}
                              </td>
                              <td className="py-3 px-4 text-center font-mono font-semibold text-slate-700">
                                {pct}%
                              </td>
                              <td className="py-3 px-4 text-center">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    isPass
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-rose-100 text-rose-800'
                                  }`}
                                >
                                  {isPass ? 'PASS' : 'FAIL'}
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 8: LEAVE APPLICATIONS */}
          {subTab === 'leaves' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto shadow-xs">
                <table className="min-w-[560px] w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Faculty Member</th>
                      <th className="py-3 px-4">Leave Dates</th>
                      <th className="py-3 px-4">Reason</th>
                      <th className="py-3 px-4 text-center">Status</th>
                      {canReviewLeaves && <th className="py-3 px-4 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {leavesList.length === 0 ? (
                      <tr>
                        <td
                          colSpan={canReviewLeaves ? 5 : 4}
                          className="py-8 text-center text-xs text-slate-400"
                        >
                          No faculty leave applications found for this department.
                        </td>
                      </tr>
                    ) : (
                      leavesList.map((lv) => {
                        const fac = facultyList.find((f) => f.id === lv.facultyId);
                        return (
                          <tr key={lv.id} className="hover:bg-slate-50 transition">
                            <td className="py-3 px-4">
                              <div className="font-bold text-slate-900">{fac?.name || 'Faculty'}</div>
                              <div className="text-[11px] text-slate-400">{fac?.designation}</div>
                            </td>
                            <td className="py-3 px-4 text-slate-700 font-mono">
                              {lv.startDate} to {lv.endDate}
                            </td>
                            <td className="py-3 px-4 text-slate-600 italic max-w-xs">
                              "{lv.reason}"
                              {lv.reviewRemarks && (
                                <div className="text-[10px] text-slate-400 not-italic mt-0.5">
                                  Review remarks: {lv.reviewRemarks}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4 text-center">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  lv.status === 'APPROVED'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : lv.status === 'REJECTED'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {lv.status}
                              </span>
                            </td>
                            {canReviewLeaves && (
                              <td className="py-3 px-4 text-right">
                                {lv.status === 'PENDING' ? (
                                  <div className="inline-flex items-center space-x-1.5">
                                    <button
                                      onClick={() => handleReviewLeave(lv.id, 'APPROVED')}
                                      className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-semibold transition"
                                    >
                                      Approve
                                    </button>
                                    <button
                                      onClick={() => handleReviewLeave(lv.id, 'REJECTED')}
                                      className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded text-[11px] font-semibold transition"
                                    >
                                      Reject
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-[11px] text-slate-400">Processed</span>
                                )}
                              </td>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Student Profile Modal */}
      {selectedStudentId && (
        <StudentProfileModal
          isOpen={true}
          studentId={selectedStudentId}
          onClose={() => setSelectedStudentId(null)}
        />
      )}

      {/* Teacher Profile Modal */}
      {selectedTeacherId && (
        <TeacherProfileModal
          isOpen={true}
          facultyId={selectedTeacherId}
          onClose={() => setSelectedTeacherId(null)}
        />
      )}
    </div>
  );
};
