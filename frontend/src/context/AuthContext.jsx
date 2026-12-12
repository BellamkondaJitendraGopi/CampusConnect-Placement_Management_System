import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../api/axios';

const AuthContext = createContext(null);

const readStorage = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const writeStorage = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or restricted-mode errors
  }
};

const removeStorage = (key) => {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage access errors
  }
};

const readStoredUser = () => {
  const savedUser = readStorage('user');
  const token = readStorage('token');
  if (!savedUser || !token) return null;
  try {
    return JSON.parse(savedUser);
  } catch {
    removeStorage('user');
    removeStorage('token');
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(readStoredUser);
  const [isLoading, setIsLoading] = useState(true);

  const logout = useCallback(() => {
    removeStorage('token');
    removeStorage('user');
    setUser(null);
    setIsLoading(false);
  }, []);

  const refreshProfile = useCallback(
    async (isActiveCheck = () => true) => {
      const token = readStorage('token');
      if (!token) {
        if (isActiveCheck()) setIsLoading(false);
        return null;
      }

      try {
        const { data } = await api.get('/users/me');
        if (!isActiveCheck()) return null;

        let nextUser = null;
        setUser((prev) => {
          nextUser = { ...(prev || {}), ...(data || {}) };
          writeStorage('user', JSON.stringify(nextUser));
          return nextUser;
        });
        return nextUser;
      } catch (err) {
        if (!isActiveCheck()) return null;
        if (err?.response?.status === 401) {
          logout();
        }
        return null;
      } finally {
        if (isActiveCheck()) {
          setIsLoading(false);
        }
      }
    },
    [logout]
  );

  useEffect(() => {
    let isActive = true;
    refreshProfile(() => isActive);
    return () => {
      isActive = false;
    };
  }, [refreshProfile]);

  useEffect(() => {
    const handleUnauthorized = () => logout();
    const handleStorageChange = (event) => {
      if (event.key === 'token' || event.key === 'user') {
        setUser(readStoredUser());
      }
    };

    window.addEventListener('cc:unauthorized', handleUnauthorized);
    window.addEventListener('storage', handleStorageChange);
    return () => {
      window.removeEventListener('cc:unauthorized', handleUnauthorized);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [logout]);

  const login = useCallback(
    (authResponse) => {
      if (!authResponse || typeof authResponse !== 'object') return;
      const { token, ...userData } = authResponse;
      if (token) {
        writeStorage('token', token);
      }
      writeStorage('user', JSON.stringify(userData));
      setUser(userData);
      refreshProfile();
    },
    [refreshProfile]
  );

  const updateUser = useCallback((partialUser) => {
    if (!partialUser || typeof partialUser !== 'object') return;
    setUser((prev) => {
      if (!prev) return prev;
      const merged = { ...prev, ...partialUser };
      writeStorage('user', JSON.stringify(merged));
      return merged;
    });
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, isLoading, login, updateUser, refreshProfile, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);