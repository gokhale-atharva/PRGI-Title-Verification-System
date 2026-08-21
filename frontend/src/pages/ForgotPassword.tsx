import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { forgotPassword } from "../api/client";
import PasswordStrengthMeter from "../components/PasswordStrengthMeter";
import { useAuth } from "../context/AuthContext";

const SPECIAL_CHARS_RE = /[!@#$%^&*()_+\-=[\]{}|;:,.<>?/~`"'\\]/;

function isPasswordValid(pw: string): boolean {
  return pw.length >= 8 && /[A-Z]/.test(pw) && /[a-z]/.test(pw) && /[0-9]/.test(pw) && SPECIAL_CHARS_RE.test(pw);
}

export default function ForgotPassword() {
  const { resetPassword } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [requestLoading, setRequestLoading] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [codeSent, setCodeSent] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  async function handleRequestCode(e: FormEvent) {
    e.preventDefault();
    setRequestLoading(true);
    setRequestError(null);
    try {
      const res = await forgotPassword(email);
      setDevCode(res.dev_reset_code ?? null);
      setCodeSent(true);
    } catch (err) {
      setRequestError(err instanceof Error ? err.message : "Could not request a reset code");
    } finally {
      setRequestLoading(false);
    }
  }

  async function handleResetPassword(e: FormEvent) {
    e.preventDefault();
    if (!isPasswordValid(newPassword)) {
      setResetError("Password doesn't meet the requirements below yet.");
      return;
    }
    setResetLoading(true);
    setResetError(null);
    try {
      await resetPassword(email, code, newPassword);
      navigate("/submit");
    } catch (err) {
      setResetError(err instanceof Error ? err.message : "Could not reset password");
    } finally {
      setResetLoading(false);
    }
  }

  if (!codeSent) {
    return (
      <form className="submit-form" onSubmit={handleRequestCode}>
        <h1>Forgot Password</h1>
        <p className="subtitle">Enter your account email and we&rsquo;ll send you a reset code.</p>

        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        </label>

        {requestError && <div className="error-banner">{requestError}</div>}

        <button type="submit" disabled={requestLoading}>
          {requestLoading ? "Sending..." : "Send Reset Code"}
        </button>

        <p className="auth-switch">
          Remembered your password? <Link to="/login">Log in</Link>
        </p>
      </form>
    );
  }

  return (
    <form className="submit-form" onSubmit={handleResetPassword}>
      <h1>Reset Password</h1>
      <p className="subtitle">Enter the code we sent to {email} along with your new password.</p>

      {devCode && (
        <p className="dev-code-note">
          Dev mode — reset code: <strong>{devCode}</strong> (no real email was sent)
        </p>
      )}

      <label>
        Reset Code
        <input
          type="text"
          inputMode="numeric"
          maxLength={6}
          placeholder="6-digit code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          required
          autoFocus
        />
      </label>
      <label>
        New Password
        <input
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          required
        />
      </label>
      <PasswordStrengthMeter password={newPassword} />

      {resetError && <div className="error-banner">{resetError}</div>}

      <button type="submit" disabled={resetLoading}>
        {resetLoading ? "Resetting..." : "Reset Password"}
      </button>

      <p className="auth-switch">
        <button type="button" className="link-button" onClick={() => setCodeSent(false)}>
          Use a different email
        </button>
      </p>
    </form>
  );
}
