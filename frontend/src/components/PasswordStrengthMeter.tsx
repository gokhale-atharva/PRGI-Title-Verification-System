const SPECIAL_CHARS_RE = /[!@#$%^&*()_+\-=[\]{}|;:,.<>?/~`"'\\]/;

interface Rule {
  label: string;
  test: (pw: string) => boolean;
}

const RULES: Rule[] = [
  { label: "At least 8 characters", test: (pw) => pw.length >= 8 },
  { label: "An uppercase letter (A-Z)", test: (pw) => /[A-Z]/.test(pw) },
  { label: "A lowercase letter (a-z)", test: (pw) => /[a-z]/.test(pw) },
  { label: "A number (0-9)", test: (pw) => /[0-9]/.test(pw) },
  { label: "A special character (!@#$...)", test: (pw) => SPECIAL_CHARS_RE.test(pw) },
];

function strengthFor(password: string): { label: string; passedCount: number; level: 0 | 1 | 2 } {
  const passedCount = RULES.filter((r) => r.test(password)).length;
  if (passedCount <= 2) return { label: "Weak", passedCount, level: 0 };
  if (passedCount <= 4) return { label: "Neutral", passedCount, level: 1 };
  return { label: "Strong", passedCount, level: 2 };
}

export default function PasswordStrengthMeter({ password }: { password: string }) {
  if (!password) return null;

  const { label, level } = strengthFor(password);
  const levelClass = ["weak", "neutral", "strong"][level];

  return (
    <div className="password-strength">
      <div className="strength-bar-track">
        {[0, 1, 2].map((segment) => (
          <div key={segment} className={`strength-bar-segment ${segment <= level ? levelClass : ""}`} />
        ))}
      </div>
      <span className={`strength-label strength-${levelClass}`}>{label}</span>

      <ul className="password-rules">
        {RULES.map((rule) => {
          const passed = rule.test(password);
          return (
            <li key={rule.label} className={passed ? "rule-passed" : "rule-pending"}>
              {passed ? "✓" : "○"} {rule.label}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
