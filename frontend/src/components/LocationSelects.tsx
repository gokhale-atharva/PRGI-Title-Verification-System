import { useEffect, useState } from "react";
import { getDistricts } from "../api/client";
import { INDIAN_STATES } from "../data/indianStates";

interface StateSelectProps {
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}

export function StateSelect({ value, onChange, required = false }: StateSelectProps) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} required={required}>
      <option value="">Select a state</option>
      {INDIAN_STATES.map((s) => (
        <option key={s} value={s}>
          {s}
        </option>
      ))}
    </select>
  );
}

interface DistrictSelectProps {
  state: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}

export function DistrictSelect({ state, value, onChange, required = false }: DistrictSelectProps) {
  const [districts, setDistricts] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!state) {
      setDistricts([]);
      return;
    }
    setLoading(true);
    getDistricts(state)
      .then(setDistricts)
      .catch(() => setDistricts([]))
      .finally(() => setLoading(false));
  }, [state]);

  const placeholder = !state
    ? "Select a state first"
    : loading
      ? "Loading districts..."
      : districts.length === 0
        ? "No districts on record for this state"
        : "Select a district";

  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} disabled={!state || loading} required={required}>
      <option value="">{placeholder}</option>
      {districts.map((d) => (
        <option key={d} value={d}>
          {d}
        </option>
      ))}
    </select>
  );
}
