import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { api } from '../lib/api.ts';
import {
  GraduationCap,
  Lock,
  User as UserIcon,
  Eye,
  EyeOff,
  AlertCircle,
  ShieldCheck,
  Building,
  KeyRound,
  Sparkles,
  ArrowRight,
  Trash2,
} from 'lucide-react';

interface LoginPageProps {
  onLoginSuccess: (redirectPath: string) => void;
  sessionExpiredMessage?: string | null;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  onLoginSuccess,
  sessionExpiredMessage,
}) => {
  const { login } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    sessionExpiredMessage || null,
  );
  const [showSeedHelper, setShowSeedHelper] = useState(true);
  const [dbStatus, setDbStatus] = useState<{
    totalStudents: number;
    totalFaculty: number;
    totalDepartments: number;
    isEmpty: boolean;
    demoMode?: boolean;
  } | null>(null);

  const fetchStatus = async () => {
    try {
      const res = await api.getDatabaseStatus();
      setDbStatus(res);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanIdentifier = identifier.trim();
    if (!cleanIdentifier || !password) {
      setErrorMessage('Please enter your email/username and password.');
      return;
    }

    setIsLoading(true);
    try {
      const { redirectPath } = await login(cleanIdentifier, password, rememberMe);
      onLoginSuccess(redirectPath);
    } catch (err: any) {
      const serverMsg =
        err?.data?.error || err?.message || 'Invalid email/username or password.';
      setErrorMessage(serverMsg);
    } finally {
      setIsLoading(false);
    }
  };

  const instantLogin = async (userLogin: string, defaultPass = 'College@123') => {
    setIdentifier(userLogin);
    setPassword(defaultPass);
    setErrorMessage(null);
    setIsLoading(true);
    try {
      const { redirectPath } = await login(userLogin, defaultPass, true);
      onLoginSuccess(redirectPath);
    } catch (err: any) {
      const serverMsg =
        err?.data?.error || err?.message || 'Invalid email/username or password.';
      setErrorMessage(serverMsg);
    } finally {
      setIsLoading(false);
    }
  };

  const fillTestAccount = (userLogin: string, defaultPass = 'College@123') => {
    setIdentifier(userLogin);
    setPassword(defaultPass);
    setErrorMessage(null);
  };

  const handleEmptyDatabase = async () => {
    setActionLoading(true);
    try {
      await api.emptyDatabase();
      await fetchStatus();
      setErrorMessage(null);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to empty database');
    } finally {
      setActionLoading(false);
    }
  };

  const handlePopulateSample = async () => {
    setActionLoading(true);
    try {
      await api.populateSampleDatabase();
      await fetchStatus();
      setErrorMessage(null);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to populate sample database');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-4 sm:p-6 lg:p-8 relative overflow-hidden">
      {/* Subtle architectural background glow */}
      <div className="absolute top-1/4 -left-32 w-96 h-96 bg-indigo-900/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -right-32 w-96 h-96 bg-sky-900/15 rounded-full blur-3xl pointer-events-none" />

      {/* Main Centered Login Card */}
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 sm:p-8 relative z-10">
        {/* Institutional Branding Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-indigo-600/90 text-white shadow-lg shadow-indigo-600/30 mb-4 border border-indigo-400/30">
            <GraduationCap className="w-9 h-9" />
          </div>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300 text-[11px] font-medium mb-2">
            <Building className="w-3 h-3 text-indigo-400" />
            <span>CATHOLICATE COLLEGE</span>
            <span className="text-indigo-400 font-semibold">• Autonomous</span>
          </div>

          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white mt-1">
            Attendance & Academic Management System
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 font-medium">
            Sign In
          </p>
        </div>

        {/* Error Alert Box */}
        {errorMessage && (
          <div
            id="login-error-alert"
            className="mb-6 p-3.5 rounded-xl bg-red-950/70 border border-red-800/80 text-red-200 text-xs flex items-start space-x-2.5 animate-in fade-in zoom-in-95 duration-150"
            role="alert"
          >
            <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
            <div className="flex-1 font-medium leading-relaxed">{errorMessage}</div>
          </div>
        )}

        {/* Credentials Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Email / Username Field */}
          <div>
            <label
              htmlFor="input-identifier"
              className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase tracking-wider"
            >
              Email or Username
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                <UserIcon className="w-4 h-4" />
              </div>
              <input
                id="input-identifier"
                name="identifier"
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="principal or user@college.edu"
                disabled={isLoading}
                required
                className="w-full pl-10 pr-4 py-2.5 bg-slate-950/80 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition disabled:opacity-50"
              />
            </div>
          </div>

          {/* Password Field */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="input-password"
                className="block text-xs font-semibold text-slate-300 uppercase tracking-wider"
              >
                Password
              </label>
            </div>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                <Lock className="w-4 h-4" />
              </div>
              <input
                id="input-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                disabled={isLoading}
                required
                className="w-full pl-10 pr-11 py-2.5 bg-slate-950/80 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition disabled:opacity-50 font-sans"
              />
              <button
                type="button"
                id="btn-toggle-password"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex={-1}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-200 transition focus:outline-none"
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* Remember Me & Help */}
          <div className="flex items-center justify-between pt-1 text-xs">
            <label className="flex items-center space-x-2 cursor-pointer select-none">
              <input
                id="checkbox-remember"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded border-slate-700 bg-slate-950 text-indigo-600 focus:ring-indigo-500 focus:ring-offset-slate-900"
              />
              <span className="text-slate-300 font-medium">Remember me</span>
            </label>

            <span className="text-slate-500 text-[11px]">AY 2025–2026</span>
          </div>

          {/* Submit Button */}
          <button
            id="btn-login-submit"
            type="submit"
            disabled={isLoading}
            className="w-full mt-2 py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-semibold text-sm shadow-lg shadow-indigo-600/25 transition flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Validating Credentials...</span>
              </>
            ) : (
              <>
                <KeyRound className="w-4 h-4" />
                <span>Login</span>
              </>
            )}
          </button>
        </form>

        {/* Security Policy Notice */}
        <div className="mt-6 pt-5 border-t border-slate-800 text-center">
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Public signup is disabled. All user accounts are provisioned and
            managed exclusively by the College Administration.
          </p>
        </div>

        {/* Development / Demo Seed Accounts Helper (strictly shown only when DEMO_MODE=true) */}
        {dbStatus?.demoMode && (
          <div className="mt-4 pt-3 border-t border-slate-800/60 text-center">
            {/* College Database Status Banner */}
            <div className="mb-3 p-3 rounded-xl bg-slate-950 border border-slate-800 text-left text-xs">
              <div className="flex items-center justify-between font-semibold mb-1">
                <span className="flex items-center gap-1.5 text-slate-200">
                  <Building className="w-3.5 h-3.5 text-indigo-400" />
                  <span>College Registry:</span>
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    dbStatus?.isEmpty
                      ? 'bg-amber-950 text-amber-300 border border-amber-800'
                      : 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                  }`}
                >
                  {dbStatus?.isEmpty ? 'EMPTY (0 Students • 0 Faculty)' : `${dbStatus?.totalStudents || 4000} Students • ${dbStatus?.totalFaculty || 61} Faculty`}
                </span>
              </div>

              <p className="text-[11px] text-slate-400 mb-2.5 leading-relaxed">
                {dbStatus?.isEmpty
                  ? 'All college students and teachers are cleared (all 0). Only the Principal account is active.'
                  : 'College database active with 4,000 students and 61 faculty across 14 academic departments.'}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                <button
                  type="button"
                  onClick={() => instantLogin('principal')}
                  disabled={isLoading || actionLoading}
                  className="py-1.5 px-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-[11px] flex items-center justify-center space-x-1 transition disabled:opacity-50"
                  title="Sign in as Principal"
                >
                  <span>Principal</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => instantLogin('hod')}
                  disabled={isLoading || actionLoading}
                  className="py-1.5 px-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold text-[11px] flex items-center justify-center space-x-1 transition disabled:opacity-50"
                  title="Sign in as Head of Department"
                >
                  <span>HOD</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => instantLogin('classteacher')}
                  disabled={isLoading || actionLoading}
                  className="py-1.5 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11px] flex items-center justify-center space-x-1 transition disabled:opacity-50"
                  title="Sign in as Class Teacher"
                >
                  <span>Class Teacher</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => instantLogin('teacher')}
                  disabled={isLoading || actionLoading}
                  className="py-1.5 px-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-semibold text-[11px] flex items-center justify-center space-x-1 transition disabled:opacity-50"
                  title="Sign in as Normal Subject Teacher (Attendance only • Not Class Teacher)"
                >
                  <span>Subject Teacher</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => instantLogin('student')}
                  disabled={isLoading || actionLoading}
                  className="py-1.5 px-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold text-[11px] flex items-center justify-center space-x-1 transition disabled:opacity-50 col-span-2 sm:col-span-1"
                  title="Sign in as Student"
                >
                  <span>Student</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>

            <button
              type="button"
              id="btn-toggle-demo-accounts"
              onClick={() => setShowSeedHelper(!showSeedHelper)}
              className="text-xs text-indigo-400 hover:text-indigo-300 transition flex items-center justify-center space-x-1 mx-auto font-medium mb-2"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" />
              <span>
                {showSeedHelper ? 'Hide Demo Accounts' : 'Show Demo Accounts (1-Click Login)'}
              </span>
            </button>

            {showSeedHelper && (
              <div className="p-3 bg-slate-950/90 border border-slate-800 rounded-xl text-left text-xs space-y-2 animate-in fade-in zoom-in-95 duration-100">
                <div className="flex items-center justify-between pb-1.5 border-b border-slate-800 text-slate-400 font-semibold text-[11px]">
                  <span>INSTITUTIONAL DEMO ACCOUNTS</span>
                  <span className="text-[10px] text-slate-500 font-normal">Password: College@123</span>
                </div>

                {/* 1. Principal Demo Account */}
                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-indigo-300 flex items-center gap-1.5">
                      <span>Dr. Robert Sterling</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
                        PRINCIPAL
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Username: <span className="text-slate-200 font-mono font-semibold">principal</span>
                      <span className="ml-2 text-slate-500">• Full Campus Oversight</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => fillTestAccount('principal')}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-medium transition"
                    >
                      Fill
                    </button>
                    <button
                      type="button"
                      onClick={() => instantLogin('principal')}
                      className="px-3 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold transition"
                    >
                      Sign In
                    </button>
                  </div>
                </div>

                {/* 2. HOD Demo Account */}
                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-amber-300 flex items-center gap-1.5">
                      <span>Dr. Aarav Agarwal</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-950 text-amber-300 border border-amber-800">
                        HOD
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Username: <span className="text-slate-200 font-mono font-semibold">hod</span>
                      <span className="ml-2 text-slate-500">• Computer Applications</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => fillTestAccount('hod')}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-medium transition"
                    >
                      Fill
                    </button>
                    <button
                      type="button"
                      onClick={() => instantLogin('hod')}
                      className="px-3 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-semibold transition"
                    >
                      Sign In
                    </button>
                  </div>
                </div>

                {/* 3. Class Teacher Demo Account */}
                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-emerald-300 flex items-center gap-1.5">
                      <span>Dr. Kevin Srinivasan</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                        CLASS TEACHER
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Username: <span className="text-slate-200 font-mono font-semibold">classteacher</span>
                      <span className="ml-2 text-slate-500">• English (2nd Year UG)</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => fillTestAccount('classteacher')}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-medium transition"
                    >
                      Fill
                    </button>
                    <button
                      type="button"
                      onClick={() => instantLogin('classteacher')}
                      className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold transition"
                    >
                      Sign In
                    </button>
                  </div>
                </div>

                {/* 4. Subject Teacher Demo Account (Normal Teacher, Not Class Teacher) */}
                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-purple-300 flex items-center gap-1.5">
                      <span>Prof. Nikhil Chopra</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-purple-950 text-purple-300 border border-purple-800">
                        SUBJECT TEACHER
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Username: <span className="text-slate-200 font-mono font-semibold">teacher</span>
                      <span className="ml-2 text-slate-500">• English (Attendance Only • Not Class Teacher)</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => fillTestAccount('teacher')}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-medium transition"
                    >
                      Fill
                    </button>
                    <button
                      type="button"
                      onClick={() => instantLogin('teacher')}
                      className="px-3 py-1 rounded bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-semibold transition"
                    >
                      Sign In
                    </button>
                  </div>
                </div>

                {/* 5. Student Demo Account */}
                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sky-300 flex items-center gap-1.5">
                      <span>Benjamin Williams</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-sky-950 text-sky-300 border border-sky-800">
                        STUDENT
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Username: <span className="text-slate-200 font-mono font-semibold">student</span>
                      <span className="ml-2 text-slate-500">• Catholicate College</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => fillTestAccount('student')}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-medium transition"
                    >
                      Fill
                    </button>
                    <button
                      type="button"
                      onClick={() => instantLogin('student')}
                      className="px-3 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold transition"
                    >
                      Sign In
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer system details */}
      <div className="mt-8 text-center text-xs text-slate-500 flex items-center space-x-3">
        <span>CATHOLICATE COLLEGE Attendance & Academic Management System</span>
        <span>•</span>
        <span>Role-Based Access Control</span>
        <span>•</span>
        <span>v2.4.0</span>
      </div>
    </div>
  );
};
