interface Props {
  answers: (number | null)[];
  current: number;
  onSelect: (index: number) => void;
}

/** Grid of question numbers showing which are answered, unanswered and current. */
export function QuestionPalette({ answers, current, onSelect }: Props) {
  return (
    <div>
      <ol className="palette" aria-label="Questions">
        {answers.map((answer, i) => {
          const answered = answer !== null;
          const isCurrent = i === current;
          const classes = [
            'palette__item',
            answered ? 'palette__item--answered' : 'palette__item--unanswered',
            isCurrent && 'palette__item--current',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <li key={i}>
              <button
                type="button"
                className={classes}
                onClick={() => onSelect(i)}
                aria-current={isCurrent ? 'step' : undefined}
                aria-label={`Question ${i + 1}, ${answered ? 'answered' : 'not answered'}`}
              >
                {i + 1}
                {answered && (
                  <span aria-hidden="true" className="palette__check">
                    ✓
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>
      <ul className="palette-legend" aria-hidden="true">
        <li>
          <span className="swatch swatch--answered">✓</span> Answered
        </li>
        <li>
          <span className="swatch swatch--unanswered" /> Not answered
        </li>
        <li>
          <span className="swatch swatch--current" /> Current
        </li>
      </ul>
    </div>
  );
}
