import React, { useState, useEffect } from 'react';
import { api } from '../lib/api.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { StudentAcademicReport, SubjectAttendanceSummary } from '../types.ts';
import { ACADEMIC_CONFIG } from '../config/academic.ts';
import {
  GraduationCap,
  CalendarCheck,
  Award,
  CheckCircle2,
  AlertTriangle,
  Lock,
  BookOpen,
  Calendar,
  Clock,
  User,
  ChevronRight,
  TrendingUp,
  BarChart2,
  Layers,
  Info,
} from 'lucide-react';
import { StudentAttendanceCalendar } from './StudentAttendanceCalendar.tsx';
import { SubjectDetailModal } from './SubjectDetailModal.tsx';
import { ExamResultsView } from './ExamResultsView.tsx';
import { AttendanceTrendChart } from './AttendanceTrendChart.tsx';

interface StudentDashboardProps {
  activeTab: string;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({ activeTab: propActiveTab }) => {
  const { currentUser } = useAuth();
  const [report, setReport] = useState<StudentAcademicReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Local tab state so clicking cards on Overview can navigate immediately
  const [currentTab, setCurrentTab] = useState<string>(propActiveTab);

  // Sync with prop when prop changes
  useEffect(() => {
    setCurrentTab(propActiveTab);
  }, [propActiveTab]);

  // Attendance sub-view mode: 'calendar' vs 'trend'
  const [attendanceViewMode, setAttendanceViewMode] = useState<'calendar' | 'trend'>('calendar');

  // Selected subject for detailed drilldown modal
  const [selectedSubject, setSelectedSubject] = useState<SubjectAttendanceSummary | null>(null);

  // Calendar selected date state
  const [calendarSelectedDate, setCalendarSelectedDate] = useState<string | null>(null);

  useEffect(() => {
    if (!currentUser) return;
    const fetchReport = async () => {
      setLoading(true);
      setError(null);
      try {
        // Look up student record for current user
        const stuRes = await api.getStudents();
        const meStudent = stuRes.students.find((s) => s.userId === currentUser.id || s.id === currentUser.studentId);
        if (!meStudent) {
          throw new Error('Student profile not found');
        }
        const repRes = await api.getStudentAcademicReport(meStudent.id);
        setReport(repRes.report);
      } catch (err: any) {
        setError(err.message || 'Failed to load student record');
      } finally {
        setLoading(false);
      }
    };
    fetchReport();
  }, [currentUser]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-500 text-xs">
        Loading personal academic transcript & verified attendance...
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="p-8 bg-white border border-slate-200 rounded-xl shadow-xs text-center max-w-md mx-auto my-12">
        <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto mb-3" />
        <h4 className="text-base font-bold text-slate-800">Academic Profile Unavailable</h4>
        <p className="text-xs text-slate-500 mt-1">{error || 'Could not locate student academic record.'}</p>
      </div>
    );
  }

  const {
    student,
    department,
    classSection,
    subjectAttendance,
    overallAttendancePercentage,
    totalClassesAttended,
    totalClassesAbsent,
    totalClassesConducted,
    dailyRecords,
    examResults,
  } = report;

  const isAttendanceEligible = ACADEMIC_CONFIG.isEligibleForExams(overallAttendancePercentage);

  // Fallback calculations if not provided directly
  const computedTotalConducted =
    totalClassesConducted ??
    subjectAttendance.reduce((acc, s) => acc + s.totalSessions, 0);
  const computedTotalAttended =
    totalClassesAttended ??
    subjectAttendance.reduce((acc, s) => acc + s.attendedSessions, 0);
  const computedTotalMissed =
    totalClassesAbsent ??
    Math.max(0, computedTotalConducted - computedTotalAttended);

