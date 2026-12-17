import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  clearAuthStorage,
  fetchMeRequest,
  getStoredToken,
  getStoredUser,
  loginRequest,
  logoutRequest,
  saveAuthStorage,
} from '../services/authApi';
import { changePasswordRequest } from '../services/authExtra';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(() => getStoredUser());
  const [isChecking, setIsChecking] = useState(() => Boolean(getStoredToken()));

  useEffect(() => {
    const existingToken = getStoredToken();
    if (!existingToken) {
      setIsChecking(false);
      return;
    }

    let cancelled = false;
    fetchMeRequest(existingToken)
      .then((res) => {
        if (cancelled) return;
        if (res.user) {
          setToken(existingToken);
          setUser(res.user);
        } else {
          clearAuthStorage();
          setToken(null);
          setUser(null);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        // Clear device token if rejected by backend / Redis session check
        if (err.status === 401 || err.status === 403) {
          clearAuthStorage();
          setToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsChecking(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async ({ identifier, password, rememberMe = true }) => {
    const res = await loginRequest({ identifier, password, rememberMe });
    saveAuthStorage(res.accessToken, res.user, rememberMe);
    setToken(res.accessToken);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    const currentToken = token || getStoredToken();
    await logoutRequest(currentToken);
    clearAuthStorage();
    setToken(null);
    setUser(null);
  }, [token]);

  const changePassword = useCallback(
    async ({ currentPassword, newPassword }) => {
      const currentToken = token || getStoredToken();
      const res = await changePasswordRequest(currentToken, currentPassword, newPassword);
      if (res.user) {
        setUser(res.user);
        const storage = localStorage.getItem('sentosa_auth_token') ? localStorage : sessionStorage;
        storage.setItem('sentosa_auth_user', JSON.stringify(res.user));
      }
      return res.user;
    },
    [token]
  );

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        isChecking,
        isAuthenticated: Boolean(token && user),
        login,
        changePassword,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
