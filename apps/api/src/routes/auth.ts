import { LoginInput, SignupInput } from "@saveaahar/shared";
import type { FastifyPluginAsync } from "fastify";
import type { Deps } from "../app.js";
import { DUMMY_HASH, clearSessionCookie, hashPassword, setSessionCookie, verifyPassword } from "../lib/auth.js";
import { fail, parse } from "../lib/errors.js";
import { USER_SELECT, toUser, type UserRow } from "../services/users.js";

export const authRoutes =
  (deps: Deps): FastifyPluginAsync =>
  async (app) => {
    const { config, pool, tokens } = deps;
    const strict = {
      config: { rateLimit: { max: config.AUTH_RATE_LIMIT_MAX, timeWindow: "1 minute" } },
    };

    const startSession = (reply: Parameters<typeof setSessionCookie>[0], user: { id: string; role: UserRow["role"] }) => {
      const token = tokens.sign(user);
      setSessionCookie(reply, { name: config.COOKIE_NAME, token, secure: config.isProduction, maxAge: tokens.maxAgeSeconds });
      return token;
    };

    app.post("/auth/signup", strict, async (req, reply) => {
      const data = parse(SignupInput, req.body);
      const passwordHash = await hashPassword(data.password, config.BCRYPT_ROUNDS);
      let row: UserRow | undefined;
      try {
        const { rows } = await pool.query<{ id: string }>(
          `INSERT INTO users (name, email, password_hash, role, phone, city, org_name, donor_kind, lang)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
          [
            data.name,
            data.email,
            passwordHash,
            data.role,
            data.phone ?? null,
            data.city,
            data.orgName ?? null,
            data.role === "donor" ? (data.donorKind ?? "other") : null,
            data.lang,
          ],
        );
        const res = await pool.query<UserRow>(`${USER_SELECT} WHERE u.id = $1`, [rows[0]!.id]);
        row = res.rows[0];
      } catch (err) {
        if ((err as { code?: string }).code === "23505") fail(409, "email_taken", "An account with this email already exists");
        throw err;
      }
      if (!row) throw new Error("user vanished after insert");
      const token = startSession(reply, row);
      return reply.status(201).send({ user: toUser(row), token });
    });

    app.post("/auth/login", strict, async (req, reply) => {
      const data = parse(LoginInput, req.body);
      const { rows } = await pool.query<UserRow>(`${USER_SELECT} WHERE u.email = $1`, [data.email]);
      const row = rows[0];
      // Compare against a dummy hash for unknown emails so response time does not reveal which emails exist.
      const ok = await verifyPassword(data.password, row?.password_hash ?? DUMMY_HASH);
      if (!row || !ok) fail(401, "invalid_credentials", "Email or password is wrong");
      const token = startSession(reply, row);
      return { user: toUser(row), token };
    });

    app.post("/auth/logout", async (_req, reply) => {
      clearSessionCookie(reply, { name: config.COOKIE_NAME, secure: config.isProduction });
      return reply.status(204).send();
    });
  };
