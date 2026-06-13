import { createContext, useCallback, useContext, useMemo, useState } from "react";
import api from "../api/client.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("user");
    return saved ? JSON.parse(saved) : null;
  });

  const persistUser = useCallback((nextUser) => {
    if (nextUser) {
      localStorage.setItem("user", JSON.stringify(nextUser));
    }
    setUser(nextUser);
  }, []);

  const login = ({ token: newToken, user: newUser }) => {
    localStorage.setItem("token", newToken);
    localStorage.setItem("user", JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  };

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken(null);
    setUser(null);
  };

  const refreshUser = useCallback(async () => {
    const activeToken = localStorage.getItem("token");
    if (!activeToken) {
      return null;
    }

    try {
      const response = await api.get("/wallet/me");
      const saved = localStorage.getItem("user");
      const current = saved ? JSON.parse(saved) : {};
      const updated = { ...current, ...response.data };
      localStorage.setItem("user", JSON.stringify(updated));
      setUser(updated);
      return updated;
    } catch (error) {
      console.error("No se pudo refrescar el perfil del usuario.", error);
      return null;
    }
  }, []);

  const value = useMemo(
    () => ({
      token,
      user,
      isAuthenticated: Boolean(token),
      login,
      logout,
      refreshUser,
      persistUser,
    }),
    [token, user, refreshUser, persistUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth debe usarse dentro de AuthProvider");
  }
  return context;
}
