import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { getStoredToken, setStoredToken } from '../services/api';
import * as authService from '../services/authService';
import * as userService from '../services/userService';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearAuth = useCallback(() => {
    setStoredToken(null);
    setUser(null);
  }, []);

  const hydrateUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const profile = await userService.getProfile();
      setUser(profile);
    } catch {
      clearAuth();
    } finally {
      setLoading(false);
    }
  }, [clearAuth]);

  useEffect(() => {
    hydrateUser();
    const handleUnauthorized = () => clearAuth();
    window.addEventListener('blackwood:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('blackwood:unauthorized', handleUnauthorized);
  }, [hydrateUser, clearAuth]);

  const login = useCallback(async (credentials) => {
    const data = await authService.loginUser(credentials);
    setStoredToken(data.accessToken);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await authService.registerUser(payload);
    setStoredToken(data.accessToken);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logoutUser();
    } catch {
      // Clear local session even if server logout fails
    } finally {
      clearAuth();
    }
  }, [clearAuth]);

  const refreshProfile = useCallback(async () => {
    const profile = await userService.getProfile();
    setUser(profile);
    return profile;
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
      refreshProfile,
    }),
    [user, loading, login, register, logout, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
