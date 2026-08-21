import { useEffect, useState } from "react";
import { approveTitle, getPendingTitles, rejectTitle } from "../api/client";
import type { PendingTitle } from "../types";
import { formatDateTime } from "../utils/formatDate";

export default function Admin() {
  const [titles, setTitles] = useState<PendingTitle[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    load();
  }, []);

  function load() {
    getPendingTitles()
      .then(setTitles)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load"));
  }

  async function handleDecision(id: number, decide: (id: number) => Promise<{ id: number; status: string }>) {
    setBusyId(id);
    setError(null);
    try {
      await decide(id);
      setTitles((prev) => (prev ? prev.filter((t) => t.id !== id) : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="results">
      <h1>Admin Review</h1>
      <p className="subtitle">Pending title submissions awaiting a registrar decision.</p>

      {error && <div className="error-banner">{error}</div>}

      {titles && titles.length === 0 && <p className="subtitle">No pending submissions right now.</p>}

      {titles && titles.length > 0 && (
        <section className="matches">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Submitter</th>
                <th>Language</th>
                <th>Periodicity</th>
                <th>Location</th>
                <th>Submitted</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {titles.map((t) => (
                <tr key={t.id}>
                  <td>{t.title}</td>
                  <td>{t.submitter_email ?? "-"}</td>
                  <td>{t.language ?? "-"}</td>
                  <td>{t.periodicity ?? "-"}</td>
                  <td>
                    {[t.publication_district, t.publication_state].filter(Boolean).join(", ") || "-"}
                  </td>
                  <td className="date-cell">{formatDateTime(t.created_at)}</td>
                  <td>
                    <div className="admin-actions">
                      <button
                        type="button"
                        className="approve-button"
                        disabled={busyId === t.id}
                        onClick={() => handleDecision(t.id, approveTitle)}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="reject-button"
                        disabled={busyId === t.id}
                        onClick={() => handleDecision(t.id, rejectTitle)}
                      >
                        Reject
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
