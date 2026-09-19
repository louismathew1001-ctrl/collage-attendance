import React, { useState } from 'react';
import { api } from '../lib/api.ts';
import { SecurityTestResult } from '../types.ts';
import {
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Play,
  X,
  AlertTriangle,
  Lock,
  RefreshCw,
} from 'lucide-react';

interface SecurityAuditModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SecurityAuditModal: React.FC<SecurityAuditModalProps> = ({ isOpen, onClose }) => {
  const [isRunning, setIsRunning] = useState(false);
  const [results, setResults] = useState<SecurityTestResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleRunTests = async () => {
    setIsRunning(true);
    setError(null);
    try {
      const res = await api.runSecurityTests();
      setResults(res?.results || []);
    } catch (err: any) {
      setError(err.message || 'Failed to execute security audit suite');
    } finally {
      setIsRunning(false);
    }
  };

  const blockedCount = results?.filter((r) => r.testType === 'BLOCKED' && r.passed).length || 0;
  const totalBlocked = results?.filter((r) => r.testType === 'BLOCKED').length || 6;
  const allowedCount = results?.filter((r) => r.testType === 'ALLOWED' && r.passed).length || 0;
  const totalAllowed = results?.filter((r) => r.testType === 'ALLOWED').length || 5;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-900 text-white flex items-center justify-between gap-2">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-emerald-600/30 border border-emerald-500/50 flex items-center justify-center text-emerald-300 flex-shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-100 flex flex-wrap items-center gap-2">
                <span className="truncate">Access Control & Security Verification</span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 font-mono">
                  RBAC Audit
                </span>
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                Verifies server-side authorization enforcement against security boundaries
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition flex-shrink-0"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action & Summary Bar */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
            <button
              id="btn-run-security-suite"
              onClick={handleRunTests}
              disabled={isRunning}
              className="flex items-center justify-center space-x-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-sm transition disabled:opacity-50 min-h-[44px]"
            >
              {isRunning ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Executing Security Audit...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>{results ? 'Re-Run Security Audit' : 'Execute All 11 Security Tests'}</span>
                </>
              )}
            </button>
            <span className="text-[11px] sm:text-xs text-slate-500">
              Tests all 6 blocked scenarios (HTTP 403) and 5 allowed access paths (HTTP 200).
            </span>
          </div>

          {results && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="flex items-center space-x-1 px-2.5 py-1 bg-rose-50 text-rose-800 border border-rose-200 rounded-md">
                <Lock className="w-3.5 h-3.5" />
                <span>
                  Blocked Scenarios:{' '}
                  <strong>
                    {blockedCount}/{totalBlocked}
                  </strong>{' '}
                  (403)
                </span>
              </div>
              <div className="flex items-center space-x-1 px-2.5 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-md">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  Authorized Paths:{' '}
                  <strong>
                    {allowedCount}/{totalAllowed}
                  </strong>{' '}
                  (200)
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {!results && !isRunning && (
            <div className="text-center py-10 sm:py-12 px-2 sm:px-4">
              <div className="w-14 h-14 sm:w-16 sm:h-16 mx-auto mb-4 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                <ShieldAlert className="w-7 h-7 sm:w-8 sm:h-8" />
              </div>
              <h3 className="text-sm font-bold text-slate-800">
                Run Automated Access Control Verification
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                This verification suite sends live HTTP requests across all 4 account roles (Principal, HOD, Teacher, Student) to prove that unassigned classes, foreign departments, and unauthorized student profiles are blocked with 403 Forbidden.
              </p>
              <button
                onClick={handleRunTests}
                className="mt-4 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold shadow transition min-h-[44px]"
              >
                Run Tests Now
              </button>
            </div>
          )}

          {results && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-2.5">
                {results.map((r, idx) => {
                  const isBlocked = r.testType === 'BLOCKED';
                  return (
                    <div
                      key={r.id}
                      className={`p-3.5 rounded-xl border transition flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                        r.passed
                          ? 'bg-white border-slate-200 hover:border-slate-300'
                          : 'bg-rose-50 border-rose-300'
                      }`}
                    >
                      <div className="flex items-start space-x-3">
                        <div className="mt-0.5">
                          {r.passed ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                          ) : (
                            <XCircle className="w-5 h-5 text-rose-600 flex-shrink-0" />
                          )}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-900">
                              #{idx + 1}. {r.title}
                            </span>
                            <span
                              className={`text-[10px] px-1.5 py-0.2 rounded font-semibold uppercase tracking-wider ${
                                isBlocked
                                  ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                  : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              }`}
                            >
                              {r.testType}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 mt-1">{r.message}</p>
                        </div>
                      </div>

                      <div className="sm:text-right flex-shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                        <div className="flex items-center space-x-1.5 sm:justify-end">
                          <span className="text-[11px] text-slate-400">Expected:</span>
                          <span
                            className={`text-xs font-mono font-bold px-1.5 py-0.5 rounded ${
                              r.expectedStatus === 403
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-emerald-100 text-emerald-900'
                            }`}
                          >
                            HTTP {r.expectedStatus}
                          </span>
                          <span className="text-[11px] text-slate-400">Actual:</span>
                          <span
                            className={`text-xs font-mono font-bold px-1.5 py-0.5 rounded ${
                              r.actualStatus === r.expectedStatus
                                ? 'bg-slate-900 text-emerald-400'
                                : 'bg-rose-600 text-white'
                            }`}
                          >
                            HTTP {r.actualStatus}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 mt-0.5 block">
                          Status: {r.passed ? 'VERIFIED PASSED' : 'VIOLATION DETECTED'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span className="text-center sm:text-left">Security requirement: Backend RBAC is active and enforced on all endpoints.</span>
          <button
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-md font-medium transition min-h-[44px]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
