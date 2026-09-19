import React, { useState } from 'react';
import { api } from '../lib/api.ts';
import { RosterChangeRequest, Department } from '../types.ts';
import {
  X,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Building2,
  Calendar,
  User,
  GraduationCap,
  Briefcase,
  FileText,
  ShieldCheck,
  Clock,
} from 'lucide-react';

interface RosterReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  request: RosterChangeRequest | null;
  departments: Department[];
  onSuccess: () => void;
}

export const RosterReviewModal: React.FC<RosterReviewModalProps> = ({
  isOpen,
  onClose,
  request,
  departments,
  onSuccess,
}) => {
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen || !request) return null;

  const department = departments.find((d) => d.id === request.departmentId);
  const isAddition = request.actionType === 'ADD';
  const isStudent = request.targetType === 'STUDENT';

  const handleDecision = async (status: 'APPROVED' | 'REJECTED') => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.reviewRosterRequest(request.id, {
        status,
        remarks: remarks.trim() || undefined,
      });

      setSuccessMsg(
        status === 'APPROVED'
          ? 'Application approved and changes executed immediately in the college database!'
          : 'Application rejected.'
      );

      setTimeout(() => {
        onSuccess();
        onClose();
      }, 1200);
    } catch (err: any) {
      setError(err.message || 'Failed to submit decision');
    } finally {
      setSubmitting(false);
    }
  };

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
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Principal Decision: {isAddition ? 'Addition' : 'Termination'} Application
              </h3>
              <p className="text-xs text-slate-500">
                Governance review for {isStudent ? 'Student' : 'Faculty'} roster change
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

        {/* Content */}
        <div className="p-6 space-y-4">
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

          {/* Overview Metadata Card */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
              <div className="flex items-center space-x-2">
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wider ${
                    isAddition ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {request.actionType} {request.targetType}
                </span>
                <span className="text-xs text-slate-500 font-mono">ID: {request.id}</span>
              </div>
              <div className="flex items-center space-x-1 text-xs text-slate-500">
                <Calendar className="w-3.5 h-3.5" />
                <span>{new Date(request.createdAt).toLocaleDateString()}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-400 block mb-0.5">Department</span>
                <span className="font-semibold text-slate-800">
                  {department?.name} ({department?.code})
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Submitted By</span>
                <span className="font-semibold text-slate-800">
                  {request.requestedByName} ({request.requestedByRole})
                </span>
              </div>
            </div>
          </div>

          {/* Personnel Details */}
          <div className="border border-slate-200 rounded-lg p-4 space-y-2.5">
            <h4 className="text-xs font-bold text-slate-900 flex items-center space-x-1.5">
              {isStudent ? (
                <GraduationCap className="w-4 h-4 text-indigo-600" />
              ) : (
                <Briefcase className="w-4 h-4 text-indigo-600" />
              )}
              <span>
                {isAddition ? 'Proposed Personnel Profile' : 'Target Personnel for Termination'}
              </span>
            </h4>

            {isAddition && request.details ? (
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-700 bg-slate-50 p-3 rounded-lg">
                <div>
                  <span className="text-slate-400">Full Name:</span>{' '}
                  <span className="font-bold text-slate-900">{request.details.name}</span>
                </div>
                <div>
                  <span className="text-slate-400">Email:</span> {request.details.email}
                </div>
                {isStudent ? (
                  <>
                    <div>
                      <span className="text-slate-400">Class Section:</span>{' '}
                      <span className="font-mono">{request.details.classId}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">Semester:</span> S{request.details.semester}
                    </div>
                    {request.details.registerNumber && (
                      <div>
                        <span className="text-slate-400">Register No:</span>{' '}
                        <span className="font-mono">{request.details.registerNumber}</span>
                      </div>
                    )}
                    {request.details.bloodGroup && (
                      <div>
                        <span className="text-slate-400">Blood Group:</span>{' '}
                        {request.details.bloodGroup}
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div>
                      <span className="text-slate-400">Designation:</span>{' '}
                      <span className="font-semibold text-slate-900">{request.details.designation}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">Qualification:</span>{' '}
                      {request.details.qualification}
                    </div>
                    {request.details.employeeId && (
                      <div>
                        <span className="text-slate-400">Employee ID:</span>{' '}
                        <span className="font-mono">{request.details.employeeId}</span>
                      </div>
                    )}
                  </>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-700 bg-slate-50 p-3 rounded-lg">
                <div>
                  <span className="text-slate-400">Name:</span>{' '}
                  <span className="font-bold text-slate-900">{request.targetName}</span>
                </div>
                <div>
                  <span className="text-slate-400">Identifier:</span>{' '}
                  <span className="font-mono">{request.targetIdentifier || request.targetId}</span>
                </div>
              </div>
            )}
          </div>

          {/* Stated Justification by HOD */}
          <div className="border border-slate-200 rounded-lg p-4 space-y-1.5">
            <span className="text-xs font-bold text-slate-800 flex items-center space-x-1.5">
              <FileText className="w-3.5 h-3.5 text-slate-500" />
              <span>HOD Statement & Reason for Action</span>
            </span>
            <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-100 italic">
              "{request.reason}"
            </p>
          </div>

          {/* Principal Review Remarks */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Principal Review Remarks & Institutional Order (Optional)
            </label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g., Approved as per University Senate Circular #402"
              className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Action Buttons */}
          <div className="pt-3 flex items-center justify-end space-x-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleDecision('REJECTED')}
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 transition shadow-xs flex items-center space-x-1.5"
            >
              <XCircle className="w-4 h-4" />
              <span>Reject Request</span>
            </button>
            <button
              type="button"
              onClick={() => handleDecision('APPROVED')}
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition shadow-xs flex items-center space-x-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Approve & Execute Action</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
