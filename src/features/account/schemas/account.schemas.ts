import { z } from 'zod';

import {
  fullNameSchema,
  loginPasswordSchema,
  passwordSchema,
} from '@/validations/common.validations';

export const profileSchema = z.object({
  full_name: fullNameSchema,
});

export type ProfileFormValues = z.infer<typeof profileSchema>;

export const changePasswordSchema = z
  .object({
    current_password: loginPasswordSchema,
    new_password: passwordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.new_password === data.confirmPassword, {
    path: ['confirmPassword'],
    error: 'Passwords do not match',
  })
  .refine((data) => data.new_password !== data.current_password, {
    path: ['new_password'],
    error: 'Choose a password different from the current one',
  });

export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;
