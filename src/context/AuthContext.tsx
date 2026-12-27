import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setApiToken } from '../lib/api';
import { User } from '../lib/types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  sessionExpiresAt: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<User>;
  adminLogin: (email: string, password: string) => Promise<User>;
  setupAdmin: (name: string, email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string, phone?: string) => Promise<User>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<User | null>;
  updateSession: (user: User, token?: string, sessionExpiresAt?: string | null) => void;
  setUser: (user: User | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Sessions persist across page refreshes via HttpOnly server-set cookie (12h admin, 7d customer).
  // No JWT is ever stored in localStorage or sessionStorage.
  const [user, setUser] = useState<User | null>(null);
  const [sessionExpiresAt, setSessionExpiresAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .get('/auth/me')
      .then((res) => {
        if (!active) return;
        setUser(res.data?.user || null);
        setSessionExpiresAt(res.data?.sessionExpiresAt || null);
      })
      .catch(() => {
        if (!active) return;
        setApiToken(null);
        setUser(null);
        setSessionExpiresAt(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const applySession = useCallback((data: { token?: string; user: User; sessionExpiresAt?: string | null }) => {
    setApiToken(data.token || null);
    setUser(data.user);
    setSessionExpiresAt(data.sessionExpiresAt || null);
    return data.user;
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<User> => {
      const res = await api.post('/auth/login', { email, password });
      return applySession(res.data);
    },
    [applySession]
  );

  const adminLogin = useCallback(
    async (email: string, password: string): Promise<User> => {
      const res = await api.post('/auth/admin/login', { email, password });
      return applySession(res.data);
    },
    [applySession]
  );

  const setupAdmin = useCallback(
    async (name: string, email: string, password: string): Promise<User> => {
      const res = await api.post('/auth/setup-admin', { name, email, password });
      return applySession(res.data);
    },
    [applySession]
  );

  const register = useCallback(
    async (name: string, email: string, password: string, phone?: string): Promise<User> => {
      const res = await api.post('/auth/register', { name, email, password, phone });
      return applySession(res.data);
    },
    [applySession]
  );

  const logout = useCallback(async () => {
    setApiToken(null);
    setUser(null);
    setSessionExpiresAt(null);
    try {
      await api.post('/auth/logout');
    } catch {
      // Local state is already cleared even if network fails
    }
  }, []);

  const refreshProfile = useCallback(async (): Promise<User | null> => {
    try {
      const res = await api.get('/auth/me');
      setUser(res.data.user);
      setSessionExpiresAt(res.data?.sessionExpiresAt || null);
      return res.data.user;
    } catch {
      setApiToken(null);
      setUser(null);
      setSessionExpiresAt(null);
      return null;
    }
  }, []);

  const updateSession = useCallback((nextUser: User, token?: string, nextExpiresAt?: string | null) => {
    if (token) setApiToken(token);
    if (nextExpiresAt !== undefined) setSessionExpiresAt(nextExpiresAt);
    setUser(nextUser);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        sessionExpiresAt,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'admin',
        login,
        adminLogin,
        setupAdmin,
        register,
        logout,
        refreshProfile,
        updateSession,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
