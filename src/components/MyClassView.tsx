import React, { useState, useEffect } from 'react';
import { api } from '../lib/api.ts';
import { Student, ClassSection, Department } from '../types.ts';
import {
  Layers,
  Users,
  GraduationCap,
  CalendarCheck,
  Award,
  KeyRound,
  Search,
  RefreshCw,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';

interface MyClassViewProps {
  onNavigateTab: (tab: string) => void;
}

export const MyClassView: React.FC<MyClassViewProps> = ({ onNavigateTab }) => {
  const [classData, setClassData] = useState<{
    classDetails: {
      id: string;
      name: string;
      departmentId: string;
      departmentName?: string;
      academicYear: number;
      semester: number;
    };
    totalSessions: number;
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

  const loadMyClass = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getClassAttendanceOverview();
      setClassData(res);
    } catch (err: any) {
      setError(err.message || 'Failed to load My Class details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMyClass();
  }, []);

  if (loading) {
    return (
      <div className="py-16 text-center text-slate-400 bg-white rounded-2xl border border-slate-200 shadow-xs">
        <RefreshCw className="w-8 h-8 mx-auto animate-spin mb-3 text-indigo-600" />
        <p className="text-sm font-semibold text-slate-700">Loading My Class Data...</p>
      </div>
    );
  }

  if (error || !classData) {
    return (
      <div className="p-8 bg-white rounded-2xl border border-amber-200 text-center shadow-xs">
        <Layers className="w-10 h-10 mx-auto text-amber-500 mb-3" />
        <h3 className="text-base font-bold text-slate-900">No Active Class Teacher Assignment</h3>
        <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
          {error || 'You are not officially designated as the Class Teacher for any active class.'}
        </p>
      </div>
    );
  }

  const { classDetails, totalSessions, studentSummaries } = classData;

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
              Assigned Class Teacher
            </span>
            <span className="text-xs text-slate-400">•</span>
            <span className="text-xs text-slate-300 font-medium">
              {classDetails.departmentName || 'Department'}
            </span>
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight mt-1 text-white">
            {classDetails.name}
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            Year {classDetails.academicYear} • Semester {classDetails.semester} • Administrative Batch Owner
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => onNavigateTab('class-attendance')}
            className="flex items-center space-x-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-xs transition"
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            <span>Attendance Overview</span>
          </button>
          <button
            onClick={() => onNavigateTab('exams')}
            className="flex items-center space-x-1.5 px-3 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-semibold transition border border-white/10"
          >
            <Award className="w-3.5 h-3.5" />
            <span>Marks Entry</span>
          </button>
          <button
            onClick={() => onNavigateTab('credentials')}
            className="flex items-center space-x-1.5 px-3 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-semibold transition border border-white/10"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Student Credentials</span>
          </button>
        </div>
      </div>

      {/* Class Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Enrolled</span>
            <Users className="w-5 h-5 text-indigo-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">{studentSummaries.length}</div>
          <p className="text-xs text-slate-500 mt-0.5">Students in your batch</p>
        </div>

        <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Curriculum Sessions</span>
            <CalendarCheck className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">{totalSessions}</div>
          <p className="text-xs text-slate-500 mt-0.5">Lectures recorded to date</p>
        </div>

        <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Authority Level</span>
            <ShieldCheck className="w-5 h-5 text-purple-600" />
          </div>
          <div className="text-base font-bold text-purple-700 mt-2">Class Teacher Exclusive</div>
          <p className="text-xs text-slate-500 mt-0.5">Sole authority for marks entry</p>
        </div>
      </div>

      {/* Student Roster Table */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Enrolled Student Roster</h3>
            <p className="text-xs text-slate-500">Students officially registered in your class</p>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name or register #..."
              className="pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 w-full sm:w-64"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-y border-slate-200 text-slate-600 uppercase tracking-wider font-semibold">
                <th className="py-3 px-3">Student Name</th>
                <th className="py-3 px-3">Register Number</th>
                <th className="py-3 px-3 text-center">Attended / Total</th>
                <th className="py-3 px-3 text-center">Attendance %</th>
                <th className="py-3 px-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    No students found matching search.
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
                      {s.attendedSessions} / {s.totalSessions}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`font-black font-mono text-xs ${
                          s.overallPercentage >= 75 ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {s.overallPercentage}%
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center">
                      {s.isShortage ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                          Shortage
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          Good Standing
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
