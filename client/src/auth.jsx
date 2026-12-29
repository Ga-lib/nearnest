import { createContext, useContext, useEffect, useState } from 'react';
import { api, token } from './api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!token.get()) return setReady(true);
    api('/auth/me').then((d) => setUser(d.user)).catch(() => token.set(null)).finally(() => setReady(true));
  }, []);

  const value = {
    user,
    ready,
    async enter(mode, body) {
      const data = await api(`/auth/${mode}`, { method: 'POST', body });
      token.set(data.token);
      setUser(data.user);
    },
    logout() {
      token.set(null);
      setUser(null);
    },
    async toggleFavourite(id) {
      const saved = user.favourites.includes(id);
      await api(`/me/favourites/${id}`, { method: saved ? 'DELETE' : 'PUT' });
      setUser({ ...user, favourites: saved ? user.favourites.filter((f) => f !== id) : [...user.favourites, id] });
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
