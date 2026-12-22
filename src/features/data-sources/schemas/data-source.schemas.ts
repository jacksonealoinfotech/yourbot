import { z } from 'zod';

import type { ConnectionIn, ConnectionKind } from '@/features/data-sources/types/data-source.types';
import { DEFAULT_PORTS } from '@/features/data-sources/utils/data-source.utils';

/** Limits from the backend `ConnectionIn` and `DataSourceCreate` schemas. */
export const DATA_SOURCE_LIMITS = {
  NAME: 255,
  HOST: 253,
  DATABASE: 128,
  USERNAME: 128,
  PASSWORD: 1024,
  URI: 2048,
  LABEL: 100,
} as const;

const MONGO_URI = /^mongodb(\+srv)?:\/\//i;

export const connectionSchema = z
  .object({
    kind: z.enum(['postgres', 'mysql', 'mongodb']),
    host: z.string().trim().max(DATA_SOURCE_LIMITS.HOST, 'The host is too long'),
    port: z
      .number({ error: 'Enter a port number' })
      .int('The port must be a whole number')
      .min(1, 'The port must be between 1 and 65535')
      .max(65535, 'The port must be between 1 and 65535')
      .nullable(),
    database: z.string().trim().max(DATA_SOURCE_LIMITS.DATABASE, 'The database name is too long'),
    username: z.string().trim().max(DATA_SOURCE_LIMITS.USERNAME, 'The username is too long'),
    password: z.string().max(DATA_SOURCE_LIMITS.PASSWORD, 'The password is too long'),
    uri: z.string().trim().max(DATA_SOURCE_LIMITS.URI, 'The connection string is too long'),
    ssl: z.boolean(),
  })
  .superRefine((value, ctx) => {
    if (value.kind === 'mongodb') {
      if (!MONGO_URI.test(value.uri)) {
        ctx.addIssue({
          code: 'custom',
          path: ['uri'],
          message: 'Enter a connection string that starts with mongodb:// or mongodb+srv://',
        });
      }
      return;
    }
    const required: [keyof typeof value, string][] = [
      ['host', 'Enter the database host'],
      ['database', 'Enter the database name'],
      ['username', 'Enter the username'],
    ];
    for (const [field, message] of required) {
      if (!value[field]) {
        ctx.addIssue({ code: 'custom', path: [field], message });
      }
    }
    if (value.port === null) {
      ctx.addIssue({ code: 'custom', path: ['port'], message: 'Enter a port number' });
    }
  });

export type ConnectionFormValues = z.infer<typeof connectionSchema>;

export const CONNECTION_FIELD_NAMES = [
  'host',
  'port',
  'database',
  'username',
  'password',
  'uri',
  'ssl',
] as const;

export function emptyConnection(kind: ConnectionKind): ConnectionFormValues {
  return {
    kind,
    host: '',
    port: kind === 'mongodb' ? null : DEFAULT_PORTS[kind],
    database: '',
    username: '',
    password: '',
    uri: '',
    ssl: true,
  };
}

/** The request body for one engine: only the fields that engine uses are sent. */
export function toConnectionIn(values: ConnectionFormValues): ConnectionIn {
  if (values.kind === 'mongodb') {
    return { kind: 'mongodb', uri: values.uri, database: values.database || null };
  }
  return {
    kind: values.kind,
    host: values.host,
    port: values.port,
    database: values.database,
    username: values.username,
    password: values.password,
    ssl: values.ssl,
  };
}

export const dataSourceNameSchema = z
  .string()
  .trim()
  .min(1, 'Give the data source a name')
  .max(DATA_SOURCE_LIMITS.NAME, 'The name is too long');

export const createConnectionSchema = z.object({
  name: dataSourceNameSchema,
  connection: connectionSchema,
  website_ids: z.array(z.string()),
  sync_interval_hours: z.number().int().min(0),
});

export type CreateConnectionFormValues = z.infer<typeof createConnectionSchema>;

export const uploadSchema = z.object({
  name: z.string().trim().max(DATA_SOURCE_LIMITS.NAME, 'The name is too long'),
  website_ids: z.array(z.string()),
});

export type UploadFormValues = z.infer<typeof uploadSchema>;
