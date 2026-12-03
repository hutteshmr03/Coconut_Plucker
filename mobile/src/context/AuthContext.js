import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  authAPI,
  clearStoredSession,
  getStoredToken,
  getStoredUser,
  setStoredSession,
} from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [isHydrating, setIsHydrating] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [savedToken, savedUser] = await Promise.all([getStoredToken(), getStoredUser()]);
        if (mounted && savedToken && savedUser) {
          setToken(savedToken);
          setUser(savedUser);
          // Refresh live profile silently so addresses, role, and status stay current
          authAPI
            .getMe()
            .then((fresh) => {
              if (mounted && fresh?.id) {
                setUser(fresh);
                setStoredSession(savedToken, fresh);
              }
            })
            .catch(() => {});
        }
      } finally {
        if (mounted) setIsHydrating(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const setSession = async (nextToken, nextUser) => {
    setToken(nextToken);
    setUser(nextUser);
    await setStoredSession(nextToken, nextUser);
  };

  const updateUser = async (partialOrFull) => {
    setUser((prev) => {
      const merged = { ...(prev || {}), ...partialOrFull };
      setStoredSession(token, merged);
      return merged;
    });
  };

  const refreshProfile = async () => {
    const fresh = await authAPI.getMe();
    if (fresh?.id) {
      await updateUser(fresh);
    }
    return fresh;
  };

  const logout = async () => {
    setToken(null);
    setUser(null);
    await clearStoredSession();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        role: user?.role || null,
        isHydrating,
        isAuthenticated: Boolean(user && token),
        setSession,
        updateUser,
        refreshProfile,
        logout,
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
