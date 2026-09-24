import React, { useState, useEffect } from 'react';
import { api } from '../lib/api.ts';
import {
  CalendarCheck,
  Users,
  AlertTriangle,
  RefreshCw,
  Search,
  BookOpen,
  CheckCircle2,
  FileSpreadsheet,
} from 'lucide-react';

interface ClassAttendanceOverviewViewProps {
  classId?: string;
}

export const ClassAttendanceOverviewView: React.FC<ClassAttendanceOverviewViewProps> = ({ classId }) => {
  const [data, setData] = useState<{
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
  } | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeSubTab, setActiveSubTab] = useState<'students' | 'sessions'>('students');

  const loadOverview = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getClassAttendanceOverview(classId);
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Failed to load class attendance overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, [classId]);

  if (loading) {
    return (
      <div className="py-16 text-center text-slate-400 bg-white rounded-2xl border border-slate-200 shadow-xs">
        <RefreshCw className="w-8 h-8 mx-auto animate-spin mb-3 text-indigo-600" />
        <p className="text-sm font-semibold text-slate-700">Loading Class Attendance Overview...</p>
        <p className="text-xs text-slate-400 mt-1">Aggregating subject sessions and student percentages</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-8 bg-white rounded-2xl border border-rose-200 text-center shadow-xs">
        <AlertTriangle className="w-10 h-10 mx-auto text-rose-500 mb-3" />
        <h3 className="text-base font-bold text-slate-900">Attendance Overview Unavailable</h3>
        <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">{error || 'No active Class Teacher assignment found.'}</p>
        <button
          onClick={loadOverview}
          className="mt-4 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-xs"
        >
          Try Again
        </button>
      </div>
    );
  }

  const { classDetails, totalSessions, sessions, studentSummaries } = data;

  const totalStudents = studentSummaries.length;
  const shortageCount = studentSummaries.filter((s) => s.isShortage).length;
  const averagePct =
    totalStudents > 0
      ? Math.round(
          studentSummaries.reduce((acc, s) => acc + s.overallPercentage, 0) / totalStudents
        )
      : 100;

  const filteredStudents = studentSummaries.filter(
    (s) =>
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.registerNumber.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-6 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl shadow-sm border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-emerald-500/20 text-emerald-300 rounded border border-emerald-500/30">
              Class Teacher Ownership
            </span>
            <span className="text-xs text-slate-400">•</span>
            <span className="text-xs text-slate-300 font-medium">
              {classDetails.departmentName || 'Department'}
            </span>
          </div>
          <h2 className="text-xl font-extrabold tracking-tight mt-1 text-white">
            {classDetails.name} — Attendance Overview
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            Year {classDetails.academicYear} • Semester {classDetails.semester} • All Subject Attendance Centralized
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={loadOverview}
            className="flex items-center space-x-1.5 px-3 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-semibold transition border border-white/10"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Overview</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Class Sessions</span>
            <CalendarCheck className="w-5 h-5 text-indigo-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">{totalSessions}</div>
          <p className="text-xs text-slate-500 mt-0.5">Across all curriculum subjects</p>
        </div>

        <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Class Attendance Average</span>
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            <span className={averagePct >= 75 ? 'text-emerald-600' : 'text-rose-600'}>{averagePct}%</span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">{totalStudents} active students in batch</p>
        </div>

        <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Attendance Shortage (&lt;75%)</span>
            <AlertTriangle className="w-5 h-5 text-amber-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">
            <span className={shortageCount > 0 ? 'text-amber-600' : 'text-slate-900'}>{shortageCount}</span>
            <span className="text-xs font-medium text-slate-400 ml-1.5">Students At Risk</span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">Requires Class Teacher review</p>
        </div>
      </div>

      {/* Sub Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center bg-slate-100 p-1 rounded-xl">
            <button
              onClick={() => setActiveSubTab('students')}
              className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeSubTab === 'students'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Student Attendance Percentages ({totalStudents})</span>
            </button>
            <button
              onClick={() => setActiveSubTab('sessions')}
              className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeSubTab === 'sessions'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarCheck className="w-3.5 h-3.5" />
              <span>All Subject Sessions Log ({totalSessions})</span>
            </button>
          </div>

          {activeSubTab === 'students' && (
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search student or register #..."
                className="pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 w-full sm:w-64"
              />
            </div>
          )}
        </div>

        {activeSubTab === 'students' ? (
          /* Student Cumulative Percentages Table */
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-y border-slate-200 text-slate-600 uppercase tracking-wider font-semibold">
                  <th className="py-3 px-3">Student Name</th>
                  <th className="py-3 px-3">Register Number</th>
                  <th className="py-3 px-3 text-center">Total Sessions</th>
                  <th className="py-3 px-3 text-center">Attended</th>
                  <th className="py-3 px-3 text-center">Absent</th>
                  <th className="py-3 px-3 text-center">Overall %</th>
                  <th className="py-3 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      No students found matching filter.
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900">{s.name}</div>
                        <div className="text-[11px] text-slate-400">{s.email}</div>
                      </td>
                      <td className="py-3 px-3 font-mono font-medium text-slate-700">
                        {s.registerNumber}
                      </td>
                      <td className="py-3 px-3 text-center font-semibold text-slate-700">
                        {s.totalSessions}
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-emerald-600">
                        {s.attendedSessions}
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-rose-600">
                        {s.absentSessions}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <div className="inline-flex items-center space-x-2">
                          <span
                            className={`font-black font-mono text-xs ${
                              s.overallPercentage >= 75 ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {s.overallPercentage}%
                          </span>
                          <div className="w-16 h-2 bg-slate-200 rounded-full overflow-hidden hidden sm:block">
                            <div
                              className={`h-full rounded-full ${
                                s.overallPercentage >= 75 ? 'bg-emerald-500' : 'bg-rose-500'
                              }`}
                              style={{ width: `${Math.min(100, s.overallPercentage)}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center">
                        {s.isShortage ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                            Shortage Warning
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                            Eligible (&ge;75%)
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          /* All Subject Sessions for this Class */
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-y border-slate-200 text-slate-600 uppercase tracking-wider font-semibold">
                  <th className="py-3 px-3">Date & Slot</th>
                  <th className="py-3 px-3">Subject</th>
                  <th className="py-3 px-3">Teacher / Submitter</th>
                  <th className="py-3 px-3 text-center">Present / Total</th>
                  <th className="py-3 px-3 text-center">Attendance Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sessions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      No attendance sessions recorded for this class yet.
                    </td>
                  </tr>
                ) : (
                  sessions.map((sess) => {
                    const rate =
                      sess.totalStudents > 0
                        ? Math.round((sess.presentCount / sess.totalStudents) * 100)
                        : 0;
                    return (
                      <tr key={sess.id} className="hover:bg-slate-50/70 transition">
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900">{sess.date}</div>
                          <div className="text-[11px] text-slate-500">{sess.timeSlot}</div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-900">{sess.subjectName || 'Subject'}</div>
                          <div className="text-[11px] font-mono text-slate-500">{sess.subjectCode}</div>
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-medium text-slate-800">{sess.facultyName}</span>
                        </td>
                        <td className="py-3 px-3 text-center font-semibold text-slate-700">
                          {sess.presentCount} / {sess.totalStudents}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`font-black font-mono text-xs px-2 py-0.5 rounded ${
                              rate >= 75
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {rate}%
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
    </div>
  );
};
