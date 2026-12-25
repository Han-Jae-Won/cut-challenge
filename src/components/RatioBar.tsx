import React from 'react';
import { formatPct } from '../game/score';

interface RatioBarProps {
  targetLeftPct: number;
  actualLeftPct: number;
}

/**
 * Compact horizontal bar comparing target cut line vs actual cut position.
 */
export const RatioBar: React.FC<RatioBarProps> = ({
  targetLeftPct,
  actualLeftPct,
}) => {
  const clampedTarget = Math.max(0, Math.min(100, targetLeftPct));
  const clampedActual = Math.max(0, Math.min(100, actualLeftPct));
  const diff = actualLeftPct - targetLeftPct;
  const diffLabel =
    Math.abs(diff) < 0.05
      ? '정확히 일치!'
      : diff < 0
        ? `왼쪽으로 ${Math.abs(diff).toFixed(1)}%p`
        : `오른쪽으로 ${Math.abs(diff).toFixed(1)}%p`;

  return (
    <div className="ratio-compare-wrap" aria-label={`목표 ${targetLeftPct}% 대 실제 ${formatPct(actualLeftPct)}`}>
      <div className="ratio-compare-track">
        <div
          className="ratio-compare-fill"
          style={{ width: `${clampedActual}%` }}
        />
        <div
          className="ratio-compare-marker target"
          style={{ left: `${clampedTarget}%` }}
          title={`목표 ${clampedTarget}%`}
        />
        <div
          className="ratio-compare-marker actual"
          style={{ left: `${clampedActual}%` }}
          title={`실제 ${formatPct(actualLeftPct)}`}
        />
      </div>
      <div className="ratio-compare-legend">
        <span>목표 {clampedTarget}%</span>
        <span className="ratio-compare-diff">{diffLabel}</span>
        <span>실제 {formatPct(actualLeftPct)}</span>
      </div>
    </div>
  );
};
