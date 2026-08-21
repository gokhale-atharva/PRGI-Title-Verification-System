import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getMyTitles } from "../api/client";
import type { MyTitle } from "../types";
import { formatDate, formatDateTime } from "../utils/formatDate";

function dateCell(t: MyTitle): string {
  if (t.registration_date) return formatDate(t.registration_date);
  return formatDateTime(t.created_at);
}

export default function MyApplications() {
  const [titles, setTitles] = useState<MyTitle[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getMyTitles()
      .then(setTitles)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load"));
  }, []);

  return (
    <div className="results">
      <h1>My Applications</h1>

      {error && <div className="error-banner">{error}</div>}

      {titles && titles.length === 0 && (
        <p className="subtitle">
          No applications yet. <Link to="/submit">Submit a title</Link> to get started.
        </p>
      )}

      {titles && titles.length > 0 && (
        <div className="stat-tiles">
          <div className="stat-tile">
            <span className="stat-tile-label">Total</span>
            <span className="stat-tile-value">{titles.length}</span>
          </div>
          <div className="stat-tile pending">
            <span className="stat-tile-label">Pending</span>
            <span className="stat-tile-value">{titles.filter((t) => t.status === "pending").length}</span>
          </div>
          <div className="stat-tile registered">
            <span className="stat-tile-label">Registered</span>
            <span className="stat-tile-value">{titles.filter((t) => t.status === "registered").length}</span>
          </div>
          <div className="stat-tile rejected">
            <span className="stat-tile-label">Rejected</span>
            <span className="stat-tile-value">{titles.filter((t) => t.status === "rejected").length}</span>
          </div>
        </div>
      )}

      {titles && titles.length > 0 && (
        <section className="matches">
          <table>
            <thead>
              <tr>
                <th>Title</th>
                <th>Status</th>
                <th>Language</th>
                <th>Periodicity</th>
                <th>Submitted</th>
              </tr>
            </thead>
            <tbody>
              {titles.map((t) => (
                <tr key={t.id}>
                  <td>{t.title}</td>
                  <td>
                    <span className={`status-pill status-${t.status}`}>{t.status}</span>
                  </td>
                  <td>{t.language ?? "-"}</td>
                  <td>{t.periodicity ?? "-"}</td>
                  <td className="date-cell">{dateCell(t)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
