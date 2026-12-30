import React from "react";
import { getGradientColor } from "./grading-bar";

type ScoreGaugeProps = {
  /** 0-100, as ratings are stored; the label shows it out of 5 */
  value: number;
  width?: number;
  /** unfilled part of the arc */
  trackColor?: string;
  /** grey arc and rating, for a default that isn't an actual score */
  muted?: boolean;
};

const MUTED_ARC_COLOR = "#a6a6a6";
const MUTED_TEXT_COLOR = "#8c8c8c";

// Semi circle filled to the score's percentage (GradientBar's color scale),
// arching over the rating out of 5. The rating takes the parent's text color.
const ScoreGauge: React.FC<ScoreGaugeProps> = ({
  value,
  width = 34,
  trackColor = "rgba(0, 0, 0, 0.12)",
  muted = false,
}) => {
  const percent = Math.max(0, Math.min(100, value));
  const rating = (Math.round(percent / 2) / 10).toFixed(1);
  const arc = {
    d: "M 3 18 A 15 15 0 0 1 33 18",
    fill: "none",
    strokeWidth: 4,
    strokeLinecap: "round" as const,
    // lets the dash below be given directly as a percentage
    pathLength: 100,
  };

  return (
    <svg
      width={width}
      height={(width * 21) / 36}
      viewBox="0 0 36 21"
      role="img"
      aria-label={
        muted ? `Not rated, counted as ${rating} out of 5` : `Score ${rating} out of 5`
      }
      style={{ flexShrink: 0, display: "block" }}
    >
      <path {...arc} stroke={trackColor} />
      {percent > 0 ? (
        <path
          {...arc}
          stroke={muted ? MUTED_ARC_COLOR : getGradientColor(percent)}
          strokeDasharray={`${percent} 200`}
        />
      ) : null}
      <text
        x={18}
        y={19}
        textAnchor="middle"
        fontSize={11.5}
        fontWeight={600}
        fill={muted ? MUTED_TEXT_COLOR : "currentColor"}
      >
        {rating}
      </text>
    </svg>
  );
};

export default ScoreGauge;
