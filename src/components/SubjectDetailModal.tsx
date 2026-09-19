import React from 'react';
import { SubjectAttendanceSummary } from '../types.ts';
import { ACADEMIC_CONFIG } from '../config/academic.ts';
import {
  X,
  BookOpen,
  User,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Clock,
  GraduationCap,
} from 'lucide-react';

interface SubjectDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  subject: SubjectAttendanceSummary | null;
  onSelectDate?: (dateString: string) => void;
}

export const SubjectDetailModal: React.FC<SubjectDetailModalProps> = ({
  isOpen,
  onClose,
  subject,
  onSelectDate,
}) => {
  if (!isOpen || !subject) return null;

  const isEligible = ACADEMIC_CONFIG.isEligibleForExams(subject.percentage);
  const absentDates = subject.absentDates || [];

  const formatDisplayDate = (dateStr: string) => {
    try {
      const [year, month, day] = dateStr.split('-');
      const d = new Date(Number(year), Number(month) - 1, Number(day));
      return d.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-base font-bold text-white">{subject.subjectName}</h3>
                <span className="text-xs font-mono font-bold px-2 py-0.5 bg-indigo-900/80 text-indigo-200 border border-indigo-700/50 rounded">
                  {subject.subjectCode}
                </span>
              </div>
              <p className="text-xs text-slate-400 flex items-center space-x-1.5 mt-0.5">
                <User className="w-3.5 h-3.5 text-slate-400 inline" />
                <span>Teacher: {subject.assignedTeacherName || 'Assigned Faculty'}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Eligibility Alert Banner */}
          {!isEligible ? (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-start space-x-3 text-rose-900">
              <AlertTriangle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
              <div>
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-rose-700">
                    {ACADEMIC_CONFIG.WARNING_LABEL}
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 bg-rose-200/80 text-rose-900 rounded-full">
                    {subject.percentage}% &lt; {ACADEMIC_CONFIG.MIN_ATTENDANCE_REQUIREMENT}% Required
                  </span>
                </div>
                <p className="text-xs text-rose-800 mt-1">
                  Attendance is below the mandatory {ACADEMIC_CONFIG.MIN_ATTENDANCE_REQUIREMENT}% threshold. The student is currently in the shortage zone for this subject and at risk of semester examination debarment.
                </p>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start space-x-3 text-emerald-900">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
              <div>
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    {ACADEMIC_CONFIG.ELIGIBLE_LABEL}
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 bg-emerald-200/80 text-emerald-900 rounded-full">
                    {subject.percentage}% ≥ {ACADEMIC_CONFIG.MIN_ATTENDANCE_REQUIREMENT}%
                  </span>
                </div>
                <p className="text-xs text-emerald-800 mt-1">
                  Attendance is compliant with university examination eligibility regulations.
                </p>
              </div>
            </div>
          )}

          {/* Metric Stats Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-center">
              <span className="text-[11px] text-slate-500 font-medium block">Total Classes</span>
              <span className="text-lg font-bold text-slate-900 mt-0.5 block">{subject.totalSessions}</span>
            </div>
            <div className="p-3 bg-emerald-50/60 border border-emerald-200 rounded-lg text-center">
              <span className="text-[11px] text-emerald-700 font-medium block">Present</span>
              <span className="text-lg font-bold text-emerald-800 mt-0.5 block">{subject.attendedSessions}</span>
            </div>
            <div className="p-3 bg-rose-50/60 border border-rose-200 rounded-lg text-center">
              <span className="text-[11px] text-rose-700 font-medium block">Absent</span>
              <span className="text-lg font-bold text-rose-800 mt-0.5 block">{subject.absentSessions}</span>
            </div>
            <div
              className={`p-3 rounded-lg text-center border ${
                isEligible
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              <span className="text-[11px] font-medium block opacity-80">Attendance</span>
              <span className="text-lg font-bold mt-0.5 block">{subject.percentage}%</span>
            </div>
          </div>

          {/* Absent Dates Section */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center space-x-1.5">
                <Calendar className="w-4 h-4 text-slate-500" />
                <span>Absent Dates ({absentDates.length})</span>
              </h4>
              <span className="text-[11px] text-slate-500">
                {absentDates.length === 0 ? 'Full attendance recorded' : 'Unattended lecture sessions'}
              </span>
            </div>

            {absentDates.length === 0 ? (
              <div className="p-4 text-center bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600">
                No absent dates recorded for {subject.subjectName}. Perfect attendance!
              </div>
            ) : (
              <div className="border border-slate-200 rounded-lg overflow-hidden divide-y divide-slate-100 bg-white">
                <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
                  {absentDates.map((dateStr, idx) => (
                    <div
                      key={idx}
                      className="px-4 py-2.5 flex items-center justify-between text-xs hover:bg-slate-50/80 transition"
                    >
                      <div className="flex items-center space-x-2">
                        <span className="w-2 h-2 rounded-full bg-rose-500" />
                        <span className="font-mono font-medium text-slate-800">
                          {formatDisplayDate(dateStr)}
                        </span>
                        <span className="text-slate-400 text-[11px]">({dateStr})</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                          ABSENT
                        </span>
                        {onSelectDate && (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectDate(dateStr);
                              onClose();
                            }}
                            className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 hover:underline ml-1"
                          >
                            View Day →
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition shadow-xs"
          >
            Close Subject Record
          </button>
        </div>
      </div>
    </div>
  );
};
