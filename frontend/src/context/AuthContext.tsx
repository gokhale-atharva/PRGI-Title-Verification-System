import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import * as api from "../api/client";
import type { User, UserLogin, UserProfileUpdate, UserSignup } from "../types";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (payload: UserLogin) => Promise<void>;
  signup: (payload: UserSignup) => Promise<void>;
  logout: () => void;
  updateProfile: (payload: UserProfileUpdate) => Promise<void>;
  verifyEmail: (code: string) => Promise<void>;
  resendVerification: () => Promise<string | null>;
  resetPassword: (email: string, code: string, newPassword: string) => Promise<void>;
  /** Set right after signup if a dev-mode verification code was issued; consumed (and cleared) by
   * the verification banner so it can show it once without racing the post-signup redirect. */
  pendingDevCode: string | null;
  clearPendingDevCode: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [pendingDevCode, setPendingDevCode] = useState<string | null>(null);

  useEffect(() => {
    const token = api.getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .getMe()
      .then(setUser)
      .catch(() => api.setStoredToken(null))
      .finally(() => setLoading(false));
  }, []);

  async function login(payload: UserLogin) {
    const res = await api.login(payload);
    api.setStoredToken(res.access_token);
    setUser(res.user);
  }

  async function signup(payload: UserSignup) {
    const res = await api.signup(payload);
    api.setStoredToken(res.access_token);
    setUser(res.user);
    setPendingDevCode(res.dev_verification_code ?? null);
  }

  function logout() {
    api.setStoredToken(null);
    setUser(null);
  }

  async function updateProfile(payload: UserProfileUpdate) {
    const updated = await api.updateMe(payload);
    setUser(updated);
  }

  async function verifyEmail(code: string) {
    const updated = await api.verifyEmail(code);
    setUser(updated);
  }

  async function resendVerification(): Promise<string | null> {
    const res = await api.resendVerification();
    return res.dev_verification_code ?? null;
  }

  async function resetPassword(email: string, code: string, newPassword: string) {
    const res = await api.resetPassword(email, code, newPassword);
    api.setStoredToken(res.access_token);
    setUser(res.user);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        signup,
        logout,
        updateProfile,
        verifyEmail,
        resendVerification,
        resetPassword,
        pendingDevCode,
        clearPendingDevCode: () => setPendingDevCode(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
