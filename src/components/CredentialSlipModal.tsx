import React, { useState } from 'react';
import { IssuedCredentialSlip } from '../types.ts';
import { Printer, Copy, Check, X, ShieldAlert, KeyRound, Building, User, Calendar, ExternalLink } from 'lucide-react';

interface CredentialSlipModalProps {
  slip: IssuedCredentialSlip | null;
  onClose: () => void;
}

export const CredentialSlipModal: React.FC<CredentialSlipModalProps> = ({ slip, onClose }) => {
  const [copied, setCopied] = useState(false);

  if (!slip) return null;

  const handleCopy = () => {
    const text = `CATHOLICATE COLLEGE - OFFICIAL CREDENTIAL SLIP
Recipient: ${slip.name} (${slip.identifier})
Role: ${slip.role}${slip.facultyPosition ? ` (${slip.facultyPosition})` : ''}
Department: ${slip.departmentName}
Portal URL: ${slip.portalUrl}
Username: ${slip.username}
Temporary Password: ${slip.temporaryPassword}
Issued By: ${slip.issuedByName} on ${new Date(slip.issuedAt).toLocaleString()}
Note: Single-use temporary password. Mandatory password change required on next login.`;

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200 print:shadow-none print:border-none print:m-0 print:p-0">
        {/* Modal Top Bar (hidden when printing) */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/80 print:hidden">
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-emerald-500" />
            <h3 className="text-sm font-bold text-slate-800">Generated Credential Slip</h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Printable Official Slip Document */}
        <div id="printable-credential-slip" className="p-6 sm:p-8 space-y-6">
          {/* Header */}
          <div className="text-center border-b-2 border-slate-900 pb-4">
            <div className="text-xs font-extrabold tracking-widest text-indigo-900 uppercase">
              Established 1952 • Affiliated to MG University
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight mt-0.5">
              CATHOLICATE COLLEGE
            </h2>
            <div className="text-xs font-semibold text-slate-600">
              Pathanamthitta, Kerala, India
            </div>
            <div className="inline-block mt-2 px-3 py-1 bg-slate-100 text-slate-800 text-xs font-bold uppercase tracking-wider rounded-md border border-slate-300">
              Official Credential Slip • Confidential
            </div>
          </div>

          {/* Account & Profile Summary */}
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div className="space-y-1">
              <span className="text-slate-500 font-medium">Recipient Name:</span>
              <div className="font-bold text-slate-900 text-sm">{slip.name}</div>
            </div>
            <div className="space-y-1">
              <span className="text-slate-500 font-medium">Identifier (Reg / Emp ID):</span>
              <div className="font-mono font-bold text-slate-900 text-sm">{slip.identifier}</div>
            </div>
            <div className="space-y-1">
              <span className="text-slate-500 font-medium">Designation / Role:</span>
              <div className="font-semibold text-slate-800">
                {slip.role === 'FACULTY' ? (slip.facultyPosition || 'Teacher') : 'Student'}
                {slip.academicYearLabel ? ` • ${slip.academicYearLabel}` : ''}
              </div>
            </div>
            <div className="space-y-1">
              <span className="text-slate-500 font-medium">Department:</span>
              <div className="font-semibold text-slate-800">{slip.departmentName}</div>
            </div>
          </div>

          {/* Credential Box */}
          <div className="p-4 bg-amber-50 border-2 border-amber-300 rounded-xl space-y-3 print:bg-white print:border-black">
            <div className="flex items-center justify-between text-xs border-b border-amber-200 pb-2 print:border-slate-300">
              <span className="text-amber-900 font-bold uppercase tracking-wider flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-amber-700" />
                Login Credentials
              </span>
              <span className="font-mono text-slate-600 text-[11px]">{slip.portalUrl}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="bg-white p-3 rounded-lg border border-amber-200 print:border-slate-300">
                <span className="text-slate-500 block text-[11px] font-medium">Assigned Username</span>
                <span className="font-mono font-bold text-slate-900 text-base select-all">{slip.username}</span>
              </div>
              <div className="bg-white p-3 rounded-lg border border-amber-200 print:border-slate-300">
                <span className="text-slate-500 block text-[11px] font-medium">Temporary Password</span>
                <span className="font-mono font-bold text-amber-700 text-base select-all tracking-wider">
                  {slip.temporaryPassword}
                </span>
              </div>
            </div>

            {/* Security Notice */}
            <div className="flex items-start gap-2 text-[11px] text-amber-900/90 leading-tight">
              <ShieldAlert className="w-4 h-4 text-amber-700 flex-shrink-0 mt-0.5" />
              <span>
                <strong>Mandatory Password Reset:</strong> This is a one-time temporary password. Upon next login, the recipient will be forced to choose their own private permanent password. Nobody else has access to the chosen password.
              </span>
            </div>
          </div>

          {/* Audit Footer */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
            <div>
              Issued By: <span className="font-semibold text-slate-700">{slip.issuedByName}</span>
            </div>
            <div>
              Date: <span className="font-semibold text-slate-700">{new Date(slip.issuedAt).toLocaleDateString()}</span>
            </div>
          </div>
        </div>

        {/* Action Controls (hidden when printing) */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-3 print:hidden">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 transition shadow-2xs"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Copied to Clipboard</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-600" />
                <span>Copy Details</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition shadow-2xs"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Slip</span>
          </button>
        </div>
      </div>
    </div>
  );
};
