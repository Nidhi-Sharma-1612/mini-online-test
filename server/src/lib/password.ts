import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, env.BCRYPT_ROUNDS);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

/**
 * A real bcrypt hash of a random string. Comparing against it when the email
 * doesn't exist makes "unknown email" take as long as "wrong password", so
 * response timing can't be used to discover which emails are registered.
 */
export const DUMMY_HASH = bcrypt.hashSync('timing-attack-dummy-password', env.BCRYPT_ROUNDS);
