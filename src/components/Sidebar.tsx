import React from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import {
  LayoutDashboard,
  Building2,
  Users,
  GraduationCap,
  CalendarCheck,
  Award,
  Clock,
  BookOpen,
  UserCheck,
  UserPlus,
  ShieldCheck,
  Layers,
  FileText,
  LogOut,
  X,
  KeyRound,
  Bell,
  BarChart3,
} from 'lucide-react';
import { User } from '../types.ts';

export interface NavItem {
  id: string;
  label: string;
  icon: any;
}

export function getNavItemsForUser(user: User | null): NavItem[] {
  if (!user) return [];
  if (user.role === 'ADMIN') {
    return [
      { id: 'overview', label: 'College Overview', icon: LayoutDashboard },
      { id: 'departments', label: 'Departments', icon: Building2 },
      { id: 'faculty', label: 'Faculty Directory', icon: Users },
      { id: 'students', label: 'Student Directory', icon: GraduationCap },
      { id: 'credentials', label: 'Credential Desk', icon: KeyRound },
      { id: 'student-attendance', label: 'Student Attendance', icon: CalendarCheck },
      { id: 'faculty-attendance', label: 'Faculty Attendance', icon: UserCheck },
      { id: 'exams', label: 'Exams & Results', icon: Award },
      { id: 'leaves', label: 'Leave Applications', icon: Clock },
      { id: 'roster-requests', label: 'Personnel Approvals', icon: UserPlus },
    ];
  } else if (user.role === 'FACULTY' && user.facultyPosition === 'HOD') {
    return [
      { id: 'overview', label: 'Dept Overview', icon: LayoutDashboard },
      { id: 'teachers', label: 'Dept Teachers', icon: Users },
      { id: 'students', label: 'Dept Students', icon: GraduationCap },
      { id: 'credentials', label: 'Dept Credentials', icon: KeyRound },
      { id: 'classes', label: 'Classes & Sections', icon: Layers },
      { id: 'subjects', label: 'Curriculum Subjects', icon: BookOpen },
      { id: 'student-attendance', label: 'Student Attendance', icon: CalendarCheck },
      { id: 'faculty-attendance', label: 'Faculty Attendance', icon: UserCheck },
      { id: 'exams', label: 'Exams & Results', icon: Award },
      { id: 'leaves', label: 'Leave Applications', icon: Clock },
      { id: 'roster-requests', label: 'Personnel Requests', icon: UserPlus },
    ];
  } else if (user.role === 'FACULTY') {
    const isClassTeacher = Boolean(user.isClassTeacher);

    const baseItems: NavItem[] = [
      { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
      { id: 'my-teaching', label: 'My Teaching Assignments', icon: BookOpen },
      { id: 'leaves', label: 'Leave Applications', icon: FileText },
      { id: 'notifications', label: 'Notifications', icon: Bell },
    ];

    if (isClassTeacher) {
      return [
        ...baseItems,
        { id: 'my-class', label: 'My Class', icon: Layers },
        { id: 'class-attendance', label: 'Class Attendance Overview', icon: BarChart3 },
        { id: 'credentials', label: 'Student Credentials', icon: KeyRound },
        { id: 'exams', label: 'Marks Entry', icon: Award },
      ];
    } else {
      return [
        ...baseItems,
        { id: 'my-attendance', label: 'My Attendance', icon: Clock },
      ];
    }
  } else if (user.role === 'STUDENT') {
    return [
      { id: 'profile', label: 'My Profile', icon: UserCheck },
      { id: 'attendance', label: 'My Attendance', icon: CalendarCheck },
      { id: 'marks', label: 'My Marks / Results', icon: Award },
    ];
  }
  return [];
}

interface SidebarProps {
  activeTab: string;
  onSelectTab: (tab: string) => void;
  onOpenSecurityAudit: () => void;
  onLogout?: () => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  onOpenSecurityAudit,
  onLogout,
  isMobileOpen = false,
  onCloseMobile,
}) => {
  const { currentUser, roleDisplay, logout } = useAuth();

  const handleLogout = async () => {
    onCloseMobile?.();
    await logout();
    if (onLogout) {
      onLogout();
    }
  };

  if (!currentUser) return null;

  const navItems = getNavItemsForUser(currentUser);

  const renderSidebarContent = (isMobileView = false) => (
    <div className="flex flex-col h-full">
      {/* Current User Card */}
      <div className="p-4 border-b border-slate-800 bg-slate-950/50 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-indigo-600/30 border border-indigo-500/40 text-indigo-300 flex items-center justify-center font-bold text-sm flex-shrink-0">
              {currentUser.name.charAt(0)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold text-slate-100 truncate">{currentUser.name}</div>
              <div className="text-[11px] text-slate-400 truncate">{roleDisplay.label}</div>
            </div>
          </div>

          {isMobileView && onCloseMobile && (
            <button
              type="button"
              id="btn-close-mobile-sidebar"
              onClick={onCloseMobile}
              className="p-2 -mr-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 active:bg-slate-700 transition min-h-[44px] min-w-[44px] flex items-center justify-center"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="mt-3 pt-2.5 border-t border-slate-800/80">
          <span
            className={`inline-block text-[10px] font-semibold uppercase px-2 py-0.5 rounded border ${roleDisplay.badgeColor}`}
          >
            {roleDisplay.sublabel}
          </span>
        </div>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Navigation Menu
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              id={`${isMobileView ? 'mobile-' : ''}nav-${item.id}`}
              onClick={() => {
                onSelectTab(item.id);
                if (isMobileView && onCloseMobile) {
                  onCloseMobile();
                }
              }}
              className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition min-h-[44px] text-left ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white active:bg-slate-850'
              }`}
            >
              <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Security Audit & Logout in Sidebar */}
      <div className="p-3 border-t border-slate-800 bg-slate-950/40 flex-shrink-0">
        <button
          onClick={() => {
            onOpenSecurityAudit();
            if (isMobileView && onCloseMobile) {
              onCloseMobile();
            }
          }}
          className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg bg-slate-800/80 hover:bg-slate-800 active:bg-slate-750 text-slate-200 border border-slate-700/80 transition text-xs font-medium group min-h-[44px]"
        >
          <div className="flex items-center space-x-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            <span>Security Test Suite</span>
          </div>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
            11 Tests
          </span>
        </button>

        <button
          id={`${isMobileView ? 'mobile-' : ''}btn-sidebar-logout`}
          type="button"
          onClick={handleLogout}
          className="mt-2.5 w-full flex items-center justify-center space-x-2 px-3 py-2.5 rounded-lg bg-rose-950/40 hover:bg-rose-900/60 active:bg-rose-900 text-rose-200 border border-rose-800/60 transition text-xs font-semibold min-h-[44px]"
        >
          <LogOut className="w-3.5 h-3.5 text-rose-400 flex-shrink-0" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* 1. Desktop Persistent Sidebar */}
      <aside className="hidden md:flex flex-col w-64 bg-slate-900 text-slate-300 border-r border-slate-800 flex-shrink-0 min-h-[calc(100vh-4rem)]">
        {renderSidebarContent(false)}
      </aside>

      {/* 2. Mobile Slide-Over Drawer for Phone Screens */}
      {isMobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          {/* Backdrop overlay */}
          <div
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs transition-opacity duration-200"
            onClick={onCloseMobile}
            aria-hidden="true"
          />

          {/* Off-canvas slide-out drawer */}
          <aside className="relative z-50 w-72 max-w-[85vw] bg-slate-900 text-slate-300 flex flex-col shadow-2xl animate-in slide-in-from-left duration-200 h-full border-r border-slate-800">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};

