import { z } from "zod";

/*
 * Every setting comes from the environment and is validated here once, at start-up.
 * A bad or missing value stops the process with a clear message instead of failing later.
 */

const bool = z
  .enum(["true", "false", "1", "0", ""])
  .optional()
  .transform((v) => v === "true" || v === "1");

const optionalString = z
  .string()
  .optional()
  .transform((v) => (v === undefined || v.trim() === "" ? undefined : v.trim()));

const DEV_JWT_SECRET = "dev-only-insecure-jwt-secret-change-me";

const EnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    HOST: z.string().default("0.0.0.0"),
    PORT: z.coerce.number().int().min(1).max(65535).default(8080),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),

    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
    DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(200).default(10),
    DATABASE_SSL: bool,
    MIGRATE_ON_START: bool,

    JWT_SECRET: optionalString,
    JWT_TTL: z.string().regex(/^\d+[smhd]$/, "use e.g. 30m, 12h or 7d").default("7d"),
    BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),
    COOKIE_NAME: z.string().default("saveaahar_session"),
    CORS_ORIGIN: optionalString,
    TRUST_PROXY: bool,

    RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(300),
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(10),

    STORAGE_DRIVER: z.enum(["local", "s3"]).default("local"),
    UPLOAD_DIR: z.string().default("./uploads"),
    S3_ENDPOINT: optionalString,
    S3_REGION: z.string().default("auto"),
    S3_BUCKET: optionalString,
    S3_ACCESS_KEY_ID: optionalString,
    S3_SECRET_ACCESS_KEY: optionalString,
    S3_PUBLIC_URL: optionalString,

    WORKER_INTERVAL_SECONDS: z.coerce.number().int().min(1).default(30),
    WORKER_METRICS_PORT: z.coerce.number().int().min(1).max(65535).default(9091),
    CLAIM_TIMEOUT_MINUTES: z.coerce.number().int().min(1).default(90),
    OUTBOX_BATCH_SIZE: z.coerce.number().int().min(1).max(1000).default(50),
    OUTBOX_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(50).default(5),

    APP_BASE_URL: z.string().default("http://localhost:5173"),
    APP_VERSION: z.string().default("dev"),
    /** Demo-only fault injection for showing canary auto-rollback and the AI incident assistant. Keep at 0 in real use. */
    FAULT_ERROR_RATE: z.coerce.number().min(0).max(1).default(0),
    FAULT_LATENCY_MS: z.coerce.number().int().min(0).max(30000).default(0),
    SMTP_URL: optionalString,
    /** Alternative to SMTP_URL, so a login with an @ in it needs no URL-encoding (e.g. Brevo). */
    SMTP_HOST: optionalString,
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    SMTP_USER: optionalString,
    SMTP_PASSWORD: optionalString,
    /** Sender address from the notifications secret; wins over SMTP_FROM so it needn't live in Git. */
    SMTP_SENDER: optionalString,
    /** Minutes an emailed code stays valid. */
    EMAIL_CODE_TTL_MINUTES: z.coerce.number().int().min(1).max(60).default(10),
    SMTP_FROM: z.string().default("SaveAahar <no-reply@saveaahar.local>"),
    TELEGRAM_BOT_TOKEN: optionalString,
    VAPID_PUBLIC_KEY: optionalString,
    VAPID_PRIVATE_KEY: optionalString,
    VAPID_SUBJECT: z.string().default("mailto:admin@saveaahar.local"),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === "production") {
      if (!env.JWT_SECRET) ctx.addIssue({ code: "custom", path: ["JWT_SECRET"], message: "JWT_SECRET is required in production" });
      else if (env.JWT_SECRET.length < 32) ctx.addIssue({ code: "custom", path: ["JWT_SECRET"], message: "JWT_SECRET must be at least 32 characters" });
    }
    if (env.STORAGE_DRIVER === "s3") {
      for (const key of ["S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY", "S3_PUBLIC_URL"] as const) {
        if (!env[key]) ctx.addIssue({ code: "custom", path: [key], message: `${key} is required when STORAGE_DRIVER=s3` });
      }
    }
  });

export type Env = z.infer<typeof EnvSchema>;
export type Config = Env & { JWT_SECRET: string; isProduction: boolean };

export class ConfigError extends Error {}

export function loadConfig(source: NodeJS.ProcessEnv = process.env): Config {
  const r = EnvSchema.safeParse(source);
  if (!r.success) {
    const lines = r.error.issues.map((i) => `  - ${i.path.join(".") || "(env)"}: ${i.message}`);
    throw new ConfigError(`Invalid configuration:\n${lines.join("\n")}`);
  }
  const env = r.data;
  return { ...env, JWT_SECRET: env.JWT_SECRET ?? DEV_JWT_SECRET, isProduction: env.NODE_ENV === "production" };
}

/** Load config or exit with the reason. For process entrypoints. */
export function loadConfigOrExit(): Config {
  try {
    return loadConfig();
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  }
}
