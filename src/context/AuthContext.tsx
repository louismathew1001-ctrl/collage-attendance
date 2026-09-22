import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User } from '../types.ts';
import { api } from '../lib/api.ts';

interface PersonaWithDetail extends User {
  detail: string;
}

interface AuthContextType {
  currentUser: User | null;
  isAuthenticated: boolean;
  personas: PersonaWithDetail[];
  isLoading: boolean;
  login: (identifier: string, password: string, rememberMe?: boolean) => Promise<{ user: User; redirectPath: string }>;
  logout: () => Promise<void>;
  switchPersona: (username: string) => Promise<string>;
  refreshCurrentUser: () => Promise<void>;
  resetDatabase: () => Promise<void>;
  emptyDatabase: () => Promise<void>;
  populateSampleDatabase: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string, confirmPassword: string) => Promise<void>;
  roleDisplay: {
    label: string;
    sublabel: string;
    badgeColor: string;
    scope: string;
  };
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [personas, setPersonas] = useState<PersonaWithDetail[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const loadPersonas = useCallback(async () => {
    try {
      const res = await api.getPersonas();
      setPersonas(res.personas);
      return res.personas;
    } catch (e) {
      console.error('Failed to load personas', e);
      return [];
    }
  }, []);

  const login = useCallback(
    async (identifier: string, password: string, rememberMe = false) => {
      setIsLoading(true);
      try {
        const res = await api.loginWithCredentials(identifier, password, rememberMe);
        setCurrentUser(res.user);
        return { user: res.user, redirectPath: res.redirectPath };
      } finally {
        setIsLoading(false);
      }
    },
    [],
  );

  const logout = useCallback(async () => {
    setIsLoading(true);
    try {
      await api.logout();
    } catch {
      // Ignored - local session is cleanly reset below
    } finally {
      setCurrentUser(null);
      setIsLoading(false);
    }
  }, []);

  const switchPersona = useCallback(async (username: string): Promise<string> => {
    setIsLoading(true);
    try {
      const res = await api.loginWithCredentials(username, 'College@123', true);
      setCurrentUser(res.user);
      return res.redirectPath;
    } catch (e) {
      console.error(`Failed to switch to user ${username}`, e);
      throw e;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const refreshCurrentUser = useCallback(async () => {
    try {
      const res = await api.getMe();
      setCurrentUser(res.user);
    } catch (e) {
      console.error('Failed to refresh current user', e);
      setCurrentUser(null);
    }
  }, []);

  const resetDatabase = useCallback(async () => {
    setIsLoading(true);
    try {
      await api.resetDatabase();
      await refreshCurrentUser();
      await loadPersonas();
    } catch (e) {
      console.error('Failed to reset database', e);
    } finally {
      setIsLoading(false);
    }
  }, [refreshCurrentUser, loadPersonas]);

  const emptyDatabase = useCallback(async () => {
    setIsLoading(true);
    try {
      await api.emptyDatabase();
      await refreshCurrentUser();
      await loadPersonas();
    } catch (e) {
      console.error('Failed to empty database', e);
    } finally {
      setIsLoading(false);
    }
  }, [refreshCurrentUser, loadPersonas]);

  const populateSampleDatabase = useCallback(async () => {
    setIsLoading(true);
    try {
      await api.populateSampleDatabase();
      await refreshCurrentUser();
      await loadPersonas();
    } catch (e) {
      console.error('Failed to populate sample database', e);
    } finally {
      setIsLoading(false);
    }
  }, [refreshCurrentUser, loadPersonas]);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string, confirmPassword: string) => {
      setIsLoading(true);
      try {
        await api.changePassword({ currentPassword, newPassword, confirmPassword });
        if (currentUser) {
          setCurrentUser({ ...currentUser, mustChangePassword: false });
        }
      } finally {
        setIsLoading(false);
      }
    },
    [currentUser]
  );

  useEffect(() => {
    let mounted = true;
    const init = async () => {
      setIsLoading(true);
      // Load personas list in background for demo / testing helper
      loadPersonas();

      const existingToken = api.getToken();
      if (!existingToken) {
        // Unauthenticated visitor: start on login page
        if (mounted) {
          setCurrentUser(null);
          setIsLoading(false);
        }
        return;
      }

      try {
        const meRes = await api.getMe();
        if (mounted) {
          setCurrentUser(meRes.user);
        }
      } catch (err) {
        // Expired or invalid token
        api.setToken(null);
        if (mounted) {
          setCurrentUser(null);
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    init();
    return () => {
      mounted = false;
    };
  }, [loadPersonas]);

  // Derive human-friendly role labels and security scope indicators
  const getRoleDisplay = () => {
    if (!currentUser) {
      return {
        label: 'Authenticating',
        sublabel: 'Connecting to Academic Registry...',
        badgeColor: 'bg-slate-100 text-slate-700 border-slate-300',
        scope: 'None',
      };
    }

    if (currentUser.role === 'ADMIN') {
      return {
        label: 'Principal (ADMIN)',
        sublabel: 'Executive Academic Head',
        badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        scope: 'ALL DEPARTMENTS — College-wide Access',
      };
    }

    if (currentUser.role === 'FACULTY') {
      if (currentUser.facultyPosition === 'HOD') {
        const deptCode = currentUser.departmentId?.replace('dept-', '').toUpperCase() || '';
        return {
          label: `HOD (${deptCode})`,
          sublabel: `Head of Department`,
          badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
          scope: `RESTRICTED TO ${deptCode} DEPARTMENT ONLY`,
        };
      } else {
        const deptCode = currentUser.departmentId?.replace('dept-', '').toUpperCase() || '';
        return {
          label: 'Teacher (FACULTY)',
          sublabel: `Department of ${deptCode}`,
          badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          scope: 'RESTRICTED TO ASSIGNED CLASSES & SUBJECTS ONLY',
        };
      }
    }

    if (currentUser.role === 'STUDENT') {
      return {
        label: 'Student',
        sublabel: 'Self-Service Academic Portal',
        badgeColor: 'bg-sky-50 text-sky-700 border-sky-200',
        scope: 'READ-ONLY — Personal Record Only (No Access to Other Students)',
      };
    }

    return {
      label: 'User',
      sublabel: '',
      badgeColor: 'bg-slate-100 text-slate-700 border-slate-300',
      scope: 'Standard',
    };
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        isAuthenticated: !!currentUser && !isLoading,
        personas,
        isLoading,
        login,
        logout,
        switchPersona,
        refreshCurrentUser,
        resetDatabase,
        emptyDatabase,
        populateSampleDatabase,
        changePassword,
        roleDisplay: getRoleDisplay(),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
