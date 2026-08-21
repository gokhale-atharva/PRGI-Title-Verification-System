import type {
  AuthResponse,
  ForgotPasswordResponse,
  MyTitle,
  PendingTitle,
  TitleSubmission,
  User,
  UserLogin,
  UserProfileUpdate,
  UserSignup,
  VerificationResult,
} from "../types";

const API_BASE = "http://localhost:8000";
const TOKEN_STORAGE_KEY = "prgi_token";

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

class UnauthorizedError extends Error {}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (res.status === 401) {
    setStoredToken(null);
    throw new UnauthorizedError("Session expired, please log in again");
  }
  if (!res.ok) {
    throw new Error(await extractErrorMessage(res));
  }
  return res.json();
}

async function extractErrorMessage(res: Response): Promise<string> {
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    return `Request failed (${res.status})`;
  }
  const detail = (body as { detail?: unknown }).detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((e) => (typeof e === "object" && e && "msg" in e ? String((e as { msg: unknown }).msg) : String(e)))
      .join("; ");
  }
  return `Request failed (${res.status})`;
}

export { UnauthorizedError };

export function signup(payload: UserSignup): Promise<AuthResponse> {
  return request("/auth/signup", { method: "POST", body: JSON.stringify(payload) });
}

export function login(payload: UserLogin): Promise<AuthResponse> {
  return request("/auth/login", { method: "POST", body: JSON.stringify(payload) });
}

export function getMe(): Promise<User> {
  return request("/auth/me");
}

export function updateMe(payload: UserProfileUpdate): Promise<User> {
  return request("/auth/me", { method: "PATCH", body: JSON.stringify(payload) });
}

export function getMyTitles(): Promise<MyTitle[]> {
  return request("/titles/mine");
}

export function verifyEmail(code: string): Promise<User> {
  return request("/auth/verify-email", { method: "POST", body: JSON.stringify({ code }) });
}

export function resendVerification(): Promise<AuthResponse> {
  return request("/auth/resend-verification", { method: "POST" });
}

export function forgotPassword(email: string): Promise<ForgotPasswordResponse> {
  return request("/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) });
}

export function resetPassword(email: string, code: string, newPassword: string): Promise<AuthResponse> {
  return request("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ email, code, new_password: newPassword }),
  });
}

export function verifyTitle(payload: TitleSubmission): Promise<VerificationResult> {
  return request("/verify-title", { method: "POST", body: JSON.stringify(payload) });
}

export function getDistricts(state: string): Promise<string[]> {
  return request(`/locations/districts?state=${encodeURIComponent(state)}`);
}

export function getPendingTitles(): Promise<PendingTitle[]> {
  return request("/titles/pending");
}

export function approveTitle(id: number): Promise<{ id: number; status: string }> {
  return request(`/titles/${id}/approve`, { method: "POST" });
}

export function rejectTitle(id: number): Promise<{ id: number; status: string }> {
  return request(`/titles/${id}/reject`, { method: "POST" });
}
