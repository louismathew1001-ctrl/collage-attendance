import React from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { ShieldAlert, ArrowLeft, LogOut, Lock } from 'lucide-react';

interface AccessDeniedViewProps {
  attemptedPath: string;
  onNavigateMyDashboard: () => void;
  onLogout: () => void;
}

export const AccessDeniedView: React.FC<AccessDeniedViewProps> = ({
  attemptedPath,
  onNavigateMyDashboard,
  onLogout,
}) => {
  const { currentUser, roleDisplay } = useAuth();

  const getDashboardName = (path: string) => {
    if (path.startsWith('/admin')) return 'College Principal / Admin Dashboard';
    if (path.startsWith('/hod')) return 'Department HOD Executive Dashboard';
    if (path.startsWith('/teacher')) return 'Teacher Classroom & Marks Dashboard';
    if (path.startsWith('/student')) return 'Student Academic Self-Service Portal';
    return path;
  };

  const getAuthorizedPath = () => {
    if (!currentUser) return '/login';
    if (currentUser.role === 'ADMIN') return '/admin';
    if (currentUser.role === 'FACULTY' && currentUser.facultyPosition === 'HOD') return '/hod';
    if (currentUser.role === 'FACULTY') return '/teacher';
    if (currentUser.role === 'STUDENT') return '/student';
    return '/login';
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 sm:p-6 lg:p-8 bg-slate-900/50">
      <div className="max-w-lg w-full bg-white rounded-2xl shadow-xl border border-red-200 p-6 sm:p-8 text-center animate-in fade-in zoom-in-95 duration-150">
        <div className="w-16 h-16 rounded-2xl bg-red-100 text-red-600 border border-red-200 flex items-center justify-center mx-auto mb-4 shadow-sm">
          <ShieldAlert className="w-9 h-9" />
        </div>

        <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-red-50 text-red-700 text-xs font-bold border border-red-200 mb-2">
          <Lock className="w-3.5 h-3.5" />
          <span>SECURITY BOUNDARY ENFORCED: 403 FORBIDDEN</span>
        </div>

        <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight mt-1">
          Access Denied
        </h2>

        <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
          You do not have permission to access{' '}
          <strong className="text-red-700 font-semibold">{getDashboardName(attemptedPath)}</strong>.
        </p>

        {/* User context breakdown */}
        <div className="my-6 p-4 rounded-xl bg-slate-50 border border-slate-200 text-left text-xs space-y-2">
          <div className="flex justify-between items-center pb-2 border-b border-slate-200">
            <span className="text-slate-500 font-medium">Your Account:</span>
            <span className="font-bold text-slate-900">{currentUser?.name}</span>
          </div>
          <div className="flex justify-between items-center pb-2 border-b border-slate-200">
            <span className="text-slate-500 font-medium">Assigned Role:</span>
            <span className="font-semibold text-indigo-700">{roleDisplay.label}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-slate-500 font-medium">Authorized Scope:</span>
            <span className="font-mono text-[11px] text-slate-700">{roleDisplay.scope}</span>
          </div>
        </div>

        <p className="text-[11px] text-slate-500 mb-6">
          Security policy strictly blocks unauthorized cross-role access. All attempts are logged.
        </p>

        {/* Action Controls */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            id="btn-return-my-dashboard"
            type="button"
            onClick={onNavigateMyDashboard}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-600/20 transition flex items-center justify-center space-x-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Go to My Dashboard ({getAuthorizedPath()})</span>
          </button>

          <button
            id="btn-denied-logout"
            type="button"
            onClick={onLogout}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-300 transition flex items-center justify-center space-x-2"
          >
            <LogOut className="w-4 h-4 text-slate-500" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
};
