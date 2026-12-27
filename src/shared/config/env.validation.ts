import { z } from "zod";

import { parseLifetime } from "./lifetime";
import { parseList } from "./list";

const lifetime = z.string().refine((value) => parseLifetime(value) !== null, {
  message: 'must be a positive lifetime such as "15m" or "7d"',
});

const isOrigin = (value: string): boolean => URL.canParse(value) && new URL(value).origin === value;

const origins = z.string().refine((value) => parseList(value).every(isOrigin), {
  message: "must be a comma-separated list of origins such as https://app.example.com",
});

export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().default(3000),
  API_PREFIX: z.string().default("api"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),

  DB_HOST: z.string().min(1),
  DB_PORT: z.coerce.number().default(5432),
  DB_USERNAME: z.string().min(1),
  DB_PASSWORD: z.string().min(1),
  DB_NAME: z.string().min(1),

  REDIS_HOST: z.string().min(1),
  REDIS_PORT: z.coerce.number().int().min(1).max(65535).default(6379),
  REDIS_PASSWORD: z.string().default(""),

  JWT_SECRET: z.string().min(32),
  JWT_ACCESS_EXPIRES_IN: lifetime.default("15m"),
  JWT_REFRESH_EXPIRES_IN: lifetime.default("7d"),

  CORS_ORIGINS: origins.default(""),
  THROTTLE_TTL_SECONDS: z.coerce.number().int().positive().default(60),
  THROTTLE_LIMIT: z.coerce.number().int().positive().default(100),
  TRUST_PROXY_HOPS: z.coerce.number().int().nonnegative().default(0),
});

export type EnvConfig = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): EnvConfig {
  const result = envSchema.safeParse(config);

  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");

    throw new Error(`Environment validation failed:\n${formatted}`);
  }

  return result.data;
}
