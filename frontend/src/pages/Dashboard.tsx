import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getMyTitles } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { MyTitle } from "../types";

export default function Dashboard() {
  const { user } = useAuth();
  const [titles, setTitles] = useState<MyTitle[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getMyTitles()
      .then(setTitles)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load"));
  }, []);

  const total = titles?.length ?? 0;
  const registered = titles?.filter((t) => t.status === "registered").length ?? 0;
  const pending = titles?.filter((t) => t.status === "pending").length ?? 0;
  const rejected = titles?.filter((t) => t.status === "rejected").length ?? 0;
  const registrationProgress = total > 0 ? Math.round((registered / total) * 100) : 0;

  return (
    <div className="results">
      <h1>Dashboard</h1>
      <p className="subtitle">Welcome back{user?.full_name ? `, ${user.full_name}` : ""}.</p>

      {error && <div className="error-banner">{error}</div>}

      <div className="dashboard-badges">
        <span className="badge-pill live">● Live</span>
        <span className="badge-pill">AI Powered</span>
        <span className="badge-pill">133K+ Title Database</span>
      </div>

      <div className="dashboard-card">
        <div className="dashboard-card-header">
          <span className="dashboard-card-icon">◆</span>
          <div>
            <div className="dashboard-card-title">Your Verification Overview</div>
            <div className="dashboard-card-subtitle">Track your submissions from pre-screening to official registration</div>
          </div>
        </div>

        <div className="dashboard-progress-row">
          <span className="dashboard-progress-label">Registration Progress</span>
          <span className="dashboard-progress-percent">{registrationProgress}%</span>
        </div>
        <div className="dashboard-progress-track">
          <div className="dashboard-progress-fill" style={{ width: `${registrationProgress}%` }} />
        </div>

        <div className="dashboard-stats-grid">
          <div className="dashboard-stat">
            <span className="dashboard-stat-value">{total}</span>
            <span className="dashboard-stat-label">Total Submitted</span>
          </div>
          <div className="dashboard-stat pending">
            <span className="dashboard-stat-value">{pending}</span>
            <span className="dashboard-stat-label">Pending Review</span>
          </div>
          <div className="dashboard-stat registered">
            <span className="dashboard-stat-value">{registered}</span>
            <span className="dashboard-stat-label">Registered</span>
          </div>
          <div className="dashboard-stat rejected">
            <span className="dashboard-stat-value">{rejected}</span>
            <span className="dashboard-stat-label">Rejected</span>
          </div>
        </div>
      </div>

      <div className="actions-row">
        <Link to="/submit" className="button-link">
          Submit a New Title
        </Link>
        <Link to="/my-applications" className="button-link secondary-button">
          View All Applications
        </Link>
      </div>
    </div>
  );
}
