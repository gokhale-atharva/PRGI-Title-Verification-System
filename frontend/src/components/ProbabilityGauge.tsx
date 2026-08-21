interface Props {
  probability: number;
  threshold: number;
}

const SIZE = 300;
const CENTER = SIZE / 2;
const RADIUS = 115;
const STROKE_WIDTH = 22;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

// The dial covers 270 degrees with a 90-degree gap centered at the bottom (classic speedometer
// shape). Rotating the base circle by 135deg shifts its default dash-start (3 o'clock) so the
// visible arc runs from bottom-left, up over the top, to bottom-right.
const ARC_FRACTION = 0.75;
const ARC_ROTATION = 135;

/** Angle (degrees, 0=3 o'clock, clockwise-positive) for a given percent-of-scale position along
 * the 270-degree dial: 0% is bottom-left (135deg), 100% is bottom-right (405deg/45deg). */
function angleForPercent(percent: number): number {
  return ARC_ROTATION + (percent / 100) * 270;
}

function pointAt(angleDeg: number, radius: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: CENTER + radius * Math.cos(rad), y: CENTER + radius * Math.sin(rad) };
}

export default function ProbabilityGauge({ probability, threshold }: Props) {
  const clamped = Math.max(0, Math.min(100, probability));
  const accepted = clamped >= threshold;

  const needleAngle = angleForPercent(clamped);
  const needleTip = pointAt(needleAngle, RADIUS - STROKE_WIDTH / 2 - 10);
  const thresholdAngle = angleForPercent(threshold);
  const needleColor = accepted ? "var(--success)" : "var(--danger)";

  const scalePoints = [
    { value: 0, label: "0%" },
    { value: threshold, label: `${Math.round(threshold)}%` },
    { value: 100, label: "100%" },
  ];

  return (
    <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} className="probability-gauge">
      <defs>
        <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#d1554a" />
          <stop offset="50%" stopColor="#d99a2b" />
          <stop offset="100%" stopColor="#379462" />
        </linearGradient>
      </defs>

      {/* Static full-scale dial face, always fully drawn -- the needle (not this ring) shows the
          current value, same as a real speedometer's face never changes. */}
      <circle
        cx={CENTER}
        cy={CENTER}
        r={RADIUS}
        fill="none"
        stroke="url(#gaugeGradient)"
        strokeWidth={STROKE_WIDTH}
        strokeLinecap="round"
        strokeDasharray={`${CIRCUMFERENCE * ARC_FRACTION} ${CIRCUMFERENCE}`}
        transform={`rotate(${ARC_ROTATION} ${CENTER} ${CENTER})`}
      />

      {scalePoints.map((s) => {
        const p = pointAt(angleForPercent(s.value), RADIUS + STROKE_WIDTH / 2 + 18);
        return (
          <text key={s.value} x={p.x} y={p.y} textAnchor="middle" dominantBaseline="middle" className="gauge-scale-label">
            {s.label}
          </text>
        );
      })}

      <g transform={`rotate(${thresholdAngle} ${CENTER} ${CENTER})`}>
        <line
          x1={CENTER + RADIUS - STROKE_WIDTH / 2 - 5}
          y1={CENTER}
          x2={CENTER + RADIUS + STROKE_WIDTH / 2 + 7}
          y2={CENTER}
          stroke="var(--text)"
          strokeWidth={4}
          strokeLinecap="round"
        />
      </g>

      <line x1={CENTER} y1={CENTER} x2={needleTip.x} y2={needleTip.y} stroke={needleColor} strokeWidth={6} strokeLinecap="round" />
      <circle cx={CENTER} cy={CENTER} r={11} fill={needleColor} stroke="var(--bg-elevated)" strokeWidth={3} />

      <text x={CENTER} y={CENTER + RADIUS * 0.55} textAnchor="middle" className="gauge-value-text">
        {clamped.toFixed(1)}%
      </text>
      <text x={CENTER} y={CENTER + RADIUS * 0.55 + 22} textAnchor="middle" className="gauge-label-text">
        Verification Probability
      </text>
    </svg>
  );
}
