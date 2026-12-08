import type { Role } from '@mot/shared';

/** Where each role lands after logging in: students take tests, admins manage questions. */
export const homeFor = (role: Role) => (role === 'admin' ? '/admin/questions' : '/');
