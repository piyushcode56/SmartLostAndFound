// The logged-in user and the small pop-up messages (toasts), shared by every page.
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from '../services/api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState(null);

  const notify = useCallback((message, type = 'success') => setToast({ message, type, key: Date.now() }), []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    window.addEventListener('session-ended', logout);
    if (getToken()) api.get('/auth/me').then(setUser).catch(logout).finally(() => setReady(true));
    else setReady(true);
    return () => window.removeEventListener('session-ended', logout);
  }, [logout]);

  // path is "login" or "register"
  const signIn = async (path, form) => {
    const data = await api.post(`/auth/${path}`, form);
    setToken(data.token);
    setUser(data.user);
  };

  // Runs an API action and shows the result. Returns true when it worked.
  const run = useCallback(async (action, success) => {
    try {
      const result = await action();
      const message = success ?? result?.message;
      if (message) notify(message);
      return true;
    } catch (err) {
      notify(err.message, 'error');
      return false;
    }
  }, [notify]);

  const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';

  return (
    <AuthContext.Provider value={{ user, setUser, ready, isAdmin, signIn, logout, notify, run }}>
      {children}
      {toast && <div key={toast.key} className={`toast ${toast.type}`} role="status">{toast.message}</div>}
    </AuthContext.Provider>
  );
}
