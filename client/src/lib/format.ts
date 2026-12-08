const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));

export const percent = (score: number, total: number) =>
  total === 0 ? 0 : Math.round((score / total) * 100);
