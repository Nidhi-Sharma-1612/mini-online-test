import type { LoginInput, PublicUser, SignupInput } from '@mot/shared';
import { AppError } from '../../lib/AppError.js';
import { DUMMY_HASH, hashPassword, verifyPassword } from '../../lib/password.js';
import { User, type UserDoc } from '../../models/User.js';

export function toPublicUser(user: UserDoc): PublicUser {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

export async function signup(input: SignupInput): Promise<PublicUser> {
  if (await User.exists({ email: input.email })) {
    throw AppError.conflict('An account with this email already exists');
  }
  // Role is never taken from the request: everyone who signs up is a student.
  // (A race between two identical signups is still caught by the unique index.)
  const user = await User.create({
    name: input.name,
    email: input.email,
    passwordHash: await hashPassword(input.password),
    role: 'student',
  });
  return toPublicUser(user);
}

export async function login(input: LoginInput): Promise<PublicUser> {
  const user = await User.findOne({ email: input.email }).select('+passwordHash');
  // Always run bcrypt, even for unknown emails, and return the same error for
  // both cases so attackers can't tell which emails are registered.
  const ok = await verifyPassword(input.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw AppError.unauthorized('Invalid email or password');
  return toPublicUser(user);
}
