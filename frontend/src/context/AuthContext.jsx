import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getStoredAuth, registerUnauthorizedHandler, setStoredAuth } from '../api/client';

const AuthContext = createContext(null);

export const ROLE_HOME = {
  PATIENT: '/patient',
  RECEPTIONIST: '/reception',
  DOCTOR: '/doctor',
  ADMIN: '/admin',
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredAuth());

  const logout = useCallback(() => {
    setStoredAuth(null);
    setUser(null);
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      setStoredAuth(null);
      setUser(null);
    });
  }, []);

  const login = useCallback(async (email, password) => {
    const res = await api.login({ email, password });
    setStoredAuth(res);
    setUser(res);
    return res;
  }, []);

  const register = useCallback(async ({ fullName, email, phone, password }) => {
    await api.register({ fullName, email, phone, password });
  }, []);

  return (
    <AuthContext.Provider value={{ user, login, register, logout, isAuthenticated: Boolean(user?.token) }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
