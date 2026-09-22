import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { api } from '../lib/api.ts';
import { CredentialSummaryItem, IssuedCredentialSlip, Department } from '../types.ts';
import { CredentialSlipModal } from './CredentialSlipModal.tsx';
import {
  KeyRound,
  Search,
  RotateCcw,
  ShieldCheck,
  ShieldAlert,
  Users,
  Filter,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Building2,
  Clock,
  UserCheck,
  GraduationCap,
  Copy,
  Check,
  Lock,
  Power,
  RefreshCw,
} from 'lucide-react';

export const CredentialManagementView: React.FC = () => {
  const { currentUser } = useAuth();
  const [credentials, setCredentials] = useState<CredentialSummaryItem[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState<string>('');
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [selectedRole, setSelectedRole] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');

  // Username lookup tool
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupResults, setLookupResults] = useState<any[]>([]);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Action states
  const [activeSlip, setActiveSlip] = useState<IssuedCredentialSlip | null>(null);
  const [resetTargetUser, setResetTargetUser] = useState<CredentialSummaryItem | null>(null);
  const [resetReason, setResetReason] = useState('Forgotten password');
  const [resetLoading, setResetLoading] = useState(false);

  // Toggle active confirmation
  const [toggleTargetUser, setToggleTargetUser] = useState<CredentialSummaryItem | null>(null);
  const [toggleLoading, setToggleLoading] = useState(false);

  // Audit logs tab
  const [showAuditLogs, setShowAuditLogs] = useState(false);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);

  const isPrincipal = currentUser?.role === 'ADMIN';
  const isHod = currentUser?.role === 'FACULTY' && currentUser?.facultyPosition === 'HOD';
  const isTeacher = currentUser?.role === 'FACULTY' && currentUser?.facultyPosition !== 'HOD';

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      // 1. Fetch departments for Principal filter
      if (isPrincipal) {
        const dRes = await api.getDepartments();
        setDepartments(dRes);
      }

      // 2. Fetch credentials list
      const res = await api.getCredentials({
        departmentId: isPrincipal ? (selectedDept || undefined) : undefined,
        year: selectedYear !== 'all' ? parseInt(selectedYear, 10) : undefined,
        role: selectedRole !== 'all' ? selectedRole : undefined,
        status: selectedStatus !== 'all' ? selectedStatus : undefined,
        search: search || undefined,
      });

      setCredentials(res.credentials || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load credentials registry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedDept, selectedYear, selectedRole, selectedStatus]);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  // Username lookup handler
  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupQuery.trim()) return;
    setLookupLoading(true);
    try {
      const res = await api.lookupUsernames(lookupQuery);
      setLookupResults(res.results || []);
    } catch (err: any) {
      console.error('Username lookup error:', err);
    } finally {
      setLookupLoading(false);
    }
  };

  // Load audit logs
  const loadAuditLogs = async () => {
    setAuditLoading(true);
    try {
      const res = await api.getAuditLogs(isHod ? currentUser?.departmentId : undefined);
      setAuditLogs(res.logs || []);
    } catch (err: any) {
      console.error('Audit log fetch error:', err);
    } finally {
      setAuditLoading(false);
    }
  };

  const handleToggleAudit = () => {
    const next = !showAuditLogs;
    setShowAuditLogs(next);
    if (next && auditLogs.length === 0) {
      loadAuditLogs();
    }
  };

  // Perform Password Reset
  const handleConfirmReset = async () => {
    if (!resetTargetUser) return;
    setResetLoading(true);
    try {
      const res = await api.resetPassword({
        targetUserId: resetTargetUser.userId,
        reason: resetReason,
      });
      setResetTargetUser(null);
      setActiveSlip(res.slip);
      await loadData();
      if (showAuditLogs) {
        await loadAuditLogs();
      }
    } catch (err: any) {
      alert(err.message || 'Failed to reset password.');
    } finally {
      setResetLoading(false);
    }
  };

  // Toggle User Active Status
  const handleConfirmToggleActive = async () => {
    if (!toggleTargetUser) return;
    setToggleLoading(true);
    try {
      await api.toggleUserActive({
        targetUserId: toggleTargetUser.userId,
        isActive: !toggleTargetUser.isActive,
        reason: toggleTargetUser.isActive ? 'Deactivated by staff' : 'Reactivated by staff',
      });
      setToggleTargetUser(null);
      await loadData();
      if (showAuditLogs) {
        await loadAuditLogs();
      }
    } catch (err: any) {
      alert(err.message || 'Failed to update account status.');
    } finally {
      setToggleLoading(false);
    }
  };

  const handleCopyUsername = (uName: string, id: string) => {
    navigator.clipboard.writeText(uName);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Scope Banner based on Catholicate College Core Policy */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-100 flex-shrink-0">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">Credential Management Desk</h2>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold tracking-wide uppercase bg-slate-100 text-slate-700 border border-slate-200">
                {isPrincipal ? 'Principal Scope' : isHod ? 'HOD Scope' : 'Class Teacher Scope'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {isPrincipal && 'Authorized for college-wide username reference and authorized password resets. Passwords remain private to users.'}
              {isHod && 'Restricted to own department members. Cross-department credential actions are forbidden and blocked.'}
              {isTeacher && 'Restricted to students in your assigned class. Only temporary reset passwords can be issued.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {(isPrincipal || isHod) && (
            <button
              onClick={handleToggleAudit}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition shadow-2xs ${
                showAuditLogs
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{showAuditLogs ? 'Hide Audit Logs' : 'View Audit Logs'}</span>
            </button>
          )}

          <button
            onClick={loadData}
            disabled={loading}
            className="p-2 text-slate-500 hover:text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition"
            title="Refresh list"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Forgotten Username Quick Lookup Section */}
      <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/70 border border-amber-200/80 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-amber-700" />
            <h3 className="text-xs font-bold text-amber-900 uppercase tracking-wider">
              Forgotten Username Lookup (No Password Reset Required)
            </h3>
          </div>
          <span className="text-[11px] text-amber-800 font-medium">
            Find and remind students or teachers of their official login username without forcing a password reset
          </span>
        </div>

        <form onSubmit={handleLookup} className="flex gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              value={lookupQuery}
              onChange={(e) => setLookupQuery(e.target.value)}
              placeholder="Search by student register number, employee ID, or name..."
              className="w-full pl-3.5 pr-4 py-2 bg-white border border-amber-300 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
            />
          </div>
          <button
            type="submit"
            disabled={lookupLoading || !lookupQuery.trim()}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold transition"
          >
            {lookupLoading ? 'Searching...' : 'Find Username'}
          </button>
        </form>

        {lookupResults.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-2 animate-in fade-in">
            {lookupResults.map((res) => (
              <div
                key={res.id}
                className="p-3 bg-white rounded-xl border border-amber-200 shadow-2xs flex items-center justify-between gap-2"
              >
                <div className="truncate">
                  <div className="font-bold text-xs text-slate-900 truncate">{res.name}</div>
                  <div className="text-[11px] text-slate-500 font-mono">{res.identifier} • {res.departmentName}</div>
                  <div className="mt-1 flex items-center gap-1.5">
                    <span className="text-[10px] text-slate-400">Username:</span>
                    <span className="font-mono font-bold text-xs text-indigo-700 select-all">{res.username}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyUsername(res.username, res.id)}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 transition flex-shrink-0"
                  title="Copy Username"
                >
                  {copiedId === res.id ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Audit Log Panel (conditionally shown) */}
      {showAuditLogs && (isPrincipal || isHod) && (
        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3 animate-in fade-in">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-indigo-600" />
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Credential Security Audit Trail ({isPrincipal ? 'College-wide' : 'Department Scope'})
              </h3>
            </div>
            <span className="text-[11px] text-slate-500">
              Zero passwords recorded in logs • All actions tied to staff identity
            </span>
          </div>

          {auditLoading ? (
            <div className="py-6 text-center text-xs text-slate-500">Loading audit log events...</div>
          ) : auditLogs.length === 0 ? (
            <div className="py-4 text-center text-xs text-slate-500">No credential modification events recorded yet.</div>
          ) : (
            <div className="overflow-x-auto max-h-64 divide-y divide-slate-100">
              {auditLogs.map((log: any) => (
                <div key={log.id} className="py-2.5 flex items-start justify-between text-xs gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{log.action.replace('_', ' ')}</span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-700">
                        {log.target_type}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Target: <span className="font-semibold text-slate-700">{log.details?.targetName || log.target_id}</span>
                      {log.details?.targetUsername && ` (${log.details.targetUsername})`}
                      {log.details?.reason && ` • Reason: "${log.details.reason}"`}
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0 text-[11px] text-slate-400">
                    <div>By: <span className="font-medium text-slate-600">{log.actor_name}</span> ({log.actor_role})</div>
                    <div>{new Date(log.timestamp).toLocaleString()}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2.5">
          {/* Search Box */}
          <div className="md:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, reg no, emp id, or username..."
              className="w-full pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            />
          </div>

          {/* Department Filter (Principal only) */}
          {isPrincipal && (
            <div>
              <select
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="w-full py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
              >
                <option value="">All Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Academic Year Filter */}
          <div>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="w-full py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            >
              <option value="all">All Academic Years</option>
              <option value="1">1st Year Students</option>
              <option value="2">2nd Year Students</option>
              <option value="3">3rd Year Students</option>
              <option value="4">4th Year Students</option>
            </select>
          </div>

          {/* Role Filter */}
          {!isTeacher && (
            <div>
              <select
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                className="w-full py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
              >
                <option value="all">All Roles</option>
                <option value="STUDENT">Students</option>
                <option value="FACULTY">Faculty / Teachers</option>
              </select>
            </div>
          )}

          {/* Password Status Filter */}
          <div>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full py-2 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            >
              <option value="all">All Statuses</option>
              <option value="ACTIVE">Active Accounts</option>
              <option value="INACTIVE">Inactive / Deactivated</option>
            </select>
          </div>
        </div>
      </div>

      {/* Credentials Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-slate-600" />
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Issued Accounts & Passwords ({credentials.length})
            </span>
          </div>
          <span className="text-[11px] text-slate-400 font-medium">
            Passwords hashed with Bcrypt • NEVER displayed in plain text
          </span>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-500">Loading credentials registry...</div>
        ) : credentials.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500 space-y-1">
            <p className="font-semibold text-slate-700">No account credentials found matching the filters.</p>
            <p>Try clearing filters or search terms.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50/80 text-slate-500 uppercase tracking-wider text-[10px] border-b border-slate-100">
                <tr>
                  <th className="py-3 px-4 font-bold">User / Recipient</th>
                  <th className="py-3 px-4 font-bold">Identifier</th>
                  <th className="py-3 px-4 font-bold">Assigned Username</th>
                  <th className="py-3 px-4 font-bold">Department & Class</th>
                  <th className="py-3 px-4 font-bold">Password Status</th>
                  <th className="py-3 px-4 font-bold">Account</th>
                  <th className="py-3 px-4 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {credentials.map((item) => {
                  const isTemp = item.mustChangePassword;
                  const isCurrentTargetPrincipal = item.role === 'ADMIN' || item.facultyPosition === 'PRINCIPAL';
                  const canReset = isPrincipal || (!isCurrentTargetPrincipal && (isHod || isTeacher));

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/60 transition">
                      {/* Name & Avatar */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs flex-shrink-0 ${
                            item.role === 'STUDENT'
                              ? 'bg-sky-100 text-sky-800'
                              : item.facultyPosition === 'PRINCIPAL'
                              ? 'bg-purple-100 text-purple-800'
                              : 'bg-indigo-100 text-indigo-800'
                          }`}>
                            {item.role === 'STUDENT' ? <GraduationCap className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900">{item.name}</div>
                            <div className="text-[11px] text-slate-400">
                              {item.role === 'STUDENT' ? 'Student' : (item.facultyPosition || 'Teacher')}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Reg No / Emp ID */}
                      <td className="py-3 px-4 font-mono font-medium text-slate-600">
                        {item.identifier}
                      </td>

                      {/* Username Badge */}
                      <td className="py-3 px-4">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-indigo-900 font-mono font-bold text-xs">
                          <span>{item.username}</span>
                          <button
                            type="button"
                            onClick={() => handleCopyUsername(item.username, item.id)}
                            className="text-slate-400 hover:text-slate-700"
                            title="Copy username"
                          >
                            {copiedId === item.id ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      </td>

                      {/* Department / Class */}
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-800">{item.departmentCode || item.departmentName}</div>
                        <div className="text-[11px] text-slate-400">{item.className || `${item.academicYear} Year`}</div>
                      </td>

                      {/* Password Status */}
                      <td className="py-3 px-4">
                        {isTemp ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            <Clock className="w-3 h-3 text-amber-500" />
                            Temporary Password
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                            Password Changed
                          </span>
                        )}
                      </td>

                      {/* Account Status */}
                      <td className="py-3 px-4">
                        {item.isActive ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                            Deactivated
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {canReset ? (
                            <button
                              type="button"
                              onClick={() => {
                                setResetTargetUser(item);
                                setResetReason('Assisting user with password reset');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 transition"
                              title="Reset password and issue temporary credential slip"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Reset Password</span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">Protected</span>
                          )}

                          {(isPrincipal || isHod) && !isCurrentTargetPrincipal && (
                            <button
                              type="button"
                              onClick={() => setToggleTargetUser(item)}
                              className={`p-1.5 rounded-lg border transition ${
                                item.isActive
                                  ? 'text-rose-600 hover:bg-rose-50 border-slate-200'
                                  : 'text-emerald-600 hover:bg-emerald-50 border-slate-200'
                              }`}
                              title={item.isActive ? 'Deactivate Account' : 'Activate Account'}
                            >
                              <Power className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Password Reset Confirmation Dialog */}
      {resetTargetUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center flex-shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Reset Account Password</h3>
                <p className="text-xs text-slate-500">Catholicate College Credential Service</p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Recipient:</span>
                <span className="font-bold text-slate-900">{resetTargetUser.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Username:</span>
                <span className="font-mono font-bold text-indigo-700">{resetTargetUser.username}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Department:</span>
                <span className="font-medium text-slate-700">{resetTargetUser.departmentName}</span>
              </div>
            </div>

            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900/90 leading-relaxed flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <span>
                Resetting will immediately invalidate all active sessions for this account. A secure temporary password will be generated and printed on an official credential slip.
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Reason for Password Reset
              </label>
              <select
                value={resetReason}
                onChange={(e) => setResetReason(e.target.value)}
                className="w-full py-2 px-3 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                <option value="Forgotten password">Forgotten password assistance</option>
                <option value="Initial credential issuance">Initial credential issuance</option>
                <option value="Account recovery">Account recovery assistance</option>
                <option value="Security rotation">Security rotation</option>
              </select>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setResetTargetUser(null)}
                disabled={resetLoading}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-white border border-slate-300 hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                disabled={resetLoading}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 transition flex items-center gap-1.5"
              >
                {resetLoading ? 'Generating Temporary Password...' : 'Confirm & Issue Slip'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toggle Active Confirmation Dialog */}
      {toggleTargetUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                toggleTargetUser.isActive ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
              }`}>
                <Power className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {toggleTargetUser.isActive ? 'Deactivate Account' : 'Activate Account'}
                </h3>
                <p className="text-xs text-slate-500">Preserves all academic marks and attendance history</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Are you sure you want to {toggleTargetUser.isActive ? 'deactivate' : 'activate'} <strong>{toggleTargetUser.name}</strong> ({toggleTargetUser.username})?
              {toggleTargetUser.isActive && ' All existing sessions will be immediately revoked, preventing login until reactivated.'}
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setToggleTargetUser(null)}
                disabled={toggleLoading}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-white border border-slate-300 hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmToggleActive}
                disabled={toggleLoading}
                className={`px-4 py-2 rounded-xl text-xs font-semibold text-white transition ${
                  toggleTargetUser.isActive ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {toggleLoading ? 'Updating Status...' : toggleTargetUser.isActive ? 'Deactivate Account' : 'Activate Account'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Official Issued Credential Slip Modal */}
      {activeSlip && (
        <CredentialSlipModal slip={activeSlip} onClose={() => setActiveSlip(null)} />
      )}
    </div>
  );
};
