import { PermissionResolvable } from 'discord.js';
import { z } from 'zod';
import { fromZodError } from 'zod-validation-error';

import { config } from 'dotenv';
config();

const jellyfinSchema = z.object({
  JELLYFIN_SERVER_ADDRESS: z.string().url(),
  JELLYFIN_AUTHENTICATION_USERNAME: z.string(),
  JELLYFIN_AUTHENTICATION_PASSWORD: z.string(),
});

const embySchema = z.object({
  EMBY_SERVER_ADDRESS: z.string().url(),
  EMBY_AUTHENTICATION_USERNAME: z.string(),
  EMBY_AUTHENTICATION_PASSWORD: z.string(),
});

export const environmentVariablesSchema = z
  .object({
    DISCORD_CLIENT_TOKEN: z.string(),
    SHARDS: z.string().optional(),
    SHARD_COUNT: z.string().optional(),
    JELLYFIN_SERVER_ADDRESS: z.string().url().optional(),
    JELLYFIN_AUTHENTICATION_USERNAME: z.string().optional(),
    JELLYFIN_AUTHENTICATION_PASSWORD: z.string().optional(),
    EMBY_SERVER_ADDRESS: z.string().url().optional(),
    EMBY_AUTHENTICATION_USERNAME: z.string().optional(),
    EMBY_AUTHENTICATION_PASSWORD: z.string().optional(),
    UPDATER_DISABLE_NOTIFICATIONS: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => Boolean(value)),
    LOG_LEVEL: z
      .enum(['ERROR', 'WARN', 'LOG', 'DEBUG', 'VERBOSE'])
      .default('LOG'),
    PORT: z.preprocess(
      (value) => (Number.isInteger(value) ? Number(value) : undefined),
      z.number().positive().max(9999).default(3000),
    ),
    ALLOW_EVERYONE_FOR_DEFAULT_PERMS: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    AUTO_DELETE_BOT_MESSAGES_SECONDS: z.preprocess((value) => {
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : 0;
    }, z.number().default(0)),
    LOCKED_CHANNEL_IDS: z
      .string()
      .default('')
      .transform((value) =>
        value
          .split(',')
          .map((id) => id.trim())
          .filter((id) => id.length > 0),
      ),
    NOW_PLAYING_MESSAGE_TEMPLATE: z.string().default('**%Track**'),
  })
  .refine(
    (config) => {
      const jellyfin = jellyfinSchema.safeParse(config).success;
      const emby = embySchema.safeParse(config).success;
      return jellyfin !== emby;
    },
    {
      message:
        'Exactly one media server must be configured: either all JELLYFIN_* variables (JELLYFIN_SERVER_ADDRESS, JELLYFIN_AUTHENTICATION_USERNAME, JELLYFIN_AUTHENTICATION_PASSWORD) or all EMBY_* variables (EMBY_SERVER_ADDRESS, EMBY_AUTHENTICATION_USERNAME, EMBY_AUTHENTICATION_PASSWORD). Configuring both or neither is not allowed.',
    },
  );

export const getEnvironmentVariables = () => {
  const result = environmentVariablesSchema.strip().safeParse(process.env);
  if (result.success) {
    return result.data;
  }
  throw fromZodError(result.error);
};

export const defaultMemberPermissions: PermissionResolvable | undefined =
  process.env.ALLOW_EVERYONE_FOR_DEFAULT_PERMS === 'true'
    ? 'ViewChannel'
    : undefined;
