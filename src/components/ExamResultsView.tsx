import React, { useState, useMemo } from 'react';
import { ExamAssessment, Subject } from '../types.ts';
import { ACADEMIC_CONFIG } from '../config/academic.ts';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  XCircle,
  ChevronRight,
  X,
  FileText,
  TrendingUp,
  Percent,
} from 'lucide-react';

export interface ExamResultItem {
  exam: ExamAssessment;
  subject: Subject;
  markObtained: number;
  maximumMark: number;
  percentage: number;
  grade: string;
  passed: boolean;
}

interface ExamResultsViewProps {
  results: ExamResultItem[];
  compactSummaryOnly?: boolean;
  onViewAll?: () => void;
}

export interface GroupedExamAssessment {
  examId: string;
  examName: string;
  examDate: string;
  items: ExamResultItem[];
  totalObtained: number;
  totalMaximum: number;
  percentage: number;
  grade: string;
  passedAll: boolean;
}

export const ExamResultsView: React.FC<ExamResultsViewProps> = ({
  results,
  compactSummaryOnly = false,
  onViewAll,
}) => {
  // Group marks strictly by examination name
  const groupedExams: GroupedExamAssessment[] = useMemo(() => {
    const map = new Map<string, ExamResultItem[]>();

    (results || []).forEach((item) => {
      const examName = item.exam?.name || 'Examination';
      const list = map.get(examName) || [];
      list.push(item);
      map.set(examName, list);
    });

    const groups: GroupedExamAssessment[] = [];

    map.forEach((items, examName) => {
      // Sort items by subject code/name
      items.sort((a, b) => a.subject.name.localeCompare(b.subject.name));

      let totalObtained = 0;
      let totalMaximum = 0;
      let passedAll = true;

      items.forEach((it) => {
        totalObtained += it.markObtained;
        totalMaximum += it.maximumMark;
        if (!it.passed) passedAll = false;
      });

      const percentage =
        totalMaximum > 0
          ? Math.round((totalObtained / totalMaximum) * 1000) / 10
          : 0;

      const { grade } = ACADEMIC_CONFIG.calculateGrade(percentage);

      groups.push({
        examId: items[0]?.exam?.id || examName,
        examName,
        examDate: items[0]?.exam?.examDate || '',
        items,
        totalObtained,
        totalMaximum,
        percentage,
        grade,
        passedAll,
      });
    });

    // Sort by exam date descending if available
    return groups.sort((a, b) => b.examDate.localeCompare(a.examDate));
  }, [results]);

  const [selectedExam, setSelectedExam] = useState<GroupedExamAssessment | null>(null);

  const distinctSubjectsCount = useMemo(() => {
    return new Set(results.map((r) => r.subject?.id)).size;
  }, [results]);

  const latestExamName = groupedExams[0]?.examName || 'Internal Examination II';

  // Compact card (used on Student Dashboard overview)
  if (compactSummaryOnly) {
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={onViewAll}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onViewAll?.();
          }
        }}
        className="bg-white border border-slate-200 rounded-xl p-5 hover:border-indigo-400 hover:shadow-md transition cursor-pointer group text-left w-full focus:outline-none focus:ring-2 focus:ring-indigo-500"
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              ACADEMIC RESULTS
            </span>
          </div>
          <span className="text-xs font-semibold text-indigo-600 group-hover:translate-x-0.5 transition flex items-center space-x-1">
            <span>View Results</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-3">
          <div>
            <span className="text-[11px] text-slate-500 block">Exams Completed</span>
            <span className="text-xl font-bold text-slate-900 block">{groupedExams.length}</span>
          </div>
          <div>
            <span className="text-[11px] text-slate-500 block">Subjects Evaluated</span>
            <span className="text-xl font-bold text-slate-900 block">{distinctSubjectsCount}</span>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
          <span className="text-slate-500">Latest Exam:</span>
          <span className="font-semibold text-slate-800">{latestExamName}</span>
        </div>
      </div>
    );
  }

  // Full Exams List & Interactive Drilldown View
  return (
    <div className="space-y-6">
      {/* Top Academic Results Summary Card */}
      <div className="bg-gradient-to-br from-indigo-900 via-slate-900 to-slate-950 text-white rounded-xl p-6 shadow-sm border border-indigo-950">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <Award className="w-5 h-5 text-indigo-400" />
              <h3 className="text-lg font-bold text-white tracking-tight">ACADEMIC RESULTS</h3>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Official examination assessments, verified scorecards & per-exam performance totals
            </p>
          </div>

          <div className="flex items-center space-x-4 bg-white/10 backdrop-blur-xs px-4 py-2.5 rounded-lg border border-white/10">
            <div>
              <span className="text-[10px] text-slate-300 uppercase tracking-wider block">Exams Completed</span>
              <span className="text-lg font-bold text-white">{groupedExams.length}</span>
            </div>
            <div className="h-7 w-px bg-white/20" />
            <div>
              <span className="text-[10px] text-slate-300 uppercase tracking-wider block">Subjects</span>
              <span className="text-lg font-bold text-white">{distinctSubjectsCount}</span>
            </div>
            <div className="h-7 w-px bg-white/20" />
            <div>
              <span className="text-[10px] text-slate-300 uppercase tracking-wider block">Latest Assessment</span>
              <span className="text-xs font-semibold text-indigo-200 truncate block max-w-[140px]">
                {latestExamName}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* List of Clickable Exams */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Completed Examinations ({groupedExams.length})
          </h4>
          <span className="text-[11px] text-slate-500">
            Click any examination to inspect subject mark breakdown
          </span>
        </div>

        {groupedExams.length === 0 ? (
          <div className="p-8 text-center bg-white border border-slate-200 rounded-xl text-xs text-slate-500">
            No examination marks have been entered or finalized yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {groupedExams.map((group) => (
              <button
                key={group.examName}
                type="button"
                onClick={() => setSelectedExam(group)}
                className="bg-white border border-slate-200 hover:border-indigo-500 hover:shadow-md rounded-xl p-5 text-left transition group relative overflow-hidden"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 inline-block mb-1.5">
                      Assessment
                    </span>
                    <h5 className="text-base font-bold text-slate-900 group-hover:text-indigo-600 transition">
                      {group.examName}
                    </h5>
                    <div className="flex items-center space-x-2 text-xs text-slate-500 mt-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>{group.examDate || 'Term Assessment'}</span>
                      <span>•</span>
                      <span>{group.items.length} Subjects</span>
                    </div>
                  </div>

                  <div className="text-right">
                    <span
                      className={`text-xs font-bold px-2 py-1 rounded-full inline-block ${
                        group.grade === 'S' || group.grade === 'A'
                          ? 'bg-indigo-100 text-indigo-800'
                          : group.grade === 'B' || group.grade === 'C'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      Grade {group.grade}
                    </span>
                  </div>
                </div>

                {/* Score summary line */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-slate-500">Exam Total: </span>
                    <span className="font-mono font-bold text-slate-900">
                      {group.totalObtained} / {group.totalMaximum}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Percentage: </span>
                    <span className="font-bold text-indigo-700">{group.percentage}%</span>
                  </div>
                  <div className="text-indigo-600 font-semibold group-hover:translate-x-0.5 transition flex items-center space-x-1">
                    <span>Inspect</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* EXAM DETAIL MODAL */}
      {selectedExam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 flex items-center justify-center">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold uppercase tracking-tight text-white">
                    {selectedExam.examName}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Subject marks, evaluation breakdown & isolated examination total
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedExam(null)}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Subject Marks Table */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center space-x-1.5">
                    <BookOpen className="w-4 h-4 text-slate-500" />
                    <span>Subject Marks</span>
                  </h4>
                  <span className="text-[11px] text-slate-500 font-mono">
                    {selectedExam.items.length} Subjects Evaluated
                  </span>
                </div>

                <div className="border border-slate-200 rounded-lg overflow-hidden bg-white shadow-xs">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-4">Subject</th>
                        <th className="py-2.5 px-3 text-center">Score</th>
                        <th className="py-2.5 px-3 text-center">Percentage</th>
                        <th className="py-2.5 px-3 text-center">Grade</th>
                        <th className="py-2.5 px-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedExam.items.map((item, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/80 transition">
                          <td className="py-3 px-4">
                            <span className="font-bold text-slate-900 block">{item.subject.name}</span>
                            <span className="text-[11px] font-mono text-slate-400">{item.subject.code}</span>
                          </td>
                          <td className="py-3 px-3 text-center font-mono font-bold text-slate-900">
                            {item.markObtained} <span className="text-slate-400 font-normal">/ {item.maximumMark}</span>
                          </td>
                          <td className="py-3 px-3 text-center font-mono text-slate-700">
                            {item.percentage}%
                          </td>
                          <td className="py-3 px-3 text-center">
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                item.grade === 'S' || item.grade === 'A'
                                  ? 'bg-indigo-100 text-indigo-800'
                                  : item.grade === 'B' || item.grade === 'C'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {item.grade}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-center">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold inline-flex items-center space-x-1 ${
                                item.passed
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {item.passed ? (
                                <>
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>PASS</span>
                                </>
                              ) : (
                                <>
                                  <XCircle className="w-3 h-3" />
                                  <span>FAIL</span>
                                </>
                              )}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* STRICT PER-EXAM TOTALS BOX */}
              <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    EXAMINATION SCORE SUMMARY
                  </span>
                  <span className="text-[11px] text-slate-500 italic">
                    Strict isolation: Belongs to {selectedExam.examName} only
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3 bg-white border border-slate-200 rounded-lg text-center shadow-xs">
                    <span className="text-[11px] text-slate-500 font-medium block">Total Marks</span>
                    <span className="text-lg font-bold font-mono text-slate-900 mt-0.5 block">
                      {selectedExam.totalObtained} / {selectedExam.totalMaximum}
                    </span>
                  </div>

                  <div className="p-3 bg-white border border-slate-200 rounded-lg text-center shadow-xs">
                    <span className="text-[11px] text-slate-500 font-medium block">Percentage</span>
                    <span className="text-lg font-bold text-indigo-700 mt-0.5 block">
                      {selectedExam.percentage}%
                    </span>
                  </div>

                  <div className="p-3 bg-white border border-slate-200 rounded-lg text-center shadow-xs">
                    <span className="text-[11px] text-slate-500 font-medium block">Grade</span>
                    <span className="text-lg font-bold text-emerald-700 mt-0.5 block">
                      {selectedExam.grade}
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-500">
                  * Note: As per institutional academic regulations, totals and percentages are calculated exclusively across marks belonging to the same examination. Unrelated assessments are not merged.
                </p>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedExam(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition shadow-xs"
              >
                Close Examination
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
