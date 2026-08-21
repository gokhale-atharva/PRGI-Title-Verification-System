import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "../context/AuthContext";

export default function EmailVerificationBanner() {
  const { user, verifyEmail, resendVerification, pendingDevCode, clearPendingDevCode } = useAuth();
  const [dismissed, setDismissed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (pendingDevCode) {
      setDevCode(pendingDevCode);
      setExpanded(true);
      clearPendingDevCode();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingDevCode]);

  if (!user || user.is_email_verified || dismissed) return null;

  async function handleVerify(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await verifyEmail(code);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setError(null);
    try {
      const newCode = await resendVerification();
      setDevCode(newCode);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resend code");
    }
  }

  return (
    <div className="verify-banner">
      <div className="verify-banner-row">
        <span>Your email isn&rsquo;t verified yet.</span>
        {!expanded && (
          <button type="button" className="link-button" onClick={() => setExpanded(true)}>
            Verify Now
          </button>
        )}
        <button type="button" className="link-button" onClick={() => setDismissed(true)}>
          Dismiss
        </button>
      </div>

      {expanded && (
        <form className="verify-banner-form" onSubmit={handleVerify}>
          {devCode && (
            <p className="dev-code-note">Dev mode — verification code: <strong>{devCode}</strong> (no real email was sent)</p>
          )}
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            placeholder="6-digit code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <button type="submit" disabled={loading}>
            {loading ? "Verifying..." : "Submit"}
          </button>
          <button type="button" className="link-button" onClick={handleResend}>
            Resend code
          </button>
          {error && <span className="verify-error">{error}</span>}
        </form>
      )}
    </div>
  );
}
