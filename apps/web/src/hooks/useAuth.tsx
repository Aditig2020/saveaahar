import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { LoginInput, SignupInput, User } from "@saveaahar/shared";
import { useApi } from "../api/context";
import { useI18n } from "../i18n";

interface AuthValue {
  /** True until we know whether someone is signed in. */
  loading: boolean;
  user: User | null;
  login: (input: LoginInput) => Promise<User>;
  signup: (input: SignupInput) => Promise<User>;
  logout: () => Promise<void>;
  /** Replace the cached user after a profile update. */
  setUser: (u: User) => void;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const api = useApi();
  const { setLang } = useI18n();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    api.me
      .get()
      .then((r) => alive && setUser(r.user))
      .catch(() => alive && setUser(null)) // 401 means signed out; a network error also leaves us signed out
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [api]);

  const login = useCallback(
    async (input: LoginInput) => {
      const r = await api.auth.login(input);
      setUser(r.user);
      setLang(r.user.lang);
      return r.user;
    },
    [api, setLang],
  );
  const signup = useCallback(
    async (input: SignupInput) => {
      const r = await api.auth.signup(input);
      setUser(r.user);
      return r.user;
    },
    [api],
  );
  const logout = useCallback(async () => {
    try {
      await api.auth.logout();
    } finally {
      setUser(null);
    }
  }, [api]);

  const value = useMemo(() => ({ loading, user, login, signup, logout, setUser }), [loading, user, login, signup, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const v = useContext(AuthContext);
  if (!v) throw new Error("useAuth must be used inside <AuthProvider>");
  return v;
}
