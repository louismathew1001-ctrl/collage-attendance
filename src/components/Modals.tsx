import React, { useState, useEffect } from 'react';
import { api } from '../lib/api.ts';
import {
  ClassSection,
  Subject,
  Student,
  Faculty,
  AttendanceStatus,
  ExamAssessment,
  FacultyLeaveApplication,
  StudentAcademicReport,
  TeacherRecordDetails,
  CLASS_YEAR_DIVISIONS,
  getClassYearDivision,
} from '../types.ts';
import {
  X,
  Check,
  AlertCircle,
  Calendar,
  BookOpen,
  Users,
  Award,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  GraduationCap,
  Building2,
  Briefcase,
} from 'lucide-react';
import { AttendanceTrendChart } from './AttendanceTrendChart.tsx';
import { StudentAttendanceCalendar } from './StudentAttendanceCalendar.tsx';
import { SubjectDetailModal } from './SubjectDetailModal.tsx';
import { ExamResultsView } from './ExamResultsView.tsx';
import { ACADEMIC_CONFIG } from '../config/academic.ts';
import { SubjectAttendanceSummary } from '../types.ts';

// ==========================================
// 1. MARK STUDENT ATTENDANCE MODAL
// ==========================================
interface MarkAttendanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  classes: ClassSection[];
  subjects: Subject[];
  onSuccess: () => void;
  defaultClassId?: string;
  defaultSubjectId?: string;
}

