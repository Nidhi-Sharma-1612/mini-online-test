export const ROLES = ['student', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export const OPTIONS_PER_QUESTION = 4;

export * from './auth.js';
