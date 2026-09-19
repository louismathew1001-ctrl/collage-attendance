import React, { useState, useEffect } from 'react';
import { api } from '../lib/api.ts';
import {
  Department,
  ClassSection,
  Student,
  Faculty,
  User,
  RosterTargetType,
  RosterActionType,
} from '../types.ts';
import {
  X,
  UserPlus,
  UserMinus,
  AlertCircle,
  CheckCircle2,
  Building2,
  Layers,
  GraduationCap,
  Briefcase,
  ShieldAlert,
} from 'lucide-react';

export type RosterModalMode =
  | 'ADD_STUDENT'
  | 'TERMINATE_STUDENT'
  | 'ADD_TEACHER'
  | 'TERMINATE_TEACHER';

interface RosterManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: RosterModalMode;
  currentUser: User;
  departments: Department[];
  classes: ClassSection[];
  targetStudent?: Student | null;
  targetTeacher?: Faculty | null;
  onSuccess: () => void;
}

export const RosterManagementModal: React.FC<RosterManagementModalProps> = ({
  isOpen,
  onClose,
  mode,
  currentUser,
  departments,
  classes,
  targetStudent,
  targetTeacher,
  onSuccess,
}) => {
  const isHOD = currentUser.role === 'FACULTY' && currentUser.facultyPosition === 'HOD';
  const isPrincipal = currentUser.role === 'ADMIN';

  // Default department ID: HOD is locked to their department, Principal can pick
  const defaultDeptId = isHOD
    ? currentUser.departmentId || 'dept-cse'
    : targetStudent?.departmentId || targetTeacher?.departmentId || departments[0]?.id || 'dept-cse';

  const [departmentId, setDepartmentId] = useState(defaultDeptId);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Student Form State
  const [studentName, setStudentName] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [studentPhone, setStudentPhone] = useState('');
  const [registerNumber, setRegisterNumber] = useState('');
  const [classId, setClassId] = useState('');
  const [semester, setSemester] = useState<number>(1);
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [bloodGroup, setBloodGroup] = useState('O+');

  // Teacher Form State
  const [teacherName, setTeacherName] = useState('');
  const [teacherEmail, setTeacherEmail] = useState('');
  const [teacherPhone, setTeacherPhone] = useState('');
  const [designation, setDesignation] = useState('Assistant Professor');
  const [qualification, setQualification] = useState('M.Tech in Engineering');
  const [employeeId, setEmployeeId] = useState('');

  // Shared Reason / Justification
  const [reason, setReason] = useState('');

  // Available classes for selected department
  const filteredClasses = (classes || []).filter((c) => c.departmentId === departmentId);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setSuccessMsg(null);
      setReason('');

      if (isHOD) {
        setDepartmentId(currentUser.departmentId || 'dept-cse');
      } else if (targetStudent?.departmentId) {
        setDepartmentId(targetStudent.departmentId);
      } else if (targetTeacher?.departmentId) {
        setDepartmentId(targetTeacher.departmentId);
      }

      // Reset add fields
      setStudentName('');
      setStudentEmail('');
      setStudentPhone('');
      setRegisterNumber('');
      setSemester(1);
      setDateOfBirth('2004-06-15');
      setBloodGroup('O+');

      setTeacherName('');
      setTeacherEmail('');
      setTeacherPhone('');
      setDesignation('Assistant Professor');
      setQualification('M.Tech in Engineering');
      setEmployeeId('');
    }
  }, [isOpen, mode, isHOD, currentUser, targetStudent, targetTeacher]);

  useEffect(() => {
    if (filteredClasses.length > 0 && !classId) {
      setClassId(filteredClasses[0].id);
      setSemester(filteredClasses[0].semester || 1);
    }
  }, [filteredClasses, classId]);

  if (!isOpen) return null;

  const handleClassChange = (newClassId: string) => {
    setClassId(newClassId);
    const cls = filteredClasses.find((c) => c.id === newClassId);
    if (cls) {
      setSemester(cls.semester);
    }
  };

  const currentDeptObj = departments.find((d) => d.id === departmentId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!reason.trim()) {
      setError('A comprehensive justification / reason is mandatory for all personnel actions.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'ADD_STUDENT') {
        if (!studentName.trim() || !studentEmail.trim()) {
          throw new Error('Student full name and email are required.');
        }
        if (!classId) {
          throw new Error('Please select an enrolled class section.');
        }

        if (isPrincipal) {
          // Direct enrollment by Principal
          await api.directAddStudent({
            departmentId,
            classId,
            name: studentName.trim(),
            email: studentEmail.trim(),
            phone: studentPhone.trim() || undefined,
            registerNumber: registerNumber.trim() || undefined,
            semester,
            dateOfBirth: dateOfBirth || undefined,
            bloodGroup: bloodGroup || undefined,
            reason: reason.trim(),
          });
          setSuccessMsg('Student successfully enrolled directly into the department registry!');
        } else {
          // HOD applies for addition
          const res = await api.submitRosterRequest({
            targetType: 'STUDENT',
            actionType: 'ADD',
            departmentId,
            details: {
              name: studentName.trim(),
              email: studentEmail.trim(),
              phone: studentPhone.trim() || undefined,
              registerNumber: registerNumber.trim() || undefined,
              classId,
              semester,
              dateOfBirth: dateOfBirth || undefined,
              bloodGroup: bloodGroup || undefined,
            },
            reason: reason.trim(),
          });
          setSuccessMsg(res.message || 'Application submitted! Awaiting Principal review and approval.');
        }
      } else if (mode === 'TERMINATE_STUDENT') {
        if (!targetStudent) throw new Error('No target student selected.');

        if (isPrincipal) {
          await api.directTerminateStudent(targetStudent.id, reason.trim());
          setSuccessMsg('Student enrollment has been terminated and deactivated from registry.');
        } else {
          const res = await api.submitRosterRequest({
            targetType: 'STUDENT',
            actionType: 'TERMINATE',
            departmentId: targetStudent.departmentId,
            targetId: targetStudent.id,
            targetName: targetStudent.name,
            targetIdentifier: targetStudent.registerNumber,
            reason: reason.trim(),
          });
          setSuccessMsg(res.message || 'Termination application submitted! Awaiting Principal review and approval.');
        }
      } else if (mode === 'ADD_TEACHER') {
        if (!teacherName.trim() || !teacherEmail.trim()) {
          throw new Error('Faculty full name and email are required.');
        }

        if (isPrincipal) {
          await api.directAddTeacher({
            departmentId,
            name: teacherName.trim(),
            email: teacherEmail.trim(),
            phone: teacherPhone.trim() || undefined,
            designation,
            qualification: qualification.trim(),
            employeeId: employeeId.trim() || undefined,
            reason: reason.trim(),
          });
          setSuccessMsg('Faculty member appointed directly into the department!');
        } else {
          const res = await api.submitRosterRequest({
            targetType: 'TEACHER',
            actionType: 'ADD',
            departmentId,
            details: {
              name: teacherName.trim(),
              email: teacherEmail.trim(),
              phone: teacherPhone.trim() || undefined,
              designation,
              qualification: qualification.trim(),
              employeeId: employeeId.trim() || undefined,
            },
            reason: reason.trim(),
          });
          setSuccessMsg(res.message || 'Faculty appointment request submitted! Awaiting Principal review and approval.');
        }
      } else if (mode === 'TERMINATE_TEACHER') {
        if (!targetTeacher) throw new Error('No target faculty member selected.');

        if (isPrincipal) {
          await api.directTerminateTeacher(targetTeacher.id, reason.trim());
          setSuccessMsg('Faculty appointment terminated and access revoked.');
        } else {
          const res = await api.submitRosterRequest({
            targetType: 'TEACHER',
            actionType: 'TERMINATE',
            departmentId: targetTeacher.departmentId,
            targetId: targetTeacher.id,
            targetName: targetTeacher.name,
            targetIdentifier: targetTeacher.employeeId,
            reason: reason.trim(),
          });
          setSuccessMsg(res.message || 'Faculty termination application submitted! Awaiting Principal review and approval.');
        }
      }

      setTimeout(() => {
        onSuccess();
        onClose();
      }, 1200);
    } catch (err: any) {
      setError(err.message || 'Action failed');
    } finally {
      setSubmitting(false);
    }
  };

  const modalTitles = {
    ADD_STUDENT: isHOD ? 'Apply to Add Student' : 'Enroll New Student',
    TERMINATE_STUDENT: isHOD ? 'Apply to Terminate Student' : 'Terminate Student Enrollment',
    ADD_TEACHER: isHOD ? 'Apply to Appoint Faculty' : 'Appoint Faculty Member',
    TERMINATE_TEACHER: isHOD ? 'Apply to Terminate Faculty' : 'Terminate Faculty Appointment',
  };

  const isAddition = mode === 'ADD_STUDENT' || mode === 'ADD_TEACHER';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden my-8">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center space-x-3">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                isAddition ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
              }`}
            >
              {isAddition ? <UserPlus className="w-5 h-5" /> : <UserMinus className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{modalTitles[mode]}</h3>
              <p className="text-xs text-slate-500">
                {isHOD
                  ? 'Application routed to Principal for mandatory governance approval'
                  : 'College Principal administrative personnel registry'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Status Banners */}
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Workflow Advisory Box */}
          <div className="p-3 bg-indigo-50/70 border border-indigo-100 rounded-lg text-xs text-indigo-900 flex items-start space-x-2.5">
            <ShieldAlert className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" />
            <div className="space-y-1">
              <p className="font-semibold">Institutional Governance Policy</p>
              <p className="text-[11px] text-indigo-700">
                {isHOD
                  ? `Department Heads can submit additions and terminations solely for ${
                      currentDeptObj?.name || 'their assigned department'
                    }. Official action takes effect only upon Principal approval.`
                  : 'Principal has authority to enact direct additions and terminations, or review submissions from Department Heads.'}
              </p>
            </div>
          </div>

          {/* Department Selection / Lock */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Academic Department
            </label>
            {isHOD ? (
              <div className="flex items-center space-x-2 p-2.5 bg-slate-100 border border-slate-200 rounded-lg text-xs text-slate-800 font-medium">
                <Building2 className="w-4 h-4 text-slate-500" />
                <span>
                  {currentDeptObj?.name} ({currentDeptObj?.code})
                </span>
                <span className="ml-auto px-2 py-0.5 bg-slate-200 text-slate-600 rounded text-[10px] font-mono">
                  Locked to HOD Dept
                </span>
              </div>
            ) : (
              <select
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                disabled={!isAddition}
                className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 bg-white"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* MODE: ADD_STUDENT */}
          {mode === 'ADD_STUDENT' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Student Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="e.g., Jennifer Lawrence"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Student Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={studentEmail}
                    onChange={(e) => setStudentEmail(e.target.value)}
                    placeholder="e.g., jennifer.l@student.college.edu"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Class & Section *
                  </label>
                  <select
                    value={classId}
                    onChange={(e) => handleClassChange(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 bg-white"
                  >
                    {filteredClasses.length === 0 ? (
                      <option value="">No classes found for this department</option>
                    ) : (
                      filteredClasses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} (Semester {c.semester})
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Register Number (Optional)
                  </label>
                  <input
                    type="text"
                    value={registerNumber}
                    onChange={(e) => setRegisterNumber(e.target.value)}
                    placeholder="Auto-generated if empty"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Semester
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={semester}
                    onChange={(e) => setSemester(Number(e.target.value))}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Blood Group
                  </label>
                  <select
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 bg-white"
                  >
                    {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contact Phone (Optional)
                </label>
                <input
                  type="text"
                  value={studentPhone}
                  onChange={(e) => setStudentPhone(e.target.value)}
                  placeholder="+1 (555) 000-0000"
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          )}

          {/* MODE: TERMINATE_STUDENT */}
          {mode === 'TERMINATE_STUDENT' && targetStudent && (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">{targetStudent.name}</span>
                <span className="px-2 py-0.5 bg-slate-200 text-slate-700 rounded text-[11px] font-mono">
                  {targetStudent.registerNumber}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                <div>
                  <span className="text-slate-400">Email:</span> {targetStudent.email}
                </div>
                <div>
                  <span className="text-slate-400">Class:</span> {targetStudent.classId}
                </div>
                <div>
                  <span className="text-slate-400">Semester:</span> S{targetStudent.semester}
                </div>
                <div>
                  <span className="text-slate-400">Blood Group:</span> {targetStudent.bloodGroup}
                </div>
              </div>
            </div>
          )}

          {/* MODE: ADD_TEACHER */}
          {mode === 'ADD_TEACHER' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Faculty Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={teacherName}
                    onChange={(e) => setTeacherName(e.target.value)}
                    placeholder="e.g., Dr. Marcus Thorne"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Institutional Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={teacherEmail}
                    onChange={(e) => setTeacherEmail(e.target.value)}
                    placeholder="e.g., marcus.t@college.edu"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Academic Designation *
                  </label>
                  <select
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 bg-white"
                  >
                    <option value="Assistant Professor">Assistant Professor</option>
                    <option value="Associate Professor">Associate Professor</option>
                    <option value="Professor">Professor</option>
                    <option value="Adjunct Lecturer">Adjunct Lecturer</option>
                    <option value="Senior Lecturer">Senior Lecturer</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Qualifications *
                  </label>
                  <input
                    type="text"
                    required
                    value={qualification}
                    onChange={(e) => setQualification(e.target.value)}
                    placeholder="e.g., Ph.D. in Computer Engineering"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Employee ID (Optional)
                  </label>
                  <input
                    type="text"
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                    placeholder="Auto-assigned if blank"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Contact Phone (Optional)
                  </label>
                  <input
                    type="text"
                    value={teacherPhone}
                    onChange={(e) => setTeacherPhone(e.target.value)}
                    placeholder="+1 (555) 012-3456"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
            </div>
          )}

          {/* MODE: TERMINATE_TEACHER */}
          {mode === 'TERMINATE_TEACHER' && targetTeacher && (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">{targetTeacher.name}</span>
                <span className="px-2 py-0.5 bg-slate-200 text-slate-700 rounded text-[11px] font-mono">
                  {targetTeacher.employeeId}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                <div>
                  <span className="text-slate-400">Designation:</span> {targetTeacher.designation}
                </div>
                <div>
                  <span className="text-slate-400">Email:</span> {targetTeacher.email}
                </div>
                <div>
                  <span className="text-slate-400">Qualification:</span> {targetTeacher.qualification}
                </div>
                <div>
                  <span className="text-slate-400">Position:</span> {targetTeacher.facultyPosition}
                </div>
              </div>
            </div>
          )}

          {/* Mandatory Stated Reason / Justification */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Institutional Reason / Justification *
            </label>
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                isAddition
                  ? 'Specify admission grounds, merit quota, inter-university transfer, or department faculty requirements...'
                  : 'Specify official grounds for termination (e.g. course transfer, academic dismissal, resignation, contract conclusion)...'
              }
              className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 placeholder:text-slate-400"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-2 flex items-center justify-end space-x-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`px-4 py-2 text-xs font-semibold text-white rounded-lg transition shadow-xs flex items-center space-x-2 ${
                isAddition
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-rose-600 hover:bg-rose-700'
              } ${submitting ? 'opacity-70 cursor-not-allowed' : ''}`}
            >
              {submitting ? (
                <span>Submitting...</span>
              ) : (
                <>
                  {isAddition ? <UserPlus className="w-4 h-4" /> : <UserMinus className="w-4 h-4" />}
                  <span>
                    {isHOD
                      ? 'Submit Application to Principal'
                      : isAddition
                      ? 'Direct Enroll / Appoint'
                      : 'Terminate Personnel'}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
