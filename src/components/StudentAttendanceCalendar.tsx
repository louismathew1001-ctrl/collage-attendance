import React, { useState, useMemo } from 'react';
import { AttendanceStatus } from '../types.ts';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Clock,
  User,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  BookOpen,
  Info,
  X,
} from 'lucide-react';

export interface DailyAttendanceSession {
  date: string;
  timeSlot: string;
  subjectId: string;
  subjectName: string;
  subjectCode?: string;
  teacherName?: string;
  status: AttendanceStatus;
}

interface StudentAttendanceCalendarProps {
  dailyRecords: DailyAttendanceSession[];
  selectedDate?: string | null;
  onDateChange?: (dateStr: string | null) => void;
}

export type DayAttendanceCategory = 'PRESENT' | 'PARTIAL' | 'ABSENT' | 'NO_CLASSES';

export const StudentAttendanceCalendar: React.FC<StudentAttendanceCalendarProps> = ({
  dailyRecords,
  selectedDate: propSelectedDate,
  onDateChange,
}) => {
  // Calendar month state: Default to September 2026 (the active academic semester in seeds)
  const defaultDate = useMemo(() => {
    if (dailyRecords && dailyRecords.length > 0) {
      const dates = dailyRecords.map((r) => r.date).sort();
      const latest = dates[dates.length - 1];
      const [y, m] = latest.split('-');
      return new Date(Number(y), Number(m) - 1, 1);
    }
    return new Date(2026, 8, 1); // Sept 2026
  }, [dailyRecords]);

  const [currentMonth, setCurrentMonth] = useState<Date>(defaultDate);
  const [internalSelectedDate, setInternalSelectedDate] = useState<string | null>(
    propSelectedDate || null,
  );

  const activeSelectedDate = propSelectedDate !== undefined ? propSelectedDate : internalSelectedDate;

  const handleSelectDate = (dateStr: string | null) => {
    setInternalSelectedDate(dateStr);
    if (onDateChange) onDateChange(dateStr);
  };

  // Group records by YYYY-MM-DD
  const recordsByDate = useMemo(() => {
    const map = new Map<string, DailyAttendanceSession[]>();
    (dailyRecords || []).forEach((r) => {
      const list = map.get(r.date) || [];
      list.push(r);
      map.set(r.date, list);
    });
    return map;
  }, [dailyRecords]);

  const handlePrevMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
  };

  const handleGoToday = () => {
    // Navigate to default semester active month (or today)
    setCurrentMonth(defaultDate);
  };

  // Month grid generation
  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();

  const monthName = currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const firstDayOfWeek = new Date(year, month, 1).getDay(); // 0 = Sun, 1 = Mon ...
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Selected date detail records
  const selectedDayRecords = useMemo(() => {
    if (!activeSelectedDate) return [];
    return (recordsByDate.get(activeSelectedDate) || []).slice().sort((a, b) => a.timeSlot.localeCompare(b.timeSlot));
  }, [activeSelectedDate, recordsByDate]);

  const selectedDayStats = useMemo(() => {
    const total = selectedDayRecords.length;
    const present = selectedDayRecords.filter((r) => r.status === 'PRESENT').length;
    const absent = total - present;
    const missed = selectedDayRecords.filter((r) => r.status === 'ABSENT');
    return { total, present, absent, missed };
  }, [selectedDayRecords]);

  const formatHeaderDate = (dateStr: string) => {
    try {
      const [y, m, d] = dateStr.split('-');
      const dt = new Date(Number(y), Number(m) - 1, Number(d));
      return dt.toLocaleDateString('en-US', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Controls & Month Navigator */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <CalendarIcon className="w-5 h-5 text-indigo-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">{monthName}</h3>
              <p className="text-xs text-slate-500">
                Click any calendar date to inspect lecture attendance & missed sessions
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 transition"
              title="Previous Month"
              aria-label="Previous Month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleGoToday}
              className="px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-100 transition"
            >
              Current Semester
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 transition"
              title="Next Month"
              aria-label="Next Month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Legend */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-3 sm:gap-6 text-xs text-slate-600">
          <div className="flex items-center space-x-1.5">
            <span className="w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-emerald-200 inline-block" />
            <span className="font-medium text-slate-700">Present</span>
            <span className="text-[11px] text-slate-400">(Attended all classes)</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-3 h-3 rounded-full bg-amber-500 ring-2 ring-amber-200 inline-block" />
            <span className="font-medium text-slate-700">Partial Attendance</span>
            <span className="text-[11px] text-slate-400">(Attended some, missed others)</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-3 h-3 rounded-full bg-rose-500 ring-2 ring-rose-200 inline-block" />
            <span className="font-medium text-slate-700">Absent</span>
            <span className="text-[11px] text-slate-400">(Missed all classes)</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-3 h-3 rounded-full bg-slate-200 inline-block" />
            <span className="font-medium text-slate-500">No Classes</span>
            <span className="text-[11px] text-slate-400">(Holiday / Weekend)</span>
          </div>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
        {/* Weekday headers */}
        <div className="grid grid-cols-7 bg-slate-50 border-b border-slate-200 text-center text-xs font-bold text-slate-600 py-2.5">
          <span>Sun</span>
          <span>Mon</span>
          <span>Tue</span>
          <span>Wed</span>
          <span>Thu</span>
          <span>Fri</span>
          <span>Sat</span>
        </div>

        {/* Days grid */}
        <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
          {/* Empty cells before month start */}
          {Array.from({ length: firstDayOfWeek }).map((_, i) => (
            <div key={`empty-${i}`} className="h-20 sm:h-24 bg-slate-50/40 p-2 opacity-30" />
          ))}

          {/* Month days */}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const dayNum = i + 1;
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
            const sessions = recordsByDate.get(dateStr) || [];
            const total = sessions.length;
            const present = sessions.filter((s) => s.status === 'PRESENT').length;
            const absent = total - present;

            let category: DayAttendanceCategory = 'NO_CLASSES';
            if (total > 0) {
              if (absent === 0) {
                category = 'PRESENT';
              } else if (present === 0) {
                category = 'ABSENT';
              } else {
                category = 'PARTIAL';
              }
            }

            const isSelected = activeSelectedDate === dateStr;

            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => handleSelectDate(isSelected ? null : dateStr)}
                className={`h-20 sm:h-24 p-2 text-left flex flex-col justify-between transition group relative outline-none ${
                  isSelected
                    ? 'ring-2 ring-indigo-600 bg-indigo-50/60 z-10'
                    : 'hover:bg-slate-50/90'
                } ${
                  category === 'PRESENT'
                    ? 'bg-emerald-50/25'
                    : category === 'PARTIAL'
                    ? 'bg-amber-50/30'
                    : category === 'ABSENT'
                    ? 'bg-rose-50/30'
                    : 'bg-white'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span
                    className={`text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center ${
                      isSelected
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-slate-700 group-hover:text-slate-900'
                    }`}
                  >
                    {dayNum}
                  </span>

                  {category === 'PRESENT' && (
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-emerald-200" title="Present (All classes attended)" />
                  )}
                  {category === 'PARTIAL' && (
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500 ring-2 ring-amber-200" title="Partial Attendance" />
                  )}
                  {category === 'ABSENT' && (
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-rose-200" title="Absent (All classes missed)" />
                  )}
                </div>

                {/* Day status summary pill */}
                <div className="w-full text-left">
                  {total > 0 ? (
                    <div className="space-y-0.5">
                      <span
                        className={`inline-block text-[10px] font-bold px-1.5 py-0.5 rounded leading-none ${
                          category === 'PRESENT'
                            ? 'bg-emerald-100 text-emerald-800'
                            : category === 'PARTIAL'
                            ? 'bg-amber-100 text-amber-900 font-bold'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {category === 'PRESENT'
                          ? 'Present'
                          : category === 'PARTIAL'
                          ? 'Partial'
                          : 'Absent'}
                      </span>
                      <span className="block text-[10px] text-slate-500 font-mono">
                        {present}/{total} attended
                      </span>
                    </div>
                  ) : (
                    <span className="text-[10px] text-slate-400 italic">No classes</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Class Attendance Detail Panel */}
      {activeSelectedDate && (
        <div className="bg-white border-2 border-indigo-200 rounded-xl overflow-hidden shadow-md animate-in fade-in slide-in-from-top-2 duration-150">
          {/* Header */}
          <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-lg bg-indigo-600/30 text-indigo-300 border border-indigo-400/30 flex items-center justify-center">
                <CalendarIcon className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm sm:text-base font-bold text-white">
                  {formatHeaderDate(activeSelectedDate)}
                </h4>
                <p className="text-xs text-slate-400">Classroom session log & faculty recorded attendance</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleSelectDate(null)}
              className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition"
              aria-label="Close day details"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 space-y-6">
            {/* Daily Summary Statistics */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-center">
                <span className="text-xs text-slate-500 font-medium block">Classes Conducted</span>
                <span className="text-lg font-bold text-slate-900 mt-0.5 block">{selectedDayStats.total}</span>
              </div>
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-center">
                <span className="text-xs text-emerald-700 font-medium block">Present</span>
                <span className="text-lg font-bold text-emerald-800 mt-0.5 block">{selectedDayStats.present}</span>
              </div>
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-center">
                <span className="text-xs text-rose-700 font-medium block">Absent</span>
                <span className="text-lg font-bold text-rose-800 mt-0.5 block">{selectedDayStats.absent}</span>
              </div>
            </div>

            {/* MISSED CLASSES ALERT (If any absent session on this date) */}
            {selectedDayStats.missed.length > 0 && (
              <div className="p-4 bg-rose-50 border border-rose-300 rounded-xl space-y-2.5 text-rose-900">
                <div className="flex items-center space-x-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                  <h5 className="text-xs font-bold uppercase tracking-wider text-rose-800">
                    MISSED CLASSES ({selectedDayStats.missed.length})
                  </h5>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {selectedDayStats.missed.map((m, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 bg-white border border-rose-200 rounded-lg shadow-xs flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-bold text-slate-900 block">{m.subjectName}</span>
                        <div className="flex items-center space-x-2 text-[11px] text-slate-500 mt-0.5">
                          <span className="flex items-center space-x-1">
                            <Clock className="w-3 h-3 text-slate-400" />
                            <span>{m.timeSlot}</span>
                          </span>
                          <span>•</span>
                          <span className="flex items-center space-x-1">
                            <User className="w-3 h-3 text-slate-400" />
                            <span>{m.teacherName || 'Faculty'}</span>
                          </span>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                        ABSENT
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Individual Lecture Sessions Timeline */}
            <div>
              <h5 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3 flex items-center space-x-2">
                <BookOpen className="w-4 h-4 text-slate-500" />
                <span>Class Attendance Schedule</span>
              </h5>

              {selectedDayRecords.length === 0 ? (
                <div className="p-6 text-center bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-500">
                  No lectures or lab sessions were scheduled or recorded for this date.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden bg-white">
                  {selectedDayRecords.map((session, idx) => {
                    const isPresent = session.status === 'PRESENT';
                    return (
                      <div
                        key={idx}
                        className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition ${
                          isPresent ? 'hover:bg-emerald-50/30' : 'hover:bg-rose-50/30 bg-rose-50/15'
                        }`}
                      >
                        <div className="flex items-start space-x-3">
                          <div
                            className={`w-9 h-9 rounded-lg flex items-center justify-center font-bold text-xs flex-shrink-0 mt-0.5 ${
                              isPresent
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : 'bg-rose-100 text-rose-800 border border-rose-300'
                            }`}
                          >
                            {isPresent ? <CheckCircle2 className="w-5 h-5 text-emerald-600" /> : <XCircle className="w-5 h-5 text-rose-600" />}
                          </div>
                          <div>
                            <div className="flex items-center space-x-2">
                              <span className="text-xs font-bold text-slate-900">
                                {session.subjectName}
                              </span>
                              {session.subjectCode && (
                                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded">
                                  {session.subjectCode}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-1">
                              <span className="flex items-center space-x-1">
                                <Clock className="w-3.5 h-3.5 text-slate-400" />
                                <span className="font-medium text-slate-700">{session.timeSlot}</span>
                              </span>
                              <span>•</span>
                              <span className="flex items-center space-x-1">
                                <User className="w-3.5 h-3.5 text-slate-400" />
                                <span>Teacher: <strong className="text-slate-700">{session.teacherName || 'Assigned Faculty'}</strong></span>
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="sm:self-center">
                          <span
                            className={`px-2.5 py-1 rounded text-xs font-bold inline-flex items-center space-x-1 ${
                              isPresent
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : 'bg-rose-100 text-rose-800 border border-rose-300'
                            }`}
                          >
                            {isPresent ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>PRESENT</span>
                              </>
                            ) : (
                              <>
                                <XCircle className="w-3.5 h-3.5" />
                                <span>ABSENT</span>
                              </>
                            )}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
