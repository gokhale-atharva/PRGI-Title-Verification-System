import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { DistrictSelect, StateSelect } from "../components/LocationSelects";
import PasswordStrengthMeter from "../components/PasswordStrengthMeter";
import { useAuth } from "../context/AuthContext";
import type { UserSignup } from "../types";

const SPECIAL_CHARS_RE = /[!@#$%^&*()_+\-=[\]{}|;:,.<>?/~`"'\\]/;

function isPasswordValid(pw: string): boolean {
  return pw.length >= 8 && /[A-Z]/.test(pw) && /[a-z]/.test(pw) && /[0-9]/.test(pw) && SPECIAL_CHARS_RE.test(pw);
}

function OptionalTag() {
  return <span className="optional-tag">Optional</span>;
}

export default function Signup() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState<UserSignup>({
    email: "",
    password: "",
    full_name: "",
    organization: "",
    phone: "",
    default_publication_state: "",
    default_publication_district: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update<K extends keyof UserSignup>(key: K, value: UserSignup[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handleStateChange(state: string) {
    setForm((f) => ({ ...f, default_publication_state: state, default_publication_district: "" }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isPasswordValid(form.password)) {
      setError("Password doesn't meet the requirements below yet.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await signup(form);
      navigate("/submit");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Signup failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="submit-form" onSubmit={handleSubmit}>
      <h1>Create Account</h1>
      <p className="subtitle">
        Your organization/publisher and default location auto-fill future title submissions.
      </p>

      <label>
        Email *
        <input type="email" value={form.email} onChange={(e) => update("email", e.target.value)} required autoFocus />
      </label>
      <label>
        Password *
        <input
          type="password"
          value={form.password}
          onChange={(e) => update("password", e.target.value)}
          required
        />
      </label>
      <PasswordStrengthMeter password={form.password} />

      <div className="form-row">
        <label>
          Full Name <OptionalTag />
          <input type="text" value={form.full_name} onChange={(e) => update("full_name", e.target.value)} />
        </label>
        <label>
          Organization / Publisher <OptionalTag />
          <input type="text" value={form.organization} onChange={(e) => update("organization", e.target.value)} />
        </label>
      </div>

      <div className="form-row">
        <label>
          Phone <OptionalTag />
          <input type="tel" value={form.phone} onChange={(e) => update("phone", e.target.value)} />
        </label>
      </div>

      <div className="form-row">
        <label>
          Default Publication State <OptionalTag />
          <StateSelect value={form.default_publication_state ?? ""} onChange={handleStateChange} />
        </label>
        <label>
          Default Publication District <OptionalTag />
          <DistrictSelect
            state={form.default_publication_state ?? ""}
            value={form.default_publication_district ?? ""}
            onChange={(d) => update("default_publication_district", d)}
          />
        </label>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <button type="submit" disabled={loading}>
        {loading ? "Creating account..." : "Sign Up"}
      </button>

      <p className="auth-switch">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </form>
  );
}
