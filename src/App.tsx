import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { Navbar } from './components/Navbar.tsx';
import { Sidebar, getNavItemsForUser } from './components/Sidebar.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { HodDashboard } from './components/HodDashboard.tsx';
import { TeacherDashboard } from './components/TeacherDashboard.tsx';
import { StudentDashboard } from './components/StudentDashboard.tsx';
import { SecurityAuditModal } from './components/SecurityAuditModal.tsx';
import { LoginPage } from './components/LoginPage.tsx';
import { AccessDeniedView } from './components/AccessDeniedView.tsx';
import { ChangePasswordScreen } from './components/ChangePasswordScreen.tsx';
import { ShieldCheck } from 'lucide-react';
import { User } from './types.ts';

function getAuthorizedPathForUser(user: User | null): string {
  if (!user) return '/login';
  if (user.role === 'ADMIN') return '/admin';
  if (user.role === 'FACULTY' && user.facultyPosition === 'HOD') return '/hod';
  if (user.role === 'FACULTY') return '/teacher';
  if (user.role === 'STUDENT') return '/student';
  return '/login';
}

const MainLayout: React.FC = () => {
  const { currentUser, isLoading, isAuthenticated, logout, roleDisplay } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('overview');
  const [isSecurityModalOpen, setIsSecurityModalOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showSecurityTooltip, setShowSecurityTooltip] = useState(false);
  const longPressTimerRef = React.useRef<any>(null);
  const isLongPressTriggeredRef = React.useRef<boolean>(false);
  const touchStartPosRef = React.useRef<{ x: number; y: number } | null>(null);
  const [currentPath, setCurrentPath] = useState<string>(() => {
    return window.location.pathname || '/';
  });

  // Clean up long press timer on unmount
  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);

  const handleSecurityTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    touchStartPosRef.current = { x: touch.clientX, y: touch.clientY };
    isLongPressTriggeredRef.current = false;
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
    }
    longPressTimerRef.current = setTimeout(() => {
      isLongPressTriggeredRef.current = true;
      setShowSecurityTooltip(true);
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try {
          navigator.vibrate(40);
        } catch {}
      }
      setTimeout(() => {
        setShowSecurityTooltip(false);
      }, 3000);
    }, 450);
  };

  const handleSecurityTouchMove = (e: React.TouchEvent) => {
    if (!touchStartPosRef.current) return;
    const touch = e.touches[0];
    const dx = Math.abs(touch.clientX - touchStartPosRef.current.x);
    const dy = Math.abs(touch.clientY - touchStartPosRef.current.y);
    if (dx > 8 || dy > 8) {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
    }
  };

  const handleSecurityTouchEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (isLongPressTriggeredRef.current) {
      setTimeout(() => {
        setShowSecurityTooltip(false);
      }, 2500);
    }
  };

  const handleSecurityTouchCancel = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    setShowSecurityTooltip(false);
  };

  // URL routing synchronization
  const navigate = (path: string) => {
    if (window.location.pathname !== path) {
      try {
        window.history.pushState({}, '', path);
      } catch {
        // ignore in iframe environments
      }
    }
    setCurrentPath(path);
  };

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname || '/');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Set intelligent default tab whenever role or path changes
  useEffect(() => {
    if (!currentUser) return;
    if (currentUser.role === 'STUDENT') {
      setActiveTab('profile');
    } else {
      setActiveTab('overview');
    }
  }, [currentUser?.id, currentUser?.role, currentUser?.facultyPosition]);

  // Loading state while verifying credentials or database session
  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white space-y-4">
        <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        <div className="text-sm font-semibold tracking-wide text-slate-300">
          Initializing Academic Registry & Security System...
        </div>
      </div>
    );
  }

  // 1. Unauthenticated Visitor Flow:
  // If not authenticated, always present the Login Page
  if (!isAuthenticated || !currentUser) {
    return (
      <LoginPage
        onLoginSuccess={(redirectPath) => {
          navigate(redirectPath);
        }}
        sessionExpiredMessage={
          currentPath !== '/' && currentPath !== '/login'
            ? 'Please sign in with your credentials to access the requested college dashboard.'
            : null
        }
      />
    );
  }

  // 2. Authenticated user visited `/login` or root `/`:
  // Automatically redirect to their assigned dashboard path
  const userAuthorizedPath = getAuthorizedPathForUser(currentUser);

  // 2b. Mandatory Password Initialization / Change:
  // If user has mustChangePassword flag set, force password change screen before granting dashboard access
  if (currentUser.mustChangePassword) {
    return (
      <ChangePasswordScreen
        onSuccess={() => {
          navigate(userAuthorizedPath);
        }}
      />
    );
  }

  if (currentPath === '/' || currentPath === '/login') {
    // Sync URL immediately and render their authorized view
    if (currentPath !== userAuthorizedPath) {
      navigate(userAuthorizedPath);
    }
  }

  // 3. Strict Role-Based Route Authorization Check:
  // Check if current user is allowed to access the current URL path
  const isPathAllowed = () => {
    if (currentPath.startsWith('/admin')) {
      return currentUser.role === 'ADMIN';
    }
    if (currentPath.startsWith('/hod')) {
      return currentUser.role === 'FACULTY' && currentUser.facultyPosition === 'HOD';
    }
    if (currentPath.startsWith('/teacher')) {
      return currentUser.role === 'FACULTY' && currentUser.facultyPosition !== 'HOD';
    }
    if (currentPath.startsWith('/student')) {
      return currentUser.role === 'STUDENT';
    }
    // Default allowed for their own authorized path
    return true;
  };

  // 4. Access Denied Screen (403 Forbidden):
  // If user tries to access a dashboard outside their role permissions
  if (!isPathAllowed()) {
    return (
      <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col">
        <Navbar
          onOpenSecurityAudit={() => setIsSecurityModalOpen(true)}
          onLogout={() => {
            navigate('/login');
          }}
          onSwitchPersonaRedirect={(path) => navigate(path)}
        />
        <AccessDeniedView
          attemptedPath={currentPath}
          onNavigateMyDashboard={() => navigate(userAuthorizedPath)}
          onLogout={async () => {
            await logout();
            navigate('/login');
          }}
        />
        <SecurityAuditModal
          isOpen={isSecurityModalOpen}
          onClose={() => setIsSecurityModalOpen(false)}
        />
      </div>
    );
  }

  const navItems = getNavItemsForUser(currentUser);

  // 5. Authorized Dashboard Layout
  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans text-slate-900">
      {/* Top Navigation */}
      <Navbar
        onOpenSecurityAudit={() => setIsSecurityModalOpen(true)}
        onLogout={() => navigate('/login')}
        onSwitchPersonaRedirect={(path) => navigate(path)}
        isMobileMenuOpen={isMobileMenuOpen}
        onToggleMobileMenu={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
      />

      {/* Main Container with Sidebar & Content */}
      <div className="flex-1 flex flex-col md:flex-row max-w-7xl w-full mx-auto shadow-sm">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={(tab) => {
            setActiveTab(tab);
            setIsMobileMenuOpen(false);
          }}
          onOpenSecurityAudit={() => setIsSecurityModalOpen(true)}
          onLogout={() => navigate('/login')}
          isMobileOpen={isMobileMenuOpen}
          onCloseMobile={() => setIsMobileMenuOpen(false)}
        />

        {/* Dynamic Role-Based Content Area */}
        <main className="flex-1 p-3 sm:p-6 lg:p-8 overflow-y-auto bg-slate-50 min-h-[calc(100vh-4rem)]">
          {/* Quick Mobile Horizontal Tab Strip for 1-Thumb Phone Navigation */}
          <div className="md:hidden flex items-center space-x-2 overflow-x-auto py-2 -mx-3 px-3 mb-3 border-b border-slate-200 bg-white/95 sticky top-0 z-20 shadow-2xs">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  id={`mobile-quick-tab-${item.id}`}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center space-x-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap min-h-[44px] transition flex-shrink-0 ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700 active:bg-slate-300'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Breadcrumb / Section Header */}
          <div className="mb-4 sm:mb-6 flex flex-wrap items-center justify-between gap-2.5 pb-3 sm:pb-4 border-b border-slate-200">
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-500">
                  {roleDisplay.label}
                </span>
                <span className="text-slate-300">•</span>
                <span className="text-[11px] sm:text-xs font-semibold text-indigo-700 capitalize">
                  {activeTab.replace('-', ' ')}
                </span>
              </div>
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight capitalize mt-0.5">
                {activeTab.replace('-', ' ')}
              </h1>
            </div>

            <div className="relative flex items-center space-x-2">
              {showSecurityTooltip && (
                <div
                  id="tooltip-verify-security"
                  role="tooltip"
                  className="absolute bottom-full mb-2 right-0 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 z-50 px-2.5 py-1.5 bg-slate-900 text-white text-xs font-medium rounded-lg shadow-xl whitespace-nowrap flex items-center gap-1.5 pointer-events-none animate-in fade-in zoom-in-95 duration-150"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                  <span>Run live security audit</span>
                  <div className="absolute top-full right-4 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 border-4 border-transparent border-t-slate-900" />
                </div>
              )}
              <button
                id="btn-verify-security"
                title="Run live security audit"
                onClick={() => {
                  if (isLongPressTriggeredRef.current) {
                    isLongPressTriggeredRef.current = false;
                    return;
                  }
                  setIsSecurityModalOpen(true);
                }}
                onTouchStart={handleSecurityTouchStart}
                onTouchMove={handleSecurityTouchMove}
                onTouchEnd={handleSecurityTouchEnd}
                onTouchCancel={handleSecurityTouchCancel}
                onContextMenu={(e) => {
                  if (isLongPressTriggeredRef.current || showSecurityTooltip) {
                    e.preventDefault();
                  }
                }}
                className="flex items-center space-x-1.5 px-3 py-2 sm:py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium border border-slate-300 shadow-xs transition min-h-[40px] sm:min-h-0 select-none active:bg-slate-100"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span className="truncate">Verify Security</span>
              </button>
            </div>
          </div>

          {/* Active View Dispatcher */}
          {currentUser.role === 'ADMIN' && <AdminDashboard activeTab={activeTab} />}

          {currentUser.role === 'FACULTY' && currentUser.facultyPosition === 'HOD' && (
            <HodDashboard activeTab={activeTab} />
          )}

          {currentUser.role === 'FACULTY' && currentUser.facultyPosition !== 'HOD' && (
            <TeacherDashboard activeTab={activeTab} onNavigateTab={setActiveTab} />
          )}

          {currentUser.role === 'STUDENT' && <StudentDashboard activeTab={activeTab} />}
        </main>
      </div>

      {/* Live Security Boundary Audit Suite Modal */}
      <SecurityAuditModal
        isOpen={isSecurityModalOpen}
        onClose={() => setIsSecurityModalOpen(false)}
      />
    </div>
  );
};

export function App() {
  return (
    <AuthProvider>
      <MainLayout />
    </AuthProvider>
  );
}

export default App;
