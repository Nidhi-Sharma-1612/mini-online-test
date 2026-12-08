import { Icon } from '../../components/Icon';
import { formatClock } from './time';

const ANNOUNCE_AT_SEC = [300, 60, 30];

/**
 * Visible mm:ss clock. Screen readers are told the time only at a few
 * milestones (5 min, 1 min, 30 sec), not every second.
 */
export function Timer({ remainingMs }: { remainingMs: number }) {
  const sec = Math.ceil(remainingMs / 1000);
  const tone = sec <= 30 ? 'timer--danger' : sec <= 60 ? 'timer--warning' : '';
  const milestone = ANNOUNCE_AT_SEC.find((m) => sec <= m && sec > m - 5);
  const announcement =
    sec === 0
      ? 'Time is up'
      : milestone
        ? `${milestone >= 60 ? `${milestone / 60} minute${milestone > 60 ? 's' : ''}` : `${milestone} seconds`} left`
        : '';

  return (
    <div className={`timer ${tone}`}>
      <Icon name="clock" size={22} className="timer__icon" />
      <span className="timer__label">Time left</span>
      <span
        className="timer__value"
        role="timer"
        aria-label={`Time left ${formatClock(remainingMs)}`}
      >
        {formatClock(remainingMs)}
      </span>
      <span className="visually-hidden" aria-live="assertive">
        {announcement}
      </span>
    </div>
  );
}