export const MarkAttendanceModal: React.FC<MarkAttendanceModalProps> = ({
  isOpen,
  onClose,
  classes,
  subjects,
  onSuccess,
  defaultClassId,
  defaultSubjectId,
}) => {
  const [classId, setClassId] = useState(defaultClassId || classes[0]?.id || '');
  const [subjectId, setSubjectId] = useState(defaultSubjectId || subjects[0]?.id || '');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [students, setStudents] = useState<Student[]>([]);
  const [attendanceMap, setAttendanceMap] = useState<Record<string, AttendanceStatus>>({});
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (defaultClassId) {
        setClassId(defaultClassId);
      } else if (classes.length > 0 && !classId) {
        setClassId(classes[0].id);
      }
      if (defaultSubjectId) {
        setSubjectId(defaultSubjectId);
      } else if (subjects.length > 0 && !subjectId) {
        setSubjectId(subjects[0].id);
      }
    }
  }, [isOpen, defaultClassId, defaultSubjectId, classes, subjects]);

  useEffect(() => {
    if (!isOpen || !classId) return;
    const fetchStudentsAndExisting = async () => {
      setLoading(true);
      setError(null);
      try {
        const stuRes = await api.getStudents({ classId });
        setStudents(stuRes.students);

        // Fetch existing attendance for this date, class, subject if any
        const attRes = await api.getStudentAttendance({ classId, subjectId, date });
        const existingMap: Record<string, AttendanceStatus> = {};
        stuRes.students.forEach((s) => {
          const match = attRes.attendance.find((a) => a.studentId === s.id);
          existingMap[s.id] = match ? match.status : 'PRESENT';
        });
        setAttendanceMap(existingMap);
      } catch (err: any) {
        setError(err.message || 'Failed to load students');
      } finally {
        setLoading(false);
      }
    };
    fetchStudentsAndExisting();
  }, [isOpen, classId, subjectId, date]);

  if (!isOpen) return null;

  const toggleStudent = (stuId: string) => {
    setAttendanceMap((prev) => ({
      ...prev,
      [stuId]: prev[stuId] === 'PRESENT' ? 'ABSENT' : 'PRESENT',
    }));
  };

  const setAllStatus = (status: AttendanceStatus) => {
    const updated: Record<string, AttendanceStatus> = {};
    students.forEach((s) => {
      updated[s.id] = status;
    });
    setAttendanceMap(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classId || !subjectId || !date) {
      setError('Please select Class, Subject, and Date');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const records = students.map((s) => ({
        studentId: s.id,
        status: attendanceMap[s.id] || 'PRESENT',
      }));
      await api.submitStudentAttendance({ classId, subjectId, date, records });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to submit attendance');
    } finally {
      setSubmitting(false);
    }
  };

  const presentCount = Object.values(attendanceMap).filter((s) => s === 'PRESENT').length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold">Mark Student Attendance</h3>
            <p className="text-xs text-slate-400">Record daily classroom attendance for assigned session</p>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-800 text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
          <div className="p-6 space-y-4 border-b border-slate-200 bg-slate-50/70">
            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Class / Section</label>
                <select
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none font-medium"
                  required
                >
                  {CLASS_YEAR_DIVISIONS.map((div) => {
                    const yrClasses = classes.filter(
                      (c) => (c.year || getClassYearDivision(c.semester).year) === div.year
                    );
                    if (yrClasses.length === 0) return null;
                    return (
                      <optgroup key={div.year} label={div.fullLabel}>
                        {yrClasses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} (Sem {c.semester})
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  required
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} - {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  required
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-slate-600">
                Present: <strong>{presentCount}</strong> of <strong>{students.length}</strong> students (
                {students.length > 0 ? Math.round((presentCount / students.length) * 100) : 0}%)
              </span>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setAllStatus('PRESENT')}
                  className="px-2.5 py-1 text-xs font-semibold bg-emerald-100 hover:bg-emerald-200 text-emerald-800 rounded border border-emerald-300 transition"
                >
                  Mark All Present
                </button>
                <button
                  type="button"
                  onClick={() => setAllStatus('ABSENT')}
                  className="px-2.5 py-1 text-xs font-semibold bg-rose-100 hover:bg-rose-200 text-rose-800 rounded border border-rose-300 transition"
                >
                  Mark All Absent
                </button>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            {loading ? (
              <div className="text-center py-8 text-xs text-slate-500">Loading student roster...</div>
            ) : students.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-500">No students registered in this class.</div>
            ) : (
              <div className="space-y-2">
                {students.map((student) => {
                  const isPresent = attendanceMap[student.id] === 'PRESENT';
                  return (
                    <div
                      key={student.id}
                      onClick={() => toggleStudent(student.id)}
                      className={`p-3 rounded-lg border flex items-center justify-between cursor-pointer transition select-none ${
                        isPresent
                          ? 'bg-emerald-50/40 border-emerald-200 hover:bg-emerald-50'
                          : 'bg-rose-50/40 border-rose-200 hover:bg-rose-50'
                      }`}
                    >
                      <div className="flex items-center space-x-3">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                            isPresent ? 'bg-emerald-200 text-emerald-800' : 'bg-rose-200 text-rose-800'
                          }`}
                        >
                          {student.name.charAt(0)}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-slate-800">{student.name}</div>
                          <div className="text-[11px] text-slate-500 font-mono">Reg: {student.registerNumber}</div>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-bold tracking-wider uppercase ${
                            isPresent
                              ? 'bg-emerald-600 text-white'
                              : 'bg-rose-600 text-white'
                          }`}
                        >
                          {isPresent ? 'PRESENT' : 'ABSENT'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || students.length === 0}
              className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 shadow-sm transition disabled:opacity-50"
            >
              {submitting ? 'Saving Attendance...' : 'Save & Record Attendance'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ==========================================
// 2. MARK FACULTY ATTENDANCE MODAL
// ==========================================
interface MarkFacultyAttendanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  facultyList: Faculty[];
  onSuccess: () => void;
}

export const MarkFacultyAttendanceModal: React.FC<MarkFacultyAttendanceModalProps> = ({
  isOpen,
  onClose,
  facultyList,
  onSuccess,
}) => {
  const [facultyId, setFacultyId] = useState(facultyList[0]?.id || '');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [status, setStatus] = useState<'PRESENT' | 'ABSENT' | 'LEAVE'>('PRESENT');
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (facultyList.length > 0 && !facultyId) {
      setFacultyId(facultyList[0].id);
    }
  }, [facultyList, facultyId]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!facultyId || !date) {
      setError('Please select faculty and date');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await api.submitFacultyAttendance({
        facultyId,
        date,
        status,
        remarks: remarks || undefined,
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to record faculty attendance');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold">Record Faculty Attendance</h3>
            <p className="text-xs text-slate-400">Principal / HOD Departmental Registry</p>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-800 text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Faculty Member</label>
            <select
              value={facultyId}
              onChange={(e) => setFacultyId(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              required
            >
              {facultyList.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.employeeId} - {f.position})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Attendance Status</label>
            <div className="grid grid-cols-3 gap-2">
              {(['PRESENT', 'ABSENT', 'LEAVE'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatus(s)}
                  className={`py-2 text-xs font-bold rounded-lg border transition ${
                    status === s
                      ? s === 'PRESENT'
                        ? 'bg-emerald-600 text-white border-emerald-700'
                        : s === 'ABSENT'
                        ? 'bg-rose-600 text-white border-rose-700'
                        : 'bg-amber-600 text-white border-amber-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Remarks (Optional)</label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g., On-duty academic duty, medical leave"
              className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 shadow-sm transition disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Save Faculty Record'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ==========================================
// 3. CREATE EXAM MODAL
// ==========================================
interface CreateExamModalProps {
  isOpen: boolean;
  onClose: () => void;
  classes: ClassSection[];
  subjects: Subject[];
  departmentId: string;
  onSuccess: () => void;
}

export const CreateExamModal: React.FC<CreateExamModalProps> = ({
  isOpen,
  onClose,
  classes,
  subjects,
  departmentId,
  onSuccess,
}) => {
  const [name, setName] = useState('Internal Exam 1');
  const [classId, setClassId] = useState(classes[0]?.id || '');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || '');
  const [maximumMark, setMaximumMark] = useState(50);
  const [examDate, setExamDate] = useState(new Date().toISOString().split('T')[0]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (classes.length > 0 && !classId) setClassId(classes[0].id);
    if (subjects.length > 0 && !subjectId) setSubjectId(subjects[0].id);
  }, [classes, subjects, classId, subjectId]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !classId || !subjectId || maximumMark <= 0 || !examDate) {
      setError('Please fill in all required fields');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await api.createExam({
        name,
        classId,
        subjectId,
        departmentId,
        maximumMark: Number(maximumMark),
        examDate,
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create assessment');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold">Create Exam / Assessment</h3>
            <p className="text-xs text-slate-400">Configure academic assessment for grade distribution</p>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-800 text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Assessment Name</label>
            <select
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              required
            >
              <option value="Internal Exam 1">Internal Exam 1</option>
              <option value="Internal Exam 2">Internal Exam 2</option>
              <option value="Model Exam">Model Exam</option>
              <option value="Semester Exam">Semester Exam</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Class / Section</label>
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none font-medium"
                required
              >
                {CLASS_YEAR_DIVISIONS.map((div) => {
                  const yrClasses = classes.filter(
                    (c) => (c.year || getClassYearDivision(c.semester).year) === div.year
                  );
                  if (yrClasses.length === 0) return null;
                  return (
                    <optgroup key={div.year} label={div.fullLabel}>
                      {yrClasses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                required
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Maximum Marks</label>
              <input
                type="number"
                min={1}
                max={100}
                value={maximumMark}
                onChange={(e) => setMaximumMark(Number(e.target.value))}
                className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Exam Date</label>
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                required
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 shadow-sm transition disabled:opacity-50"
            >
              {submitting ? 'Creating...' : 'Create Assessment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ==========================================
// 4. ENTER MARKS MODAL (Validation: 0 <= mark <= maxMark)
// ==========================================
interface EnterMarksModalProps {
  isOpen: boolean;
  onClose: () => void;
  exam: ExamAssessment;
  onSuccess: () => void;
}

export const EnterMarksModal: React.FC<EnterMarksModalProps> = ({
  isOpen,
  onClose,
  exam,
  onSuccess,
}) => {
  const [students, setStudents] = useState<Student[]>([]);
  const [marksMap, setMarksMap] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !exam) return;
    const fetchStudentsAndMarks = async () => {
      setLoading(true);
      setError(null);
      try {
        const stuRes = await api.getStudents({ classId: exam.classId });
        setStudents(stuRes.students);

        const marksRes = await api.getMarks({ examId: exam.id });
        const existingMap: Record<string, number> = {};
        stuRes.students.forEach((s) => {
          const m = marksRes.marks.find((mk) => mk.studentId === s.id);
          existingMap[s.id] = m ? m.markObtained : 0;
        });
        setMarksMap(existingMap);
      } catch (err: any) {
        setError(err.message || 'Failed to load exam data');
      } finally {
        setLoading(false);
      }
    };
    fetchStudentsAndMarks();
  }, [isOpen, exam]);

  if (!isOpen) return null;

  const handleMarkChange = (stuId: string, val: string) => {
    const num = Number(val);
    setMarksMap((prev) => ({ ...prev, [stuId]: isNaN(num) ? 0 : num }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Validate bounds: 0 <= mark <= maxMark
    for (const s of students) {
      const mark = marksMap[s.id];
      if (mark === undefined || mark < 0 || mark > exam.maximumMark) {
        setError(
          `Mark for ${s.name} (${mark}) is invalid! Must be between 0 and maximum mark (${exam.maximumMark}).`,
        );
        return;
      }
    }

    setSubmitting(true);
    setError(null);
    try {
      const entries = students.map((s) => ({
        studentId: s.id,
        markObtained: marksMap[s.id] || 0,
      }));
      await api.submitMarks({ examId: exam.id, entries });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to record marks');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold">Enter Exam Marks / Results</h3>
            <p className="text-xs text-slate-400">
              {exam.name} • Max Marks: {exam.maximumMark}
            </p>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-800 text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
          <div className="p-4 bg-amber-50/70 border-b border-amber-200 text-xs text-amber-900 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Award className="w-4 h-4 text-amber-700" />
              <span>
                Validation Rule: Marks obtained must be between <strong>0</strong> and{' '}
                <strong>{exam.maximumMark}</strong>.
              </span>
            </div>
            <span className="font-semibold text-slate-600">Students: {students.length}</span>
          </div>

          {error && (
            <div className="m-4 p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3">
            {loading ? (
              <div className="text-center py-8 text-xs text-slate-500">Loading student roster...</div>
            ) : students.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-500">No students found in class.</div>
            ) : (
              <div className="border border-slate-200 rounded-lg overflow-x-auto">
                <table className="min-w-[540px] w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Student</th>
                    <th className="py-2.5 px-3">Reg. Number</th>
                    <th className="py-2.5 px-3 w-32">Mark (Max: {exam.maximumMark})</th>
                    <th className="py-2.5 px-3 text-right">Percentage</th>
                    <th className="py-2.5 px-3 text-center">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((student) => {
                    const mark = marksMap[student.id] ?? 0;
                    const pct = Math.round((mark / exam.maximumMark) * 100);
                    const isInvalid = mark < 0 || mark > exam.maximumMark;
                    const isPassed = pct >= 50;

                    return (
                      <tr key={student.id} className="hover:bg-slate-50/80">
                        <td className="py-2.5 px-3 font-semibold text-slate-900">{student.name}</td>
                        <td className="py-2.5 px-3 text-slate-500 font-mono">{student.registerNumber}</td>
                        <td className="py-2.5 px-3">
                          <input
                            type="number"
                            min={0}
                            max={exam.maximumMark}
                            value={marksMap[student.id] ?? ''}
                            onChange={(e) => handleMarkChange(student.id, e.target.value)}
                            className={`w-24 text-xs px-2.5 py-1.5 rounded border focus:outline-none focus:ring-2 ${
                              isInvalid
                                ? 'border-rose-500 bg-rose-50 text-rose-800 focus:ring-rose-500'
                                : 'border-slate-300 bg-white focus:ring-indigo-500'
                            }`}
                            required
                          />
                        </td>
                        <td className="py-2.5 px-3 text-right font-medium text-slate-700">{pct}%</td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              isInvalid
                                ? 'bg-rose-100 text-rose-800'
                                : isPassed
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {isInvalid ? 'INVALID' : isPassed ? 'PASS' : 'FAIL'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            )}
          </div>

          <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || students.length === 0}
              className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 shadow-sm transition disabled:opacity-50"
            >
              {submitting ? 'Saving Marks...' : 'Submit Validated Marks'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ==========================================
// 5. APPLY FACULTY LEAVE MODAL
// ==========================================
interface ApplyLeaveModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  subtitle?: string;
}

export const ApplyLeaveModal: React.FC<ApplyLeaveModalProps> = ({ isOpen, onClose, onSuccess, subtitle }) => {
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate || !endDate || !reason.trim()) {
      setError('Please provide start date, end date, and reason');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await api.applyLeave({ startDate, endDate, reason });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to submit leave application');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold">Apply for Faculty Leave</h3>
            <p className="text-xs text-slate-400">
              {subtitle || 'Submitted to Head of Department & Principal'}
            </p>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-800 text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Reason for Leave</label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Attending Academic Conference, Personal emergency, Medical appointment"
              className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              required
            />
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 shadow-sm transition disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Application'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ==========================================
// 6. STUDENT PROFILE MODAL
// ==========================================
interface StudentProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentId: string;
}

export const StudentProfileModal: React.FC<StudentProfileModalProps> = ({
  isOpen,
  onClose,
  studentId,
}) => {
  const [report, setReport] = useState<StudentAcademicReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'profile' | 'attendance' | 'results'>('profile');
  const [selectedSubject, setSelectedSubject] = useState<SubjectAttendanceSummary | null>(null);

  useEffect(() => {
    if (!isOpen || !studentId) return;
    const loadReport = async () => {
      setLoading(true);
      setError(null);
      setActiveTab('profile');
      try {
        const res = await api.getStudentAcademicReport(studentId);
        setReport(res.report);
      } catch (err: any) {
        setError(err.message || 'Access Denied or Record Not Found');
      } finally {
        setLoading(false);
      }
    };
    loadReport();
  }, [isOpen, studentId]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in duration-150">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <div className="flex items-center space-x-2">
              <h3 className="text-base font-bold">Student Academic Record</h3>
              {report && (
                <span className="text-xs font-mono font-bold px-2 py-0.5 bg-indigo-900 text-indigo-200 border border-indigo-700 rounded">
                  {report.student.registerNumber}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Complete academic history, verified attendance & examination results
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        {report && !loading && !error && (
          <div className="px-6 pt-3 bg-slate-50 border-b border-slate-200 flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`px-4 py-2 text-xs font-semibold rounded-t-lg transition border-b-2 -mb-px ${
                activeTab === 'profile'
                  ? 'border-indigo-600 text-indigo-700 bg-white'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Profile Overview
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('attendance')}
              className={`px-4 py-2 text-xs font-semibold rounded-t-lg transition border-b-2 -mb-px ${
                activeTab === 'attendance'
                  ? 'border-indigo-600 text-indigo-700 bg-white'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Attendance Record ({report.overallAttendancePercentage}%)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('results')}
              className={`px-4 py-2 text-xs font-semibold rounded-t-lg transition border-b-2 -mb-px ${
                activeTab === 'results'
                  ? 'border-indigo-600 text-indigo-700 bg-white'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Examination Results ({report.examResults?.length || 0})
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {error ? (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs flex items-center space-x-2">
              <AlertTriangle className="w-5 h-5 text-rose-600 flex-shrink-0" />
              <div>
                <strong>Access Restricted:</strong> {error}
              </div>
            </div>
          ) : loading ? (
            <div className="text-center py-12 text-xs text-slate-500">Loading student profile...</div>
          ) : report ? (
            <>
              {/* TAB 1: PROFILE */}
              {activeTab === 'profile' && (
                <div className="space-y-6">
                  {/* Header Bio Card */}
                  <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center space-x-4">
                      <div className="w-16 h-16 rounded-full bg-indigo-600 text-white flex items-center justify-center text-2xl font-bold">
                        {report.student.name.charAt(0)}
                      </div>
                      <div>
                        <div className="flex items-center space-x-2">
                          <h4 className="text-lg font-bold text-slate-900">{report.student.name}</h4>
                          <span
                            className={`text-xs font-bold px-2 py-0.5 rounded ${
                              report.student.status === 'ACTIVE'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {report.student.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Department of {report.department.name} ({report.department.code})
                        </p>
                        <div className="flex items-center space-x-2 mt-2">
                          <span className="text-xs font-mono font-bold px-2 py-0.5 bg-indigo-100 text-indigo-800 rounded">
                            Reg: {report.student.registerNumber}
                          </span>
                          <span className="text-xs font-bold px-2 py-0.5 bg-slate-200 text-slate-700 rounded">
                            {report.classSection.name} • Sem {report.student.semester}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Student Details Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 border border-slate-200 rounded-xl bg-white text-xs">
                    <div>
                      <span className="text-slate-400 block mb-0.5">Blood Group</span>
                      <strong className="text-slate-900">{report.student.bloodGroup || 'O+'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block mb-0.5">Date of Birth</span>
                      <strong className="text-slate-900">{report.student.dateOfBirth || '2004-05-14'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block mb-0.5">Official Email</span>
                      <strong className="text-slate-900 truncate block">{report.student.email}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block mb-0.5">Contact Phone</span>
                      <strong className="text-slate-900">{report.student.phone}</strong>
                    </div>
                  </div>

                  {/* Quick Summary Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div
                      onClick={() => setActiveTab('attendance')}
                      className="p-5 bg-white border border-slate-200 hover:border-indigo-400 rounded-xl cursor-pointer transition shadow-xs group"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Overall Attendance
                        </span>
                        <span className="text-xs font-semibold text-indigo-600 group-hover:translate-x-0.5 transition">
                          View Calendar →
                        </span>
                      </div>
                      <div className="text-3xl font-black text-slate-900">
                        {report.overallAttendancePercentage}%
                      </div>
                      <p
                        className={`text-xs font-semibold mt-1 ${
                          ACADEMIC_CONFIG.isEligibleForExams(report.overallAttendancePercentage)
                            ? 'text-emerald-700'
                            : 'text-rose-700'
                        }`}
                      >
                        {ACADEMIC_CONFIG.isEligibleForExams(report.overallAttendancePercentage)
                          ? ACADEMIC_CONFIG.ELIGIBLE_LABEL
                          : `${ACADEMIC_CONFIG.WARNING_LABEL} (< ${ACADEMIC_CONFIG.MIN_ATTENDANCE_REQUIREMENT}%)`}
                      </p>
                    </div>

                    <div
                      onClick={() => setActiveTab('results')}
                      className="p-5 bg-white border border-slate-200 hover:border-indigo-400 rounded-xl cursor-pointer transition shadow-xs group"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Evaluated Assessments
                        </span>
                        <span className="text-xs font-semibold text-indigo-600 group-hover:translate-x-0.5 transition">
                          View Marks →
                        </span>
                      </div>
                      <div className="text-3xl font-black text-slate-900">
                        {report.examResults?.length || 0}
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        Continuous assessment & examination scorecards
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: ATTENDANCE */}
              {activeTab === 'attendance' && (
                <div className="space-y-6">
                  {/* Attendance Stats Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-center shadow-xs">
                      <span className="text-[11px] text-slate-500 font-medium block">Total Classes</span>
                      <span className="text-lg font-bold text-slate-900 mt-0.5 block">
                        {report.totalClassesConducted ?? report.subjectAttendance.reduce((acc, s) => acc + s.totalSessions, 0)}
                      </span>
                    </div>
                    <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-center shadow-xs">
                      <span className="text-[11px] text-emerald-700 font-medium block">Attended</span>
                      <span className="text-lg font-bold text-emerald-800 mt-0.5 block">
                        {report.totalClassesAttended ?? report.subjectAttendance.reduce((acc, s) => acc + s.attendedSessions, 0)}
                      </span>
                    </div>
                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-center shadow-xs">
                      <span className="text-[11px] text-rose-700 font-medium block">Missed</span>
                      <span className="text-lg font-bold text-rose-800 mt-0.5 block">
                        {report.totalClassesAbsent ?? (report.subjectAttendance.reduce((acc, s) => acc + s.totalSessions, 0) - report.subjectAttendance.reduce((acc, s) => acc + s.attendedSessions, 0))}
                      </span>
                    </div>
                    <div className={`p-3 rounded-lg text-center border shadow-xs ${
                      ACADEMIC_CONFIG.isEligibleForExams(report.overallAttendancePercentage)
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-rose-50 border-rose-200 text-rose-900'
                    }`}>
                      <span className="text-[11px] font-medium block opacity-80">Percentage</span>
                      <span className="text-lg font-bold mt-0.5 block">{report.overallAttendancePercentage}%</span>
                    </div>
                  </div>

                  {/* Monthly Calendar View */}
                  <StudentAttendanceCalendar dailyRecords={report.dailyRecords || []} />

                  {/* Subject-Wise Attendance Breakdown */}
                  <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-xs">
                    <div className="p-3.5 bg-slate-50 border-b border-slate-200">
                      <h5 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        Subject Attendance Drill-Down
                      </h5>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="min-w-[500px] w-full text-xs text-left">
                        <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                          <tr>
                            <th className="py-2.5 px-3">Subject</th>
                            <th className="py-2.5 px-2 text-center">Attended</th>
                            <th className="py-2.5 px-2 text-center">Missed</th>
                            <th className="py-2.5 px-2 text-center">Total</th>
                            <th className="py-2.5 px-3 text-right">Percentage</th>
                            <th className="py-2.5 px-3 text-center">Eligibility</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {report.subjectAttendance.map((sub) => {
                            const isEligible = ACADEMIC_CONFIG.isEligibleForExams(sub.percentage);
                            return (
                              <tr
                                key={sub.subjectId}
                                onClick={() => setSelectedSubject(sub)}
                                className="hover:bg-indigo-50/60 cursor-pointer transition"
                              >
                                <td className="py-2.5 px-3">
                                  <div className="font-semibold text-slate-900">{sub.subjectName}</div>
                                  <div className="text-[10px] text-slate-400 font-mono">{sub.subjectCode}</div>
                                </td>
                                <td className="py-2.5 px-2 text-center font-bold text-emerald-700">
                                  {sub.attendedSessions}
                                </td>
                                <td className="py-2.5 px-2 text-center font-bold text-rose-700">
                                  {sub.absentSessions ?? (sub.totalSessions - sub.attendedSessions)}
                                </td>
                                <td className="py-2.5 px-2 text-center text-slate-600">
                                  {sub.totalSessions}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                                  {sub.percentage}%
                                </td>
                                <td className="py-2.5 px-3 text-center">
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                      isEligible
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-rose-100 text-rose-800'
                                    }`}
                                  >
                                    {isEligible ? ACADEMIC_CONFIG.ELIGIBLE_LABEL : ACADEMIC_CONFIG.WARNING_LABEL}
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

              {/* TAB 3: RESULTS */}
              {activeTab === 'results' && (
                <ExamResultsView results={report.examResults || []} />
              )}
            </>
          ) : null}
        </div>

        <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition shadow-xs"
          >
            Close Student Record
          </button>
        </div>
      </div>

      {/* Subject Detail Drilldown Modal */}
      <SubjectDetailModal
        isOpen={selectedSubject !== null}
        onClose={() => setSelectedSubject(null)}
        subject={selectedSubject}
      />
    </div>
  );
};

// ==========================================
// 7. TEACHER PROFILE & RECORD DETAILS MODAL
// ==========================================
interface TeacherProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  facultyId: string;
}

export const TeacherProfileModal: React.FC<TeacherProfileModalProps> = ({
  isOpen,
  onClose,
  facultyId,
}) => {
  const [details, setDetails] = useState<TeacherRecordDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'profile' | 'assignments' | 'attendance' | 'leaves'>('profile');

  useEffect(() => {
    if (!isOpen || !facultyId) return;
    const loadDetails = async () => {
      setLoading(true);
      setError(null);
      setActiveTab('profile');
      try {
        const res = await api.getTeacherDetails(facultyId);
        setDetails(res.details);
      } catch (err: any) {
        setError(err.message || 'Access Denied or Teacher Profile Not Found');
      } finally {
        setLoading(false);
      }
    };
    loadDetails();
  }, [isOpen, facultyId]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in duration-150">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <div className="flex items-center space-x-2">
              <h3 className="text-base font-bold">Faculty Academic Record</h3>
              {details && (
                <span className="text-xs font-mono font-bold px-2 py-0.5 bg-emerald-900 text-emerald-200 border border-emerald-700 rounded">
                  {details.faculty.employeeId}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Official teaching portfolio, assigned sections, faculty attendance & leave records
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        {details && !loading && !error && (
          <div className="px-6 pt-3 bg-slate-50 border-b border-slate-200 flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`px-4 py-2 text-xs font-semibold rounded-t-lg transition border-b-2 -mb-px ${
                activeTab === 'profile'
                  ? 'border-indigo-600 text-indigo-700 bg-white'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Profile
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('assignments')}
              className={`px-4 py-2 text-xs font-semibold rounded-t-lg transition border-b-2 -mb-px ${
                activeTab === 'assignments'
                  ? 'border-indigo-600 text-indigo-700 bg-white'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Teaching Assignments ({details.assignedClasses.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('attendance')}
              className={`px-4 py-2 text-xs font-semibold rounded-t-lg transition border-b-2 -mb-px ${
                activeTab === 'attendance'
                  ? 'border-indigo-600 text-indigo-700 bg-white'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Faculty Attendance ({details.attendanceStats?.attendancePercentage ?? 100}%)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('leaves')}
              className={`px-4 py-2 text-xs font-semibold rounded-t-lg transition border-b-2 -mb-px ${
                activeTab === 'leaves'
                  ? 'border-indigo-600 text-indigo-700 bg-white'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Leave History ({details.leaves?.length || 0})
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {error ? (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs flex items-center space-x-2">
              <AlertTriangle className="w-5 h-5 text-rose-600 flex-shrink-0" />
              <div>
                <strong>Access Restricted:</strong> {error}
              </div>
            </div>
          ) : loading ? (
            <div className="text-center py-12 text-xs text-slate-500">Loading faculty details...</div>
          ) : details ? (
            <>
              {/* TAB 1: PROFILE */}
              {activeTab === 'profile' && (
                <div className="space-y-6">
                  {/* Bio Card */}
                  <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center space-x-4">
                    <div className="w-16 h-16 rounded-full bg-emerald-600 text-white flex items-center justify-center text-2xl font-bold">
                      {details.faculty.name.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2">
                        <h4 className="text-base font-bold text-slate-900 truncate">{details.faculty.name}</h4>
                        <span className="text-xs font-mono font-bold px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded">
                          {details.faculty.employeeId}
                        </span>
                        {details.faculty.position === 'HOD' ? (
                          <span className="text-xs font-bold px-2 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 rounded">
                            Head of Department
                          </span>
                        ) : (
                          <span className="text-xs font-semibold px-2 py-0.5 bg-slate-200 text-slate-800 rounded">
                            Teacher
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs text-slate-600 mt-2">
                        <div>
                          Department: <strong>{details.department?.name || 'Assigned'}</strong>
                        </div>
                        <div>
                          Designation: <strong>{details.faculty.designation}</strong>
                        </div>
                        <div>
                          Qualification: <strong>{details.faculty.qualification}</strong>
                        </div>
                        <div>
                          Email: <strong>{details.faculty.email}</strong>
                        </div>
                        <div>
                          Phone: <strong>{details.faculty.phone}</strong>
                        </div>
                        <div>
                          Office: <strong>{details.faculty.officeRoom}</strong>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Teaching KPI Counters */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 bg-white border border-slate-200 rounded-lg text-center shadow-xs">
                      <span className="text-[11px] text-slate-500 font-medium">Assigned Classes</span>
                      <div className="text-lg font-bold text-indigo-700 mt-0.5">
                        {details.assignedClasses.length}
                      </div>
                    </div>
                    <div className="p-3 bg-white border border-slate-200 rounded-lg text-center shadow-xs">
                      <span className="text-[11px] text-slate-500 font-medium">Students Taught</span>
                      <div className="text-lg font-bold text-emerald-700 mt-0.5">
                        {details.assignedStudents.length}
                      </div>
                    </div>
                    <div className="p-3 bg-white border border-slate-200 rounded-lg text-center shadow-xs">
                      <span className="text-[11px] text-slate-500 font-medium">Attendance Sessions</span>
                      <div className="text-lg font-bold text-sky-700 mt-0.5">
                        {details.totalAttendanceSessions}
                      </div>
                    </div>
                    <div className="p-3 bg-white border border-slate-200 rounded-lg text-center shadow-xs">
                      <span className="text-[11px] text-slate-500 font-medium">Exams Administered</span>
                      <div className="text-lg font-bold text-amber-700 mt-0.5">
                        {details.totalExamsCreated}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: TEACHING ASSIGNMENTS */}
              {activeTab === 'assignments' && (
                <div className="space-y-6">
                  <div>
                    <h5 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                      Assigned Classes & Subjects ({details.assignedClasses.length})
                    </h5>
                    <div className="border border-slate-200 rounded-lg overflow-x-auto">
                      <table className="min-w-[520px] w-full text-xs text-left">
                        <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                          <tr>
                            <th className="py-2.5 px-3">Class / Section</th>
                            <th className="py-2.5 px-3">Semester</th>
                            <th className="py-2.5 px-3">Subject Code & Name</th>
                            <th className="py-2.5 px-3">Department</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {details.assignedClasses.map((item, idx) => (
                            <tr key={idx} className="hover:bg-slate-50/70">
                              <td className="py-2.5 px-3 font-semibold text-slate-900">
                                {item.classSection?.name || 'Class'}
                              </td>
                              <td className="py-2.5 px-3 text-slate-600">
                                Semester {item.classSection?.semester}
                              </td>
                              <td className="py-2.5 px-3">
                                <span className="font-semibold text-slate-800">{item.subject?.name}</span>{' '}
                                <span className="font-mono text-slate-500">({item.subject?.code})</span>
                              </td>
                              <td className="py-2.5 px-3 text-slate-600">
                                {item.department?.code}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div>
                    <h5 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                      Enrolled Students in Assigned Sections ({details.assignedStudents.length})
                    </h5>
                    <div className="border border-slate-200 rounded-lg overflow-x-auto max-h-56 overflow-y-auto">
                      <table className="min-w-[380px] w-full text-xs text-left">
                        <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200 sticky top-0">
                          <tr>
                            <th className="py-2 px-3">Reg No</th>
                            <th className="py-2 px-3">Student Name</th>
                            <th className="py-2 px-3">Class</th>
                            <th className="py-2 px-3">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {details.assignedStudents.map((s) => (
                            <tr key={s.id} className="hover:bg-slate-50/50">
                              <td className="py-2 px-3 font-mono font-bold text-indigo-700">{s.registerNumber}</td>
                              <td className="py-2 px-3 font-medium text-slate-900">{s.name}</td>
                              <td className="py-2 px-3 text-slate-600">
                                {details.assignedClasses.find((c) => c.classSection?.id === s.classId)?.classSection?.name || 'Class'}
                              </td>
                              <td className="py-2 px-3">
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                  {s.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: FACULTY ATTENDANCE */}
              {activeTab === 'attendance' && (
                <div className="space-y-6">
                  {/* Faculty Attendance Stats */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-center shadow-xs">
                      <span className="text-[11px] text-slate-500 font-medium">Working Days</span>
                      <div className="text-lg font-bold text-slate-800 mt-0.5">
                        {details.attendanceStats?.totalDays ?? 0}
                      </div>
                    </div>
                    <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-center shadow-xs">
                      <span className="text-[11px] text-emerald-700 font-medium">Present Days</span>
                      <div className="text-lg font-bold text-emerald-800 mt-0.5">
                        {details.attendanceStats?.presentDays ?? 0}
                      </div>
                    </div>
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-center shadow-xs">
                      <span className="text-[11px] text-amber-700 font-medium">On Leave</span>
                      <div className="text-lg font-bold text-amber-800 mt-0.5">
                        {details.attendanceStats?.leaveDays ?? 0}
                      </div>
                    </div>
                    <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-lg text-center shadow-xs">
                      <span className="text-[11px] text-indigo-700 font-medium">Faculty Attendance %</span>
                      <div className="text-lg font-bold text-indigo-800 mt-0.5">
                        {details.attendanceStats?.attendancePercentage ?? 100}%
                      </div>
                    </div>
                  </div>

                  <AttendanceTrendChart
                    facultyId={details.faculty.id}
                    departmentId={details.department?.id}
                    allowRoleFocus="FACULTY_ONLY"
                    compact={true}
                    title="Faculty Attendance Trajectory"
                    subtitle={`Daily presence & leave timeline for ${details.faculty.name}`}
                  />
                </div>
              )}

              {/* TAB 4: LEAVE HISTORY */}
              {activeTab === 'leaves' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Submitted Leave Applications ({details.leaves?.length || 0})
                    </h5>
                  </div>

                  {(!details.leaves || details.leaves.length === 0) ? (
                    <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-500">
                      No leave applications recorded for this faculty member.
                    </div>
                  ) : (
                    <div className="border border-slate-200 rounded-lg overflow-x-auto">
                      <table className="min-w-[500px] w-full text-xs text-left">
                        <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                          <tr>
                            <th className="py-2.5 px-3">Date Range</th>
                            <th className="py-2.5 px-3">Leave Type</th>
                            <th className="py-2.5 px-3">Reason</th>
                            <th className="py-2.5 px-3 text-center">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {details.leaves.map((l) => (
                            <tr key={l.id} className="hover:bg-slate-50/70">
                              <td className="py-2.5 px-3 font-mono text-slate-800">
                                {l.startDate} to {l.endDate}
                              </td>
                              <td className="py-2.5 px-3 font-medium text-slate-900">
                                {l.type || 'Casual Leave'}
                              </td>
                              <td className="py-2.5 px-3 text-slate-600 max-w-xs truncate">
                                {l.reason}
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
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
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : null}
        </div>

        <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition shadow-xs"
          >
            Close Faculty Record
          </button>
        </div>
      </div>
    </div>
  );
};
