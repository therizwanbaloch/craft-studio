import React, { createContext, useCallback, useContext, useState } from 'react';
import { api, setApiToken } from '../lib/api';
import { User } from '../lib/types';

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<User>;
  adminLogin: (email: string, password: string) => Promise<User>;
  setupAdmin: (name: string, email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string, phone?: string) => Promise<User>;
  logout: () => void;
  refreshProfile: () => Promise<User | null>;
  updateSession: (user: User, token?: string) => void;
  setUser: (user: User | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Auth session token stays strictly in React memory (via setApiToken) for XSS safety
  const [user, setUser] = useState<User | null>(null);

  const login = useCallback(async (email: string, password: string): Promise<User> => {
    const res = await api.post('/auth/login', { email, password });
    setApiToken(res.data.token);
    setUser(res.data.user);
    return res.data.user;
  }, []);

  const adminLogin = useCallback(async (email: string, password: string): Promise<User> => {
    const res = await api.post('/auth/admin/login', { email, password });
    setApiToken(res.data.token);
    setUser(res.data.user);
    return res.data.user;
  }, []);

  const setupAdmin = useCallback(async (name: string, email: string, password: string): Promise<User> => {
    const res = await api.post('/auth/setup-admin', { name, email, password });
    setApiToken(res.data.token);
    setUser(res.data.user);
    return res.data.user;
  }, []);

  const register = useCallback(
    async (name: string, email: string, password: string, phone?: string): Promise<User> => {
      const res = await api.post('/auth/register', { name, email, password, phone });
      setApiToken(res.data.token);
      setUser(res.data.user);
      return res.data.user;
    },
    []
  );

  const logout = useCallback(() => {
    setApiToken(null);
    setUser(null);
  }, []);

  const refreshProfile = useCallback(async (): Promise<User | null> => {
    try {
      const res = await api.get('/auth/me');
      setUser(res.data.user);
      return res.data.user;
    } catch {
      return null;
    }
  }, []);

  const updateSession = useCallback((nextUser: User, token?: string) => {
    if (token) setApiToken(token);
    setUser(nextUser);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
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