  return (
    <div className="space-y-6">
      {/* Read-Only Security Guarantee Notice */}
      <div className="p-3.5 bg-sky-50/80 border border-sky-200 rounded-xl flex items-center justify-between text-xs text-sky-900 shadow-2xs">
        <div className="flex items-center space-x-2.5">
          <Lock className="w-4 h-4 text-sky-700 flex-shrink-0" />
          <span>
            <strong>Read-Only Student Access:</strong> You are viewing your personal academic transcript and classroom attendance.
            Administrative modifications and cross-student viewing are strictly restricted by server-side authorization.
          </span>
        </div>
        <span className="hidden sm:inline-block text-[10px] font-mono px-2 py-0.5 bg-sky-200 text-sky-800 rounded font-bold uppercase">
          RBAC ISOLATED
        </span>
      </div>

      {/* Internal Tab Navigation Bar */}
      <div className="flex items-center space-x-1 border-b border-slate-200 pb-1">
        <button
          type="button"
          onClick={() => setCurrentTab('profile')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition ${
            currentTab === 'profile'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          My Profile & Overview
        </button>
        <button
          type="button"
          onClick={() => setCurrentTab('attendance')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition ${
            currentTab === 'attendance'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          My Attendance
        </button>
        <button
          type="button"
          onClick={() => setCurrentTab('marks')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition ${
            currentTab === 'marks'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          My Marks / Results
        </button>
      </div>

      {/* ========================================================= */}
      {/* 1. MY PROFILE & OVERVIEW TAB */}
      {/* ========================================================= */}
      {currentTab === 'profile' && (
        <div className="space-y-6">
          {/* Student Profile Card */}
          <div className="p-6 bg-white border border-slate-200 rounded-xl shadow-xs space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center space-x-4">
                <div className="w-16 h-16 rounded-full bg-sky-600 text-white flex items-center justify-center text-2xl font-bold shadow-xs">
                  {student.name.charAt(0)}
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{student.name}</h3>
                  <p className="text-xs text-slate-500">
                    Department of {department.name} ({department.code})
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <span className="text-xs font-mono font-bold px-2.5 py-0.5 bg-sky-100 text-sky-800 rounded border border-sky-200">
                      Reg. No: {student.registerNumber}
                    </span>
                    <span className="text-xs font-bold px-2.5 py-0.5 bg-slate-100 text-slate-700 rounded">
                      {classSection.name} • Semester {student.semester}
                    </span>
                  </div>
                </div>
              </div>

              <div className="text-right">
                <span className="text-xs font-bold px-3 py-1.5 bg-emerald-100 text-emerald-800 rounded-full border border-emerald-200">
                  Enrolled Regular Student
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-100 text-xs">
              <div>
                <span className="text-slate-400 block mb-0.5">Blood Group</span>
                <strong className="text-slate-900">{student.bloodGroup || 'O+'}</strong>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Date of Birth</span>
                <strong className="text-slate-900">{student.dateOfBirth || '2004-05-14'}</strong>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Registered Email</span>
                <strong className="text-slate-900 truncate block">{student.email}</strong>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Contact Phone</span>
                <strong className="text-slate-900">{student.phone}</strong>
              </div>
            </div>
          </div>

          {/* LARGE CLICKABLE ATTENDANCE CARD (User Item 5) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <button
              type="button"
              onClick={() => setCurrentTab('attendance')}
              className="bg-white border-2 border-indigo-100 hover:border-indigo-500 rounded-xl p-6 text-left shadow-xs hover:shadow-md transition group relative overflow-hidden"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <CalendarCheck className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                    MY ATTENDANCE
                  </h4>
                </div>
                <span className="text-xs font-semibold text-indigo-600 group-hover:translate-x-1 transition flex items-center space-x-1">
                  <span>Open Calendar</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </div>

              <div>
                <span className="text-xs text-slate-500 font-medium block">Overall Attendance</span>
                <div className="text-4xl font-black text-slate-900 tracking-tight mt-1 flex items-baseline space-x-2">
                  <span>{overallAttendancePercentage}%</span>
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                      isAttendanceEligible
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {isAttendanceEligible ? ACADEMIC_CONFIG.ELIGIBLE_LABEL : ACADEMIC_CONFIG.WARNING_LABEL}
                  </span>
                </div>
              </div>

              {/* Three Stat Blocks */}
              <div className="grid grid-cols-3 gap-2 mt-5 pt-4 border-t border-slate-100">
                <div className="p-2.5 bg-slate-50 rounded-lg text-center">
                  <span className="text-[11px] text-slate-500 block">Classes Attended</span>
                  <span className="text-base font-bold text-emerald-700 block mt-0.5">
                    {computedTotalAttended}
                  </span>
                </div>
                <div className="p-2.5 bg-slate-50 rounded-lg text-center">
                  <span className="text-[11px] text-slate-500 block">Classes Missed</span>
                  <span className="text-base font-bold text-rose-700 block mt-0.5">
                    {computedTotalMissed}
                  </span>
                </div>
                <div className="p-2.5 bg-slate-50 rounded-lg text-center">
                  <span className="text-[11px] text-slate-500 block">Total Classes</span>
                  <span className="text-base font-bold text-slate-900 block mt-0.5">
                    {computedTotalConducted}
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-indigo-600/80 font-medium mt-3">
                Click to explore monthly lecture attendance, daily schedules & missed sessions →
              </p>
            </button>

            {/* CLICKABLE ACADEMIC RESULTS SUMMARY CARD (User Item 10) */}
            <ExamResultsView
              results={examResults}
              compactSummaryOnly={true}
              onViewAll={() => setCurrentTab('marks')}
            />
          </div>

          {/* Quick Subject Attendance Overview */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Curriculum Subject Attendance
                </h4>
                <p className="text-xs text-slate-500">
                  Minimum requirement: {ACADEMIC_CONFIG.MIN_ATTENDANCE_REQUIREMENT}%. Click any subject to view absent dates.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCurrentTab('attendance')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
              >
                Detailed Calendar View →
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {subjectAttendance.map((sub) => {
                const eligible = ACADEMIC_CONFIG.isEligibleForExams(sub.percentage);
                return (
                  <button
                    key={sub.subjectId}
                    type="button"
                    onClick={() => setSelectedSubject(sub)}
                    className="p-3.5 bg-slate-50/80 hover:bg-slate-100/90 border border-slate-200 rounded-xl text-left transition group"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="text-[10px] font-mono font-bold text-slate-500 block">
                          {sub.subjectCode}
                        </span>
                        <h5 className="text-xs font-bold text-slate-900 group-hover:text-indigo-600 transition truncate max-w-[170px]">
                          {sub.subjectName}
                        </h5>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded leading-none ${
                          eligible ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {eligible ? 'ELIGIBLE' : ACADEMIC_CONFIG.WARNING_LABEL}
                      </span>
                    </div>

                    <div className="mt-3 flex items-baseline justify-between text-xs">
                      <span className="font-mono text-slate-600 font-semibold">
                        {sub.attendedSessions} / {sub.totalSessions} sessions
                      </span>
                      <span
                        className={`font-mono font-bold ${
                          eligible ? 'text-slate-800' : 'text-rose-700'
                        }`}
                      >
                        {sub.percentage}%
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden mt-2">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          eligible ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                        style={{ width: `${Math.min(100, sub.percentage)}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 2. MY ATTENDANCE TAB (Items 6, 7, 8, 9) */}
      {/* ========================================================= */}
      {currentTab === 'attendance' && (
        <div className="space-y-6">
          {/* Header & Sub-view Switcher */}
          <div className="p-5 bg-white border border-slate-200 rounded-xl shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Semester Attendance Record
              </span>
              <div className="text-2xl font-black text-slate-900 mt-1">
                {overallAttendancePercentage}% Cumulative Attendance
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {computedTotalAttended} of {computedTotalConducted} lectures attended across all enrolled subjects
              </p>
            </div>

            <div className="flex items-center space-x-2">
              <div className="bg-slate-100 p-1 rounded-lg flex items-center space-x-1">
                <button
                  type="button"
                  onClick={() => setAttendanceViewMode('calendar')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md flex items-center space-x-1.5 transition ${
                    attendanceViewMode === 'calendar'
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Monthly Calendar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAttendanceViewMode('trend')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md flex items-center space-x-1.5 transition ${
                    attendanceViewMode === 'trend'
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>Trend Graph</span>
                </button>
              </div>

              <span
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center space-x-1.5 ${
                  isAttendanceEligible
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    : 'bg-rose-100 text-rose-800 border border-rose-300'
                }`}
              >
                {isAttendanceEligible ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{ACADEMIC_CONFIG.ELIGIBLE_LABEL}</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-4 h-4" />
                    <span>{ACADEMIC_CONFIG.WARNING_LABEL}</span>
                  </>
                )}
              </span>
            </div>
          </div>

          {/* VIEW 1: MONTHLY CALENDAR (Items 6 & 7) */}
          {attendanceViewMode === 'calendar' && (
            <StudentAttendanceCalendar
              dailyRecords={dailyRecords || []}
              selectedDate={calendarSelectedDate}
              onDateChange={(dt) => setCalendarSelectedDate(dt)}
            />
          )}

          {/* VIEW 2: TREND LINE GRAPH */}
          {attendanceViewMode === 'trend' && (
            <AttendanceTrendChart
              studentId={student.id}
              departmentId={department.id}
              allowRoleFocus="STUDENT_ONLY"
              title="Attendance Percentage Trend Over Time"
              subtitle={`Recorded presence trajectory vs. ${ACADEMIC_CONFIG.MIN_ATTENDANCE_REQUIREMENT}% university threshold`}
            />
          )}

          {/* SUBJECT ATTENDANCE DRILL-DOWN LIST (Item 8 & 9) */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-100 bg-slate-50/60 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Subject-Wise Attendance Drill-Down
                </h4>
                <p className="text-xs text-slate-500">
                  Click any subject row to inspect teacher assignment, session counts, and absent dates
                </p>
              </div>
              <span className="text-[11px] text-slate-500 font-mono">
                Threshold: {ACADEMIC_CONFIG.MIN_ATTENDANCE_REQUIREMENT}% Minimum
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-[640px] w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Subject</th>
                    <th className="py-3 px-4">Assigned Faculty</th>
                    <th className="py-3 px-4 text-center">Attended</th>
                    <th className="py-3 px-4 text-center">Missed</th>
                    <th className="py-3 px-4 text-center">Total Sessions</th>
                    <th className="py-3 px-4 text-right">Attendance %</th>
                    <th className="py-3 px-4 text-center">Exam Eligibility</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subjectAttendance.map((sub) => {
                    const eligible = ACADEMIC_CONFIG.isEligibleForExams(sub.percentage);
                    return (
                      <tr
                        key={sub.subjectId}
                        onClick={() => setSelectedSubject(sub)}
                        className="hover:bg-indigo-50/50 cursor-pointer transition group"
                      >
                        <td className="py-3 px-4">
                          <span className="font-bold text-slate-900 group-hover:text-indigo-600 transition block">
                            {sub.subjectName}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">
                            {sub.subjectCode}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {sub.assignedTeacherName || 'Assigned Faculty'}
                        </td>
                        <td className="py-3 px-4 text-center font-bold text-emerald-700">
                          {sub.attendedSessions}
                        </td>
                        <td className="py-3 px-4 text-center font-bold text-rose-700">
                          {sub.absentSessions}
                        </td>
                        <td className="py-3 px-4 text-center text-slate-600">
                          {sub.totalSessions}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-slate-800">
                          {sub.percentage}%
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              eligible
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800 border border-rose-200'
                            }`}
                          >
                            {eligible ? ACADEMIC_CONFIG.ELIGIBLE_LABEL : ACADEMIC_CONFIG.WARNING_LABEL}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 3. MY MARKS / RESULTS TAB (Items 10, 11, 12) */}
      {/* ========================================================= */}
      {currentTab === 'marks' && (
        <ExamResultsView results={examResults} />
      )}

      {/* Subject Detail Drilldown Modal (Absent dates, etc.) */}
      <SubjectDetailModal
        isOpen={selectedSubject !== null}
        onClose={() => setSelectedSubject(null)}
        subject={selectedSubject}
        onSelectDate={(dt) => {
          setCurrentTab('attendance');
          setAttendanceViewMode('calendar');
          setCalendarSelectedDate(dt);
        }}
      />
    </div>
  );
};
