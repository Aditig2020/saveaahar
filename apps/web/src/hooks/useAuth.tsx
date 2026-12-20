import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { AuthResponse, LoginInput, ResetPasswordInput, SignupInput, User } from "@saveaahar/shared";
import { useApi } from "../api/context";
import { useI18n } from "../i18n";

interface AuthValue {
  /** True until we know whether someone is signed in. */
  loading: boolean;
  user: User | null;
  /** True when the signed-in account still has to type the code we emailed before it can post or claim. */
  needsEmailCode: boolean;
  login: (input: LoginInput) => Promise<User>;
  signup: (input: SignupInput) => Promise<User>;
  logout: () => Promise<void>;
  verifyEmail: (code: string) => Promise<User>;
  sendEmailCode: () => Promise<void>;
  /** Set a new password with an emailed code, which also signs the person in. */
  resetPassword: (input: ResetPasswordInput) => Promise<User>;
  /** Replace the cached user after a profile update. */
  setUser: (u: User) => void;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const api = useApi();
  const { setLang } = useI18n();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [emailRequired, setEmailRequired] = useState(false);

  useEffect(() => {
    let alive = true;
    api.me
      .get()
      .then((r) => {
        if (!alive) return;
        setUser(r.user);
        setEmailRequired(r.emailVerificationRequired === true);
      })
      .catch(() => alive && setUser(null)) // 401 means signed out; a network error also leaves us signed out
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [api]);

  const signedIn = useCallback((r: AuthResponse) => {
    setUser(r.user);
    setEmailRequired(r.emailVerificationRequired === true);
    return r.user;
  }, []);
  const login = useCallback(
    async (input: LoginInput) => {
      const user = signedIn(await api.auth.login(input));
      setLang(user.lang);
      return user;
    },
    [api, setLang, signedIn],
  );
  const signup = useCallback(async (input: SignupInput) => signedIn(await api.auth.signup(input)), [api, signedIn]);
  const resetPassword = useCallback(
    async (input: ResetPasswordInput) => {
      const user = signedIn(await api.auth.resetPassword(input));
      setLang(user.lang);
      return user;
    },
    [api, setLang, signedIn],
  );
  const verifyEmail = useCallback(
    async (code: string) => {
      const r = await api.auth.verifyEmail({ code });
      setUser(r.user);
      return r.user;
    },
    [api],
  );
  const sendEmailCode = useCallback(() => api.auth.sendEmailCode(), [api]);
  const logout = useCallback(async () => {
    try {
      await api.auth.logout();
    } finally {
      setUser(null);
    }
  }, [api]);

  const needsEmailCode = emailRequired && user !== null && user.emailVerified === false;
  const value = useMemo(
    () => ({ loading, user, needsEmailCode, login, signup, logout, verifyEmail, sendEmailCode, resetPassword, setUser }),
    [loading, user, needsEmailCode, login, signup, logout, verifyEmail, sendEmailCode, resetPassword],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const v = useContext(AuthContext);
  if (!v) throw new Error("useAuth must be used inside <AuthProvider>");
  return v;
}
