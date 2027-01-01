import { useCallback, useEffect, useState } from "react";
import { AuthContext } from "./authContext";
import * as api from "../services/api";

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(() => !sessionStorage.getItem(api.TOKEN));
  const [notice, setNotice] = useState("");

  const logout = useCallback((message = "") => {
    sessionStorage.removeItem(api.TOKEN);
    setUser(null);
    setNotice(message);
  }, []);

  useEffect(() => {
    api.setOnExpired(() => logout("Your session expired. Please sign in again."));
    if (sessionStorage.getItem(api.TOKEN))
      api
        .getMe()
        .then(setUser)
        .catch((e) => setNotice(api.errorText(e)))
        .finally(() => setReady(true));
  }, [logout]);

  const signIn = async (email, password) => {
    const { access_token } = await api.login(email, password);
    sessionStorage.setItem(api.TOKEN, access_token);
    setUser(await api.getMe());
    setNotice("");
  };

  return (
    <AuthContext.Provider value={{ user, ready, notice, signIn, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
