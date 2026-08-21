import ProbabilityGauge from "../components/ProbabilityGauge";
import type { MatchedTitle, TitleSubmission, VerificationResult } from "../types";
import { formatDate, formatDateTime } from "../utils/formatDate";
import RegistrationGuide, { PRESS_SEWA_PORTAL_URL } from "./RegistrationGuide";

interface Props {
  submission: TitleSubmission;
  result: VerificationResult;
  onResubmit: (submission: TitleSubmission) => void;
}

function pct(x: number): string {
  return `${x.toFixed(1)}%`;
}

function dateCell(m: MatchedTitle): string {
  if (m.registration_date) return formatDate(m.registration_date);
  if (m.submitted_at) return `Submitted ${formatDateTime(m.submitted_at)}`;
  return "-";
}

export default function Results({ submission, result, onResubmit }: Props) {
  const accepted = result.verdict === "accepted";

  return (
    <div className="results">
      <h1>Verification Result</h1>

      <div className={`verdict-card ${accepted ? "accepted" : "rejected"}`}>
        <div className="verdict-label">{accepted ? "Provisionally Accepted" : "Rejected"}</div>
        <div className="submitted-title">&ldquo;{result.submitted_title}&rdquo;</div>
        <div className="gauge-wrapper">
          <ProbabilityGauge probability={result.verification_probability} threshold={result.threshold} />
        </div>
        <div className="max-similarity">
          Highest similarity to an existing title: {pct(result.max_similarity_percent)}
        </div>
      </div>

      {result.rule_violations.length > 0 && (
        <section className="violations">
          <h2>Guideline Violations</h2>
          <ul>
            {result.rule_violations.map((v, i) => (
              <li key={i}>
                <strong>{v.rule.replace(/_/g, " ")}:</strong> {v.reason}
              </li>
            ))}
          </ul>
        </section>
      )}

      {result.top_matches.length > 0 && (
        <section className="matches">
          <h2>Closest Existing Titles</h2>
          <table className="matches-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Status</th>
                <th>Language</th>
                <th>Periodicity</th>
                <th>Date</th>
                <th>Phonetic</th>
                <th>Edit Dist.</th>
                <th>Token Overlap</th>
                <th>Semantic</th>
                <th>Combined</th>
              </tr>
            </thead>
            <tbody>
              {result.top_matches.map((m, i) => (
                <tr key={i}>
                  <td>{m.title}</td>
                  <td>
                    <span className={`status-pill status-${m.status}`}>{m.status}</span>
                  </td>
                  <td>{m.language ?? "-"}</td>
                  <td>{m.periodicity ?? "-"}</td>
                  <td className="date-cell">{dateCell(m)}</td>
                  <td>{pct(m.scores.phonetic * 100)}</td>
                  <td>{pct(m.scores.edit_distance * 100)}</td>
                  <td>{pct(m.scores.token_overlap * 100)}</td>
                  <td>{pct(m.scores.semantic * 100)}</td>
                  <td>
                    <strong>{pct(m.scores.combined * 100)}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <div className="actions-row">
        <button className="resubmit-button" onClick={() => onResubmit(submission)}>
          Modify &amp; Resubmit
        </button>

        <RegistrationGuide />

        {accepted && (
          <a
            className="portal-link-button"
            href={PRESS_SEWA_PORTAL_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            Go to PRGI Registration Portal ↗
          </a>
        )}
      </div>

      {!accepted && (
        <p className="portal-hint">
          Fix the issues above before applying — PRGI's registrar makes the final call, but a title
          this close to an existing one is unlikely to pass their review either.
        </p>
      )}
    </div>
  );
}
