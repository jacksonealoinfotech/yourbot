import { z } from 'zod';

export const BLOCK_LIMITS = {
  VALUE_MAX: 128,
  REASON_MAX: 500,
} as const;

const ipAddress = z.union([z.ipv4(), z.ipv6()]);

/** Mirrors `BlockCreate`: the server also normalises IP addresses and refuses invalid ones. */
export const blockFormSchema = z
  .object({
    block_type: z.enum(['visitor', 'ip']),
    value: z
      .string()
      .trim()
      .min(1, 'Enter a visitor ID or an IP address.')
      .max(BLOCK_LIMITS.VALUE_MAX, `At most ${BLOCK_LIMITS.VALUE_MAX} characters.`),
    reason: z
      .string()
      .trim()
      .max(BLOCK_LIMITS.REASON_MAX, `At most ${BLOCK_LIMITS.REASON_MAX} characters.`),
  })
  .superRefine((values, context) => {
    if (values.block_type === 'ip' && values.value && !ipAddress.safeParse(values.value).success) {
      context.addIssue({
        code: 'custom',
        path: ['value'],
        message: 'Enter a valid IPv4 or IPv6 address, for example 203.0.113.7.',
      });
    }
  });

export type BlockFormValues = z.infer<typeof blockFormSchema>;
