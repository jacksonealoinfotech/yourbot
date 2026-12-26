import { z } from 'zod';

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Email address is required')
  .pipe(z.email('Enter a valid email address'));

/** Matches the backend `full_name` rule (1-255 characters). */
export const fullNameSchema = z
  .string()
  .trim()
  .min(1, 'Full name is required')
  .max(255, 'Full name must not exceed 255 characters');

export function requiredStringSchema(fieldLabel: string, minLength = 1, maxLength = 255) {
  return z
    .string()
    .trim()
    .min(minLength, `${fieldLabel} is required`)
    .max(maxLength, `${fieldLabel} must not exceed ${maxLength} characters`);
}
