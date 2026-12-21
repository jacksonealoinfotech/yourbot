import { z } from 'zod';

import {
  emailSchema,
  fullNameSchema,
  loginPasswordSchema,
  passwordSchema,
} from '@/validations/common.validations';

export const loginSchema = z.object({
  email: emailSchema,
  password: loginPasswordSchema,
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    full_name: fullNameSchema,
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    error: 'Passwords do not match',
  });

export type RegisterFormValues = z.infer<typeof registerSchema>;
