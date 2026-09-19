import React, { useState, useEffect } from 'react';
import { api } from '../lib/api.ts';
import {
  RosterChangeRequest,
  Department,
  ClassSection,
  User,
} from '../types.ts';
import {
  UserPlus,
  UserMinus,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  Filter,
  Building2,
  GraduationCap,
  Briefcase,
  Calendar,
  Eye,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { RosterManagementModal, RosterModalMode } from './RosterManagementModal.tsx';
import { RosterReviewModal } from './RosterReviewModal.tsx';

interface RosterRequestsViewProps {
  currentUser: User;
  departments: Department[];
  classes: ClassSection[];
  onDataChanged?: () => void;
}

export const RosterRequestsView: React.FC<RosterRequestsViewProps> = ({
  currentUser,
  departments,
  classes,
  onDataChanged,
}) => {
  const isPrincipal = currentUser.role === 'ADMIN';
  const isHOD = currentUser.role === 'FACULTY' && currentUser.facultyPosition === 'HOD';

  const [requests, setRequests] = useState<RosterChangeRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [targetTypeFilter, setTargetTypeFilter] = useState<'ALL' | 'STUDENT' | 'TEACHER'>('ALL');
  const [actionTypeFilter, setActionTypeFilter] = useState<'ALL' | 'ADD' | 'TERMINATE'>('ALL');
  const [deptFilter, setDeptFilter] = useState<string>(isHOD ? currentUser.departmentId || 'ALL' : 'ALL');

  // Modals state
  const [modalMode, setModalMode] = useState<RosterModalMode | null>(null);
  const [reviewRequest, setReviewRequest] = useState<RosterChangeRequest | null>(null);

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (isHOD) {
        params.departmentId = currentUser.departmentId;
      } else if (deptFilter !== 'ALL') {
        params.departmentId = deptFilter;
      }
      const res = await api.getRosterRequests(params);
      setRequests(res?.requests || []);
    } catch (err) {
      console.error('Failed to load roster requests', err);
      setRequests([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, [deptFilter]);

  const handleSuccess = () => {
    fetchRequests();
    if (onDataChanged) onDataChanged();
  };

  const safeRequests = Array.isArray(requests) ? requests : [];

  // Filter requests
  const filteredRequests = safeRequests.filter((req) => {
    if (statusFilter !== 'ALL' && req.status !== statusFilter) return false;
    if (targetTypeFilter !== 'ALL' && req.targetType !== targetTypeFilter) return false;
    if (actionTypeFilter !== 'ALL' && req.actionType !== actionTypeFilter) return false;
    if (deptFilter !== 'ALL' && req.departmentId !== deptFilter) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const targetName = (req.targetName || req.details?.name || '').toLowerCase();
      const identifier = (req.targetIdentifier || req.details?.registerNumber || req.details?.employeeId || '').toLowerCase();
      const reason = (req.reason || '').toLowerCase();
      const requester = (req.requestedByName || '').toLowerCase();
      if (!targetName.includes(q) && !identifier.includes(q) && !reason.includes(q) && !requester.includes(q)) {
        return false;
      }
    }
    return true;
  });

  // Calculate Metrics
  const totalCount = safeRequests.length;
  const pendingCount = safeRequests.filter((r) => r.status === 'PENDING').length;
  const approvedCount = safeRequests.filter((r) => r.status === 'APPROVED').length;
  const rejectedCount = safeRequests.filter((r) => r.status === 'REJECTED').length;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h2 className="text-base font-bold text-slate-900">
              {isPrincipal ? 'Staff & Student Personnel Approvals' : 'Department Personnel Change Requests'}
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl">
            {isPrincipal
              ? 'Review, approve, or reject addition and termination applications submitted by Department Heads for students and faculty members. Action is executed immediately upon approval.'
              : 'Submit applications for new student enrollment or faculty appointments, and apply for student or faculty terminations. Requests take effect upon Principal approval.'}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center space-x-2 shrink-0">
          <button
            onClick={() => setModalMode('ADD_STUDENT')}
            className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition shadow-xs"
          >
            <UserPlus className="w-4 h-4" />
            <span>{isPrincipal ? 'Enroll Student' : 'Apply: Add Student'}</span>
          </button>
          <button
            onClick={() => setModalMode('ADD_TEACHER')}
            className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition shadow-xs"
          >
            <UserPlus className="w-4 h-4" />
            <span>{isPrincipal ? 'Appoint Faculty' : 'Apply: Add Faculty'}</span>
          </button>
          <button
            onClick={fetchRequests}
            title="Refresh list"
            className="p-2 border border-slate-300 text-slate-600 hover:bg-slate-100 rounded-lg transition"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total Applications</span>
            <div className="w-7 h-7 rounded-md bg-slate-100 flex items-center justify-center text-slate-600">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{totalCount}</div>
          <div className="text-[11px] text-slate-400 mt-1">Recorded personnel workflows</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-700">Pending Review</span>
            <div className="w-7 h-7 rounded-md bg-amber-100 flex items-center justify-center text-amber-700">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-amber-800 mt-2">{pendingCount}</div>
          <div className="text-[11px] text-amber-600 mt-1">Awaiting Principal approval</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-700">Approved & Enacted</span>
            <div className="w-7 h-7 rounded-md bg-emerald-100 flex items-center justify-center text-emerald-700">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-emerald-800 mt-2">{approvedCount}</div>
          <div className="text-[11px] text-emerald-600 mt-1">Registry changes applied</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-700">Rejected Applications</span>
            <div className="w-7 h-7 rounded-md bg-rose-100 flex items-center justify-center text-rose-700">
              <XCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-rose-800 mt-2">{rejectedCount}</div>
          <div className="text-[11px] text-rose-600 mt-1">Not approved by Principal</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search candidate name, ID, justification, or requester..."
              className="w-full text-xs pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e: any) => setStatusFilter(e.target.value)}
              className="text-xs px-2.5 py-2 border border-slate-300 rounded-lg bg-white text-slate-700 focus:ring-2 focus:ring-indigo-500"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending Approval</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>

            {/* Target Filter */}
            <select
              value={targetTypeFilter}
              onChange={(e: any) => setTargetTypeFilter(e.target.value)}
              className="text-xs px-2.5 py-2 border border-slate-300 rounded-lg bg-white text-slate-700 focus:ring-2 focus:ring-indigo-500"
            >
              <option value="ALL">All Personnel</option>
              <option value="STUDENT">Students Only</option>
              <option value="TEACHER">Faculty Only</option>
            </select>

            {/* Action Filter */}
            <select
              value={actionTypeFilter}
              onChange={(e: any) => setActionTypeFilter(e.target.value)}
              className="text-xs px-2.5 py-2 border border-slate-300 rounded-lg bg-white text-slate-700 focus:ring-2 focus:ring-indigo-500"
            >
              <option value="ALL">All Actions</option>
              <option value="ADD">Additions Only</option>
              <option value="TERMINATE">Terminations Only</option>
            </select>

            {/* Department Filter (Principal Only) */}
            {isPrincipal && (
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="text-xs px-2.5 py-2 border border-slate-300 rounded-lg bg-white text-slate-700 focus:ring-2 focus:ring-indigo-500"
              >
                <option value="ALL">All Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {/* Requests Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-500">
            Loading personnel roster requests...
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <p className="text-xs font-semibold text-slate-700">No personnel requests found</p>
            <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
              {searchQuery || statusFilter !== 'ALL'
                ? 'Try adjusting your filters or search query.'
                : 'No student or faculty addition or termination requests have been recorded yet.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Application</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Personnel Category</th>
                  <th className="py-3 px-4">Candidate / Target</th>
                  <th className="py-3 px-4">Stated Reason</th>
                  <th className="py-3 px-4">Submitted By</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-center">Decision / Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRequests.map((req) => {
                  const dept = departments.find((d) => d.id === req.departmentId);
                  const isAdd = req.actionType === 'ADD';
                  const isStu = req.targetType === 'STUDENT';
                  const candidateName = req.targetName || req.details?.name || 'N/A';
                  const candidateId =
                    req.targetIdentifier ||
                    req.details?.registerNumber ||
                    req.details?.employeeId ||
                    req.targetId ||
                    '-';

                  return (
                    <tr key={req.id} className="hover:bg-slate-50/70 transition">
                      {/* Application Info */}
                      <td className="py-3 px-4">
                        <div className="font-mono text-slate-800 font-medium">{req.id}</div>
                        <div className="text-[10px] text-slate-400 flex items-center space-x-1 mt-0.5">
                          <Calendar className="w-3 h-3" />
                          <span>{new Date(req.createdAt).toLocaleDateString()}</span>
                        </div>
                      </td>

                      {/* Department */}
                      <td className="py-3 px-4">
                        <span className="font-semibold text-slate-800">{dept?.code}</span>
                        <div className="text-[10px] text-slate-400 truncate max-w-[120px]">
                          {dept?.name}
                        </div>
                      </td>

                      {/* Personnel Category & Action Badge */}
                      <td className="py-3 px-4">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center space-x-1 ${
                              isAdd ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {isAdd ? <UserPlus className="w-3 h-3" /> : <UserMinus className="w-3 h-3" />}
                            <span>
                              {req.actionType} {req.targetType}
                            </span>
                          </span>
                        </div>
                      </td>

                      {/* Candidate / Target */}
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{candidateName}</div>
                        <div className="text-[10px] text-slate-500 font-mono">{candidateId}</div>
                        {isAdd && req.details?.email && (
                          <div className="text-[10px] text-slate-400 truncate max-w-[150px]">
                            {req.details.email}
                          </div>
                        )}
                      </td>

                      {/* Reason */}
                      <td className="py-3 px-4 max-w-xs">
                        <p className="text-slate-700 line-clamp-2 italic" title={req.reason}>
                          "{req.reason}"
                        </p>
                      </td>

                      {/* Requester */}
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-800">{req.requestedByName}</div>
                        <div className="text-[10px] text-slate-400">{req.requestedByRole}</div>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`px-2.5 py-1 rounded text-[10px] font-bold inline-flex items-center space-x-1 ${
                            req.status === 'APPROVED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : req.status === 'REJECTED'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {req.status === 'APPROVED' && <CheckCircle2 className="w-3 h-3" />}
                          {req.status === 'REJECTED' && <XCircle className="w-3 h-3" />}
                          {req.status === 'PENDING' && <Clock className="w-3 h-3" />}
                          <span>{req.status}</span>
                        </span>
                        {req.reviewedByName && (
                          <div className="text-[9px] text-slate-400 mt-1">
                            By {req.reviewedByName}
                          </div>
                        )}
                      </td>

                      {/* Decision / Action */}
                      <td className="py-3 px-4 text-center">
                        {isPrincipal && req.status === 'PENDING' ? (
                          <button
                            onClick={() => setReviewRequest(req)}
                            className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded font-medium shadow-xs transition inline-flex items-center space-x-1 text-[11px]"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>Review & Decide</span>
                          </button>
                        ) : req.status === 'APPROVED' ? (
                          <div className="text-[11px] text-emerald-700 font-medium">
                            Enacted
                            {req.remarks && (
                              <div className="text-[9px] text-slate-400 italic truncate max-w-[120px]" title={req.remarks}>
                                {req.remarks}
                              </div>
                            )}
                          </div>
                        ) : req.status === 'REJECTED' ? (
                          <div className="text-[11px] text-rose-700 font-medium">
                            Rejected
                            {req.remarks && (
                              <div className="text-[9px] text-slate-400 italic truncate max-w-[120px]" title={req.remarks}>
                                {req.remarks}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">Awaiting Principal</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modals */}
      {modalMode && (
        <RosterManagementModal
          isOpen={true}
          mode={modalMode}
          currentUser={currentUser}
          departments={departments}
          classes={classes}
          onClose={() => setModalMode(null)}
          onSuccess={handleSuccess}
        />
      )}

      {reviewRequest && (
        <RosterReviewModal
          isOpen={true}
          request={reviewRequest}
          departments={departments}
          onClose={() => setReviewRequest(null)}
          onSuccess={handleSuccess}
        />
      )}
    </div>
  );
};
