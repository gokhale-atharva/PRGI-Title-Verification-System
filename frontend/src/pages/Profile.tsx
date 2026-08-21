import { useState, type FormEvent } from "react";
import { DistrictSelect, StateSelect } from "../components/LocationSelects";
import { useAuth } from "../context/AuthContext";
import type { UserProfileUpdate } from "../types";

export default function Profile() {
  const { user, updateProfile } = useAuth();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<UserProfileUpdate>({
    full_name: user?.full_name ?? "",
    organization: user?.organization ?? "",
    phone: user?.phone ?? "",
    default_publication_state: user?.default_publication_state ?? "",
    default_publication_district: user?.default_publication_district ?? "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  function update<K extends keyof UserProfileUpdate>(key: K, value: UserProfileUpdate[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handleStateChange(state: string) {
    setForm((f) => ({ ...f, default_publication_state: state, default_publication_district: "" }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await updateProfile(form);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setLoading(false);
    }
  }

  if (!editing) {
    return (
      <div className="submit-form">
        <h1>Profile</h1>
        <div className="profile-field">
          <span className="profile-label">Email</span>
          <span>{user.email}</span>
        </div>
        <div className="profile-field">
          <span className="profile-label">Full Name</span>
          <span>{user.full_name || "—"}</span>
        </div>
        <div className="profile-field">
          <span className="profile-label">Organization / Publisher</span>
          <span>{user.organization || "—"}</span>
        </div>
        <div className="profile-field">
          <span className="profile-label">Phone</span>
          <span>{user.phone || "—"}</span>
        </div>
        <div className="profile-field">
          <span className="profile-label">Default Publication State</span>
          <span>{user.default_publication_state || "—"}</span>
        </div>
        <div className="profile-field">
          <span className="profile-label">Default Publication District</span>
          <span>{user.default_publication_district || "—"}</span>
        </div>
        <button type="button" onClick={() => setEditing(true)}>
          Edit Profile
        </button>
      </div>
    );
  }

  return (
    <form className="submit-form" onSubmit={handleSubmit}>
      <h1>Edit Profile</h1>

      <div className="form-row">
        <label>
          Full Name
          <input type="text" value={form.full_name} onChange={(e) => update("full_name", e.target.value)} />
        </label>
        <label>
          Organization / Publisher
          <input type="text" value={form.organization} onChange={(e) => update("organization", e.target.value)} />
        </label>
      </div>

      <label>
        Phone
        <input type="tel" value={form.phone} onChange={(e) => update("phone", e.target.value)} />
      </label>

      <div className="form-row">
        <label>
          Default Publication State
          <StateSelect value={form.default_publication_state ?? ""} onChange={handleStateChange} />
        </label>
        <label>
          Default Publication District
          <DistrictSelect
            state={form.default_publication_state ?? ""}
            value={form.default_publication_district ?? ""}
            onChange={(d) => update("default_publication_district", d)}
          />
        </label>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="actions-row">
        <button type="submit" disabled={loading}>
          {loading ? "Saving..." : "Save"}
        </button>
        <button type="button" className="secondary-button" onClick={() => setEditing(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
