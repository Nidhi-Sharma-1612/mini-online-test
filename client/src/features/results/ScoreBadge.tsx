import type { CSSProperties } from 'react';
import { percent } from '../../lib/format';

/** Circular score indicator. The number is the real content; the ring is decoration. */
export function ScoreBadge({
  score,
  total,
  size = 'lg',
}: {
  score: number;
  total: number;
  size?: 'lg' | 'sm';
}) {
  const pct = percent(score, total);
  const tone = pct >= 70 ? 'good' : pct >= 40 ? 'ok' : 'low';
  return (
    <div
      className={`score-badge score-badge--${size} score-badge--${tone}`}
      style={{ '--pct': `${pct}%` } as CSSProperties}
    >
      <div className="score-badge__inner">
        <span className="score-badge__value">
          {score}/{total}
        </span>
        {size === 'lg' && <span className="score-badge__pct">{pct}%</span>}
      </div>
    </div>
  );
}
