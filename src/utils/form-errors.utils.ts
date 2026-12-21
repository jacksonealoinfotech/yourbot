import type { FieldPath, FieldValues, UseFormSetError } from 'react-hook-form';

import { normalizeApiError } from '@/utils/error.utils';

/**
 * Puts backend validation messages (`error.details`) on the matching form fields.
 *
 * `fieldMap` translates backend paths (`crawl.max_pages`) to form field names when they differ;
 * otherwise a path is used as the field name when it is listed in `knownFields`.
 * Returns true when at least one message was placed on a field.
 */
export function applyApiFieldErrors<TFieldValues extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<TFieldValues>,
  knownFields: readonly FieldPath<TFieldValues>[],
  fieldMap: Partial<Record<string, FieldPath<TFieldValues>>> = {},
): boolean {
  const { fieldErrors } = normalizeApiError(error);
  if (!fieldErrors) {
    return false;
  }

  let applied = false;
  for (const [path, messages] of Object.entries(fieldErrors)) {
    const mapped = fieldMap[path];
    const target =
      mapped ?? knownFields.find((field) => field === path || path.endsWith(`.${field}`));
    if (!target) {
      continue;
    }
    setError(target, { type: 'server', message: messages.join(' ') });
    applied = true;
  }
  return applied;
}
