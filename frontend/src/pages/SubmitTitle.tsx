import { useState, type FormEvent } from "react";
import { verifyTitle } from "../api/client";
import { DistrictSelect, StateSelect } from "../components/LocationSelects";
import { useAuth } from "../context/AuthContext";
import type { TitleSubmission, VerificationResult } from "../types";

interface Props {
  initial?: TitleSubmission;
  onVerified: (submission: TitleSubmission, result: VerificationResult) => void;
}

const OTHER = "__other__";

const LANGUAGE_SUGGESTIONS = [
  "English",
  "Hindi",
  "Marathi",
  "Telugu",
  "Gujarati",
  "Kannada",
  "Urdu",
  "Tamil",
  "Bengali",
  "Oriya",
  "Malayalam",
  "Punjabi",
];

// Every name here is a language that real PRGI-registered titles are recorded in (checked against
// the loaded database) -- not a guessed list, so picking "Other" still only offers real languages.
const LANGUAGE_OTHER_SUGGESTIONS = [
  "Assamese",
  "Nepali",
  "Sanskrit",
  "Sindhi",
  "Manipuri",
  "Konkani",
  "Rajasthani",
  "Garhwali",
  "Bhojpuri",
  "Odia",
  "Maithili",
  "Santhali",
  "Kashmiri",
  "Chhattisgarhi",
  "Khasi",
  "Mizo",
  "Avadhi",
  "Bodo",
  "Kokborok",
  "Adi",
  "Garo",
  "Gojri",
  "Gorkhali",
  "Karbi",
  "Koshli",
  "Kudmali",
  "Kuki",
  "Kumauni",
  "Marwari",
  "Nagamese",
  "Nagpuri",
  "Rajbanshi",
  "Tripuri",
  "Tulu",
];

const PERIODICITY_SUGGESTIONS = [
  "Daily",
  "Weekly",
  "Fortnightly",
  "Monthly",
  "Quarterly",
  "Bimonthly (Once in two months)",
  "Half Yearly",
  "Annual",
];

// Real periodicity phrasings PRGI has actually used (also recognized by the backend's own
// canonicalization table), not invented options.
const PERIODICITY_OTHER_SUGGESTIONS = [
  "Daily Evening",
  "Daily (Monday To Saturday)",
  "Daily (Monday To Friday)",
  "Daily (Sunday To Friday)",
  "Weekly (Monday To Friday)",
  "Twice a Week",
  "Thrice a Week",
  "Four Monthly",
  "Thrice In a Month",
  "Ten Days In A Month",
  "Bi-Annual",
  "Thrice In a Year",
  "Once In 19 Days",
];

export default function SubmitTitle({ initial, onVerified }: Props) {
  const { user } = useAuth();
  const [form, setForm] = useState<TitleSubmission>(
    initial ?? {
      title: "",
      language: "",
      periodicity: "",
      owner: user?.full_name ?? "",
      publisher: user?.organization ?? "",
      publication_state: user?.default_publication_state ?? "",
      publication_district: user?.default_publication_district ?? "",
    }
  );
  const [languageOther, setLanguageOther] = useState(
    () => !!initial?.language && !LANGUAGE_SUGGESTIONS.includes(initial.language)
  );
  const [periodicityOther, setPeriodicityOther] = useState(
    () => !!initial?.periodicity && !PERIODICITY_SUGGESTIONS.includes(initial.periodicity)
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update<K extends keyof TitleSubmission>(key: K, value: TitleSubmission[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handleLanguagePick(value: string) {
    if (value === OTHER) {
      setLanguageOther(true);
      update("language", "");
    } else {
      setLanguageOther(false);
      update("language", value);
    }
  }

  function handlePeriodicityPick(value: string) {
    if (value === OTHER) {
      setPeriodicityOther(true);
      update("periodicity", "");
    } else {
      setPeriodicityOther(false);
      update("periodicity", value);
    }
  }

  function handleStateChange(state: string) {
    // District options depend on the state, so a state change invalidates whatever district was
    // picked -- clearing it also enforces "no district without a state" for state changes made
    // after a district was already selected.
    setForm((f) => ({ ...f, publication_state: state, publication_district: "" }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const result = await verifyTitle(form);
      onVerified(form, result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="submit-form" onSubmit={handleSubmit}>
      <div className="hero-badge">✦ AI-Powered Title Pre-Screening</div>
      <h1 className="hero-heading">PRGI Title Verification</h1>
      <p className="subtitle hero-subtitle">
        Check a new periodical title for similarity with the {"~133,000"} titles already registered.
      </p>

      <label>
        Title *
        <input
          type="text"
          value={form.title}
          onChange={(e) => update("title", e.target.value)}
          placeholder="e.g. Daily Voice of India"
          required
          autoFocus
        />
      </label>

      <div className="form-row">
        <label>
          Language *
          <select value={languageOther ? OTHER : form.language} onChange={(e) => handleLanguagePick(e.target.value)} required>
            <option value="">Select a language</option>
            {LANGUAGE_SUGGESTIONS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
            <option value={OTHER}>Other</option>
          </select>
        </label>

        <label>
          Periodicity *
          <select
            value={periodicityOther ? OTHER : form.periodicity}
            onChange={(e) => handlePeriodicityPick(e.target.value)}
            required
          >
            <option value="">Select a periodicity</option>
            {PERIODICITY_SUGGESTIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
            <option value={OTHER}>Other</option>
          </select>
        </label>
      </div>

      {(languageOther || periodicityOther) && (
        <div className="form-row">
          {languageOther && (
            <label>
              Specify Language *
              <select value={form.language} onChange={(e) => update("language", e.target.value)} required>
                <option value="">Select a language</option>
                {LANGUAGE_OTHER_SUGGESTIONS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
          )}
          {periodicityOther && (
            <label>
              Specify Periodicity *
              <select value={form.periodicity} onChange={(e) => update("periodicity", e.target.value)} required>
                <option value="">Select a periodicity</option>
                {PERIODICITY_OTHER_SUGGESTIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      <div className="form-row">
        <label>
          Owner
          <input type="text" value={form.owner} onChange={(e) => update("owner", e.target.value)} />
        </label>
        <label>
          Publisher
          <input type="text" value={form.publisher} onChange={(e) => update("publisher", e.target.value)} />
        </label>
      </div>

      <div className="form-row">
        <label>
          Publication State
          <StateSelect value={form.publication_state ?? ""} onChange={handleStateChange} />
        </label>
        <label>
          Publication District
          <DistrictSelect
            state={form.publication_state ?? ""}
            value={form.publication_district ?? ""}
            onChange={(d) => update("publication_district", d)}
          />
        </label>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <button type="submit" disabled={loading}>
        {loading ? "Checking against database..." : "Verify Title"}
      </button>
    </form>
  );
}
