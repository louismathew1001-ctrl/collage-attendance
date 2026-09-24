import React from 'react';
import {
  BookOpen,
  CalendarCheck,
  GraduationCap,
  Clock,
  CheckCircle2,
  ShieldCheck,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';

interface TeachingAssignmentItem {
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  semester?: number;
  isSubstitute?: boolean;
  substituteReason?: string;
}

interface TeachingAssignmentsViewProps {
  assignments: TeachingAssignmentItem[];
  onTakeAttendanceForAssignment: (classId: string, subjectId: string) => void;
}

export const TeachingAssignmentsView: React.FC<TeachingAssignmentsViewProps> = ({
  assignments,
  onTakeAttendanceForAssignment,
}) => {
  const regularAssignments = assignments.filter((a) => !a.isSubstitute);
  const substituteAssignments = assignments.filter((a) => a.isSubstitute);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-6 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl shadow-sm border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-indigo-500/20 text-indigo-300 rounded border border-indigo-500/30">
              Teaching Roster
            </span>
            <span className="text-xs text-slate-400">•</span>
            <span className="text-xs text-slate-300 font-medium">Faculty Teaching Responsibilities</span>
          </div>
          <h2 className="text-xl font-extrabold tracking-tight mt-1 text-white">
            My Teaching Assignments ({assignments.length})
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            Subject Teachers may take attendance for any assigned class or active substitute lecture.
          </p>
        </div>
      </div>

      {/* Substitute Assignments Alert Banner (if any) */}
      {substituteAssignments.length > 0 && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-start space-x-3">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900">
            <strong className="font-bold">Active Temporary Substitute Assignment:</strong>
            <p className="mt-0.5 text-amber-800">
              You are officially authorized to take attendance as a substitute for {substituteAssignments.length} class lecture(s). Note: Substitution grants temporary attendance-taking authority only, not Class Teacher rights.
            </p>
          </div>
        </div>
      )}

      {/* Assignments Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {assignments.length === 0 ? (
          <div className="col-span-full py-16 text-center text-slate-400 bg-white rounded-2xl border border-slate-200 p-8 shadow-xs">
            <BookOpen className="w-10 h-10 mx-auto opacity-30 mb-2" />
            <p className="text-sm font-semibold text-slate-700">No Teaching Assignments Found</p>
            <p className="text-xs text-slate-400 mt-1">
              Contact your Head of Department (HOD) to be assigned subjects and classes.
            </p>
          </div>
        ) : (
          assignments.map((assign, idx) => (
            <div
              key={`${assign.classId}-${assign.subjectId}-${idx}`}
              className={`p-5 bg-white border rounded-2xl shadow-xs space-y-4 flex flex-col justify-between transition hover:shadow-md ${
                assign.isSubstitute ? 'border-amber-300 bg-amber-50/20' : 'border-slate-200'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 bg-indigo-50 text-indigo-700 rounded-lg">
                    {assign.className}
                  </span>
                  {assign.isSubstitute ? (
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-100 text-amber-800 rounded border border-amber-300">
                      Temporary Substitute
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded border border-emerald-300">
                      Curriculum Faculty
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="text-base font-bold text-slate-900 leading-snug">{assign.subjectName}</h3>
                  <p className="text-xs font-mono font-medium text-slate-500 mt-0.5">{assign.subjectCode}</p>
                </div>

                {assign.semester && (
                  <div className="text-xs text-slate-500 flex items-center space-x-1.5">
                    <GraduationCap className="w-3.5 h-3.5 text-slate-400" />
                    <span>Semester {assign.semester}</span>
                  </div>
                )}

                {assign.isSubstitute && assign.substituteReason && (
                  <div className="p-2.5 bg-amber-50 rounded-lg text-[11px] text-amber-800 border border-amber-200">
                    <span className="font-bold">Authorized Reason:</span> {assign.substituteReason}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100">
                <button
                  onClick={() => onTakeAttendanceForAssignment(assign.classId, assign.subjectId)}
                  className="w-full flex items-center justify-center space-x-2 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-xs transition"
                >
                  <CalendarCheck className="w-3.5 h-3.5" />
                  <span>Record Class Attendance</span>
                  <ArrowRight className="w-3.5 h-3.5 ml-1 opacity-70" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
