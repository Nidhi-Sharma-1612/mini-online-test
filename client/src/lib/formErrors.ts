import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiError } from './api';

/**
 * Puts server-side validation errors on the matching form fields.
 * Returns a message for anything that isn't tied to a single field.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): string | null {
  if (!(error instanceof ApiError)) return 'Something went wrong. Please try again.';

  let unmatched = false;
  if (error.details?.length) {
    for (const d of error.details) {
      const field = fields.find((f) => f === d.path);
      if (field) setError(field, { type: 'server', message: d.message });
      else unmatched = true;
    }
    return unmatched ? error.message : null;
  }
  return error.message;
}
