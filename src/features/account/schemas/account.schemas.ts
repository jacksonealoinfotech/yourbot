import { z } from 'zod';

import { fullNameSchema } from '@/validations/common.validations';

export const profileSchema = z.object({
  full_name: fullNameSchema,
});

export type ProfileFormValues = z.infer<typeof profileSchema>;
