import type { ReactNode } from 'react';
import { Icon, type IconName } from '../../components/Icon';

const HIGHLIGHTS: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'clock',
    title: '10-minute timed test',
    text: 'The timer keeps running even if you refresh.',
  },
  { icon: 'save', title: 'Answers saved instantly', text: 'Pick up exactly where you left off.' },
  {
    icon: 'chart',
    title: 'Detailed results',
    text: 'See every correct answer and track your progress.',
  },
];

/** Two-column auth layout: a brand panel on wide screens, just the form on phones. */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="auth-shell">
      <aside className="auth-hero" aria-hidden="true">
        <p className="auth-hero__eyebrow">Online assessment</p>
        <p className="auth-hero__title">Test your knowledge in 10 focused minutes.</p>
        <ul className="auth-hero__list">
          {HIGHLIGHTS.map((h) => (
            <li key={h.title}>
              <span className="auth-hero__icon">
                <Icon name={h.icon} />
              </span>
              <span>
                <strong>{h.title}</strong>
                <span className="auth-hero__text">{h.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </aside>
      <section className="card auth-card">{children}</section>
    </div>
  );
}
