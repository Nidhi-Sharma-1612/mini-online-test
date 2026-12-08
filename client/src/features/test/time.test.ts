import { describe, expect, it } from 'vitest';
import { formatClock, formatDuration } from './time';

describe('time formatting', () => {
  it.each([
    [600_000, '10:00'],
    [65_000, '01:05'],
    [59_001, '01:00'], // rounds up: never shows less time than is left
    [500, '00:01'],
    [0, '00:00'],
    [-5_000, '00:00'],
  ])('formatClock(%i) = %s', (ms, expected) => {
    expect(formatClock(ms)).toBe(expected);
  });

  it.each([
    [40, '40 sec'],
    [120, '2 min'],
    [125, '2 min 5 sec'],
  ])('formatDuration(%i) = %s', (sec, expected) => {
    expect(formatDuration(sec)).toBe(expected);
  });
});
