import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import {
  GraduationCap,
  ShieldCheck,
  RotateCcw,
  ChevronDown,
  Lock,
  LogOut,
  Menu,
  X,
  Trash2,
  Sparkles,
} from 'lucide-react';
import { NotificationBell } from './NotificationBell.tsx';

interface NavbarProps {
  onOpenSecurityAudit: () => void;
  onLogout?: () => void;
  onSwitchPersonaRedirect?: (path: string) => void;
  isMobileMenuOpen?: boolean;
  onToggleMobileMenu?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  onOpenSecurityAudit,
  onLogout,
  onSwitchPersonaRedirect,
  isMobileMenuOpen = false,
  onToggleMobileMenu,
}) => {
  const {
    currentUser,
    personas,
    switchPersona,
    logout,
    resetDatabase,
    emptyDatabase,
    populateSampleDatabase,
    roleDisplay,
  } = useAuth();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const handleSwitch = async (username: string) => {
    setDropdownOpen(false);
    try {
      const redirectPath = await switchPersona(username);
      if (onSwitchPersonaRedirect && redirectPath) {
        onSwitchPersonaRedirect(redirectPath);
      }
    } catch (e) {
      console.error('Failed to switch persona', e);
    }
  };

  const handleLogout = async () => {
    setDropdownOpen(false);
    await logout();
    if (onLogout) {
      onLogout();
    }
  };

  const handleEmptyCollege = async () => {
    if (window.confirm('Empty out the entire college? Total students and teachers will be set to 0.')) {
      setResetting(true);
      setDropdownOpen(false);
      await emptyDatabase();
      setResetting(false);
      window.location.reload();
    }
  };

  const handlePopulateSample = async () => {
    setResetting(true);
    setDropdownOpen(false);
    await populateSampleDatabase();
    setResetting(false);
    window.location.reload();
  };

  const handleReset = async () => {
    if (window.confirm('Reset college database back to default initial seed data?')) {
      setResetting(true);
      await resetDatabase();
      setResetting(false);
    }
  };

  return (
    <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-30 shadow-md">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand Logo & Mobile Menu Toggle */}
          <div className="flex items-center space-x-2 sm:space-x-3">
            {/* Hamburger Button for Mobile Phones */}
            {onToggleMobileMenu && (
              <button
                type="button"
                id="btn-mobile-menu-toggle"
                onClick={onToggleMobileMenu}
                className="md:hidden flex items-center justify-center w-11 h-11 rounded-lg bg-slate-850 hover:bg-slate-800 text-slate-200 border border-slate-700/80 active:bg-slate-700 transition"
                aria-label={isMobileMenuOpen ? 'Close mobile menu' : 'Open mobile menu'}
                aria-expanded={isMobileMenuOpen}
              >
                {isMobileMenuOpen ? (
                  <X className="w-5 h-5 text-indigo-400" />
                ) : (
                  <Menu className="w-5 h-5 text-slate-300" />
                )}
              </button>
            )}

            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-indigo-600 flex items-center justify-center text-white shadow flex-shrink-0">
              <GraduationCap className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-1.5 sm:space-x-2">
                <span className="font-bold text-sm sm:text-lg text-slate-100 tracking-tight truncate">
                  <span className="hidden sm:inline">CATHOLICATE COLLEGE</span>
                  <span className="sm:hidden">CATHOLICATE</span>
                </span>
                <span className="hidden lg:inline-block px-2 py-0.5 text-xs font-semibold bg-indigo-950 text-indigo-300 border border-indigo-800 rounded">
                  Autonomous
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-400 hidden sm:block truncate">
                Attendance & Mark Distribution Academic System
              </p>
            </div>
          </div>

          {/* Right Action Controls */}
          <div className="flex items-center space-x-1.5 sm:space-x-3">
            {/* Security Audit Button */}
            <button
              id="btn-security-audit"
              type="button"
              onClick={onOpenSecurityAudit}
              className="flex items-center justify-center space-x-1.5 px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition min-h-[40px] sm:min-h-0"
              title="Run live security & permission boundary tests"
              aria-label="Security Audit"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span className="hidden md:inline">Security Audit</span>
            </button>

            {/* Reset Database (for Principal / Admin) */}
            {currentUser?.role === 'ADMIN' && (
              <button
                id="btn-reset-db"
                type="button"
                onClick={handleReset}
                disabled={resetting}
                className="hidden lg:flex items-center space-x-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition disabled:opacity-50"
                title="Reset college database to initial seed data"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${resetting ? 'animate-spin text-amber-400' : 'text-slate-400'}`} />
                <span>Reset Seed</span>
              </button>
            )}

            {/* In-App Notification Bell */}
            <NotificationBell />

            {/* Persona Switcher Dropdown */}
            <div className="relative">
              <button
                id="btn-persona-switcher"
                type="button"
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="flex items-center space-x-1.5 sm:space-x-2 px-2 sm:px-3 py-1.5 bg-slate-800 hover:bg-slate-750 text-slate-100 rounded-lg border border-slate-700 transition text-left focus:outline-none focus:ring-2 focus:ring-indigo-500 min-h-[40px]"
                aria-label="Switch Persona"
              >
                <div className="w-7 h-7 rounded-full bg-indigo-700/70 border border-indigo-500/50 flex items-center justify-center text-xs font-semibold text-indigo-200 flex-shrink-0">
                  {currentUser?.name.charAt(0) || 'U'}
                </div>
                <div className="hidden sm:block">
                  <div className="text-xs font-semibold leading-tight truncate max-w-[110px] md:max-w-[140px]">
                    {currentUser?.name}
                  </div>
                  <div className="text-[10px] text-slate-400 leading-none">
                    {roleDisplay.label}
                  </div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 ml-0.5 sm:ml-1" />
              </button>

              {dropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40 bg-slate-950/30 backdrop-blur-2xs"
                    onClick={() => setDropdownOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-[calc(100vw-1.5rem)] max-w-sm bg-white rounded-xl shadow-2xl border border-slate-200 py-2 z-50 text-slate-900 animate-in fade-in zoom-in-95 duration-100">
                    <div className="px-4 py-2 border-b border-slate-100">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Active Account
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-semibold">
                          Demo Account
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        Switch demo account persona:
                      </p>
                    </div>

                    <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100">
                      {personas.map((p) => {
                        const isCurrent = currentUser?.username === p.username;
                        let roleBadge = 'bg-slate-100 text-slate-700';
                        let roleLabel: string = p.role === 'FACULTY' ? (p.facultyPosition || 'FACULTY') : p.role;
                        if (p.role === 'ADMIN') roleBadge = 'bg-indigo-100 text-indigo-800';
                        if (p.role === 'FACULTY' && p.facultyPosition === 'HOD')
                          roleBadge = 'bg-amber-100 text-amber-800';
                        if (p.role === 'FACULTY' && p.facultyPosition === 'TEACHER') {
                          if (p.isClassTeacher || p.username === 'classteacher') {
                            roleBadge = 'bg-emerald-100 text-emerald-800';
                            roleLabel = 'CLASS TEACHER';
                          } else {
                            roleBadge = 'bg-purple-100 text-purple-800';
                            roleLabel = 'SUBJECT TEACHER';
                          }
                        }
                        if (p.role === 'STUDENT') roleBadge = 'bg-sky-100 text-sky-800';

                        return (
                          <button
                            key={p.id}
                            id={`switch-to-${p.username}`}
                            type="button"
                            onClick={() => handleSwitch(p.username)}
                            className={`w-full text-left px-4 py-2.5 transition flex items-start space-x-3 ${
                              isCurrent
                                ? 'bg-indigo-50/70 border-l-4 border-indigo-600'
                                : 'hover:bg-slate-50 border-l-4 border-transparent'
                            }`}
                          >
                            <div className="w-8 h-8 rounded-full bg-slate-100 flex-shrink-0 flex items-center justify-center font-bold text-slate-700 text-xs mt-0.5">
                              {p.name.charAt(0)}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-xs text-slate-900 truncate">
                                  {p.name}
                                </span>
                                <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${roleBadge}`}>
                                  {roleLabel}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 truncate mt-0.5">
                                {p.detail}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Database Management Actions - Development / Sandbox only */}
                    {!import.meta.env.PROD && (
                      <div className="p-2 border-t border-slate-100 bg-slate-50 space-y-1">
                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1">
                          College Database
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={handleEmptyCollege}
                            disabled={resetting}
                            className="w-full text-left px-2 py-1.5 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold flex items-center space-x-1 transition disabled:opacity-50"
                            title="Empty entire college roster (0 students, 0 teachers)"
                          >
                            <Trash2 className="w-3 h-3 text-rose-600 shrink-0" />
                            <span className="truncate">Empty All (0)</span>
                          </button>
                          <button
                            type="button"
                            onClick={handlePopulateSample}
                            disabled={resetting}
                            className="w-full text-left px-2 py-1.5 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-semibold flex items-center space-x-1 transition disabled:opacity-50"
                            title="Populate college with sample 3,000 students"
                          >
                            <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
                            <span className="truncate">Load Sample (3k)</span>
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="p-2 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
                      <span className="text-[11px] text-slate-500">
                        Session Active
                      </span>
                      <button
                        id="dropdown-logout-btn"
                        type="button"
                        onClick={handleLogout}
                        className="text-xs text-red-600 hover:text-red-700 font-semibold flex items-center space-x-1 px-2.5 py-1 rounded-md hover:bg-red-50 border border-transparent hover:border-red-200 transition"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Prominent Navbar Logout Button */}
            <button
              id="btn-navbar-logout"
              type="button"
              onClick={handleLogout}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-950/40 hover:bg-red-900/60 text-red-200 border border-red-800/60 transition shadow-sm"
              title="Sign out of current session and return to Login"
            >
              <LogOut className="w-3.5 h-3.5 text-red-400" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </div>

      {/* Access Scope Indicator Banner */}
      <div className="bg-slate-950/80 border-t border-slate-800/80 py-1.5 px-4 sm:px-8 text-xs">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <span className="text-slate-400">Current Scope:</span>
            <span className="font-medium text-indigo-300 flex items-center space-x-1">
              <Lock className="w-3 h-3 text-indigo-400" />
              <span>{roleDisplay.scope}</span>
            </span>
          </div>
          <div className="text-[11px] text-slate-400 flex items-center space-x-3">
            <span>
              Account: <strong className="text-slate-200">{currentUser?.username}</strong>
            </span>
            <span className="hidden sm:inline text-slate-600">•</span>
            <span className="hidden sm:inline">
              Role: <strong className="text-slate-200">{roleDisplay.label}</strong>
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
