import { useState } from "react";

const PRESS_SEWA_PORTAL_URL = "https://presssewa.prgi.gov.in/#/";

const STEPS = [
  {
    title: "Pre-check the title",
    detail: "Already done here — confirm the title isn't already registered and isn't too similar to an existing one.",
  },
  {
    title: "Fill out the online application",
    detail: `Complete the title verification / registration application on PRGI's Press Sewa Portal.`,
  },
  {
    title: "Get it authenticated",
    detail: "Print the application and have it authenticated by your District Magistrate or the relevant licensing authority.",
  },
  {
    title: "Authority forwards it to PRGI",
    detail: "The District Magistrate sends the authenticated application to PRGI directly — applications sent by publishers themselves are not accepted.",
  },
  {
    title: "PRGI review",
    detail: "PRGI typically decides within 30 working days; you may be asked to clarify discrepancies within that window.",
  },
  {
    title: "Formal registration",
    detail: "Once the title is verified, apply for formal registration within 180 days — otherwise it's released back for other applicants.",
  },
];

export default function RegistrationGuide() {
  const [open, setOpen] = useState(false);

  return (
    <div className="registration-guide">
      <button type="button" className="secondary-button" onClick={() => setOpen((o) => !o)}>
        {open ? "Hide Registration Steps" : "How to Register on PRGI"}
      </button>

      {open && (
        <div className="steps-panel">
          <ol>
            {STEPS.map((s) => (
              <li key={s.title}>
                <strong>{s.title}</strong>
                <p>{s.detail}</p>
              </li>
            ))}
          </ol>
          <p className="steps-source">
            Summarized from PRGI's published registration process at{" "}
            <a href="https://prgi.gov.in/step-1-title-verification" target="_blank" rel="noopener noreferrer">
              prgi.gov.in
            </a>
            . Confirm current requirements on the official site before applying.
          </p>
        </div>
      )}
    </div>
  );
}

export { PRESS_SEWA_PORTAL_URL };
