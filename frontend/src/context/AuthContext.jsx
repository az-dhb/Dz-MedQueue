import { createContext, useContext, useEffect, useState } from "react";
import { authApi, TOKEN_KEY } from "../services/api";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => !!localStorage.getItem(TOKEN_KEY));

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  };
  const login = async (email, password) => {
    const { access_token } = await authApi.login(email, password);
    localStorage.setItem(TOKEN_KEY, access_token);
    setUser(await authApi.me());
  };
  useEffect(() => {
    window.addEventListener("medqueue:logout", logout);
    if (localStorage.getItem(TOKEN_KEY))
      authApi
        .me()
        .then(setUser)
        .catch(() => {})
        .finally(() => setLoading(false));
    return () => window.removeEventListener("medqueue:logout", logout);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>
  );
}
