import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, onSessionEnd, token } from './api.js';
import { showMessage, useDown } from './status.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(null);
  const running = useRef(null);
  const down = useDown();

  // Asks who the token belongs to. Only a rejected token logs the visitor out, not
  // a sleeping server. An answer about an older token is ignored.
  const ask = useCallback(() => {
    const used = token.get();
    setError(null);
    if (!used) {
      setReady(true);
      return Promise.resolve(null);
    }
    if (running.current?.used === used) return running.current.answer;
    setReady(false);
    const current = () => token.get() === used;
    const answer = api('/auth/me')
      .then((d) => {
        if (!current()) return null;
        setUser(d.user);
        return d.user;
      })
      .catch((e) => {
        if (current()) setError(e);
        throw e;
      })
      .finally(() => { running.current = null; setReady(true); });
    running.current = { used, answer };
    return answer;
  }, []);
  const check = useCallback(() => ask().catch(() => {}), [ask]);

  useEffect(() => {
    onSessionEnd((message) => { setUser(null); showMessage(message); });
    check();
  }, [check]);
  // The server answers again, so the question can be asked again.
  useEffect(() => { if (error?.unreachable && !down) check(); }, [error, down, check]);

  const value = {
    user,
    ready,
    error,
    check,
    async enter(mode, body) {
      const data = await api(`/auth/${mode}`, { method: 'POST', body });
      token.set(data.token);
      setError(null);
      setUser(data.user);
      setReady(true);
    },
    logout() {
      token.set(null);
      setError(null);
      setUser(null);
    },
    // Resolves to false when the visitor has to log in first.
    async toggleFavourite(id) {
      const who = user ?? await ask();
      if (!who) return false;
      const saved = who.favourites.includes(id);
      // The heart looked empty until now, so the tap meant "save".
      if (saved && !user) return true;
      await api(`/me/favourites/${id}`, { method: saved ? 'DELETE' : 'PUT' });
      setUser((u) => u && { ...u, favourites: saved ? u.favourites.filter((f) => f !== id) : [...u.favourites, id] });
      return true;
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
