import { useCallback, useEffect, useState } from 'react';
import { AuthContext } from './authContextInstance';
import { getMeRequest, loginRequest, logoutRequest } from '../services/authService';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await getMeRequest();
      setUser(res?.data?.user || null);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getMeRequest()
      .then((res) => {
        if (active) setUser(res?.data?.user || null);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
    };
    window.addEventListener('hmf:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('hmf:unauthorized', handleUnauthorized);
  }, []);

  const login = useCallback(async (credentials) => {
    const res = await loginRequest(credentials);
    const loggedInUser = res?.data?.user || null;
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      setUser(null);
    }
  }, []);

  const value = {
    user,
    loading,
    isAuthenticated: Boolean(user),
    isAdmin: user?.role === 'admin',
    isViewer: user?.role === 'viewer',
    login,
    logout,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export default AuthProvider;
