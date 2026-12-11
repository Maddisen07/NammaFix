import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { TOKEN_KEY, USER_KEY } from '../api/axios';

const AuthContext = createContext(null);

const readStoredUser = () => {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    localStorage.removeItem(USER_KEY);
    return null;
  }
};

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(() => readStoredUser());
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)));
  const [sessionExpired, setSessionExpired] = useState(false);

  const persistSession = useCallback((nextToken, nextUser) => {
    localStorage.setItem(TOKEN_KEY, nextToken);
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
    setSessionExpired(false);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }, []);

  // Restore and verify session on page refresh
  useEffect(() => {
    let cancelled = false;

    const restoreSession = async () => {
      const storedToken = localStorage.getItem(TOKEN_KEY);
      if (!storedToken) {
        if (!cancelled) setLoading(false);
        return;
      }

      try {
        const res = await api.get('/auth/me');
        const verifiedUser = res.data?.data?.user;
        if (!cancelled && verifiedUser) {
          localStorage.setItem(USER_KEY, JSON.stringify(verifiedUser));
          setUser(verifiedUser);
          setToken(storedToken);
        }
      } catch {
        if (!cancelled) {
          setSessionExpired(true);
          logout();
          navigate('/', { replace: true });
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    restoreSession();

    const handleUnauthorized = () => {
      setSessionExpired(true);
      logout();
      navigate('/', { replace: true });
    };
    window.addEventListener('nammafix:unauthorized', handleUnauthorized);

    return () => {
      cancelled = true;
      window.removeEventListener('nammafix:unauthorized', handleUnauthorized);
    };
  }, [logout, navigate]);

  const login = async (email, password, allowedPortalRoles = null) => {
    const res = await api.post('/auth/login', { email, password });
    const { token: nextToken, user: nextUser } = res.data.data;

    if (allowedPortalRoles && !allowedPortalRoles.includes(nextUser?.role)) {
      logout();
      const mismatchError = new Error(
        nextUser?.role === 'citizen'
          ? 'This account is a citizen account. Use Citizen sign in.'
          : 'This account is not a citizen account. Use Staff sign in.'
      );
      mismatchError.isPortalMismatch = true;
      throw mismatchError;
    }

    persistSession(nextToken, nextUser);
    return nextUser;
  };

  const register = async ({ name, email, password, ward }) => {
    const res = await api.post('/auth/register', { name, email, password, ward });
    const { token: nextToken, user: nextUser } = res.data.data;
    persistSession(nextToken, nextUser);
    return nextUser;
  };

  const verifyEmail = async ({ email, otp }) => {
    const res = await api.post('/auth/verify-email', { email, otp });
    const { token: nextToken, user: nextUser } = res.data.data;
    persistSession(nextToken, nextUser);
    return nextUser;
  };

  const resendOtp = async ({ email, purpose = 'verify_email' }) => {
    const res = await api.post('/auth/resend-otp', { email, purpose });
    return res.data;
  };

  const updateSession = useCallback(
    (nextToken, nextUser) => {
      persistSession(nextToken, nextUser);
    },
    [persistSession]
  );

  const clearSessionExpired = useCallback(() => {
    setSessionExpired(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        sessionExpired,
        clearSessionExpired,
        login,
        register,
        verifyEmail,
        resendOtp,
        updateSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return context;
}
