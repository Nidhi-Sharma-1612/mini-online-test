import { z } from 'zod';
import type { Role } from './constants.js';

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address').max(254));

export const signupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(60, 'Name must be at most 60 characters'),
  email,
  // bcrypt only uses the first 72 bytes of a password, so cap it there.
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password must be at most 72 characters')
    .regex(/[A-Za-z]/, 'Password must contain a letter')
    .regex(/\d/, 'Password must contain a number'),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required').max(72),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

/** The only user shape that ever leaves the server. */
export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}
