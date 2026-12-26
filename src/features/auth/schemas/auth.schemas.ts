import { z } from 'zod';

import { emailSchema, fullNameSchema } from '@/validations/common.validations';

/** Digits in an emailed login code (backend `OTPLoginRequest.code`). */
export const LOGIN_CODE_LENGTH = 6;

export const loginEmailSchema = z.object({
  email: emailSchema,
});

export type LoginEmailFormValues = z.infer<typeof loginEmailSchema>;

export const loginCodeSchema = z.object({
  code: z
    .string()
    .regex(/^[0-9]{6}$/, `Enter the ${String(LOGIN_CODE_LENGTH)}-digit code from the email`),
});

export type LoginCodeFormValues = z.infer<typeof loginCodeSchema>;

export const registerSchema = z.object({
  full_name: fullNameSchema,
  email: emailSchema,
});

export type RegisterFormValues = z.infer<typeof registerSchema>;
