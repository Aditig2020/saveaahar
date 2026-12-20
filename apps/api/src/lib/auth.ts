import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Role } from "@saveaahar/shared";
import { fail } from "./errors.js";

export interface SessionUser {
  id: string;
  role: Role;
  /** Set on request sessions (read from the database); not part of the JWT. */
  emailVerified?: boolean;
}

const BCRYPT_ROUNDS = 12;

export const hashPassword = (password: string, rounds = BCRYPT_ROUNDS) => bcrypt.hash(password, rounds);
export const verifyPassword = (password: string, hash: string) => bcrypt.compare(password, hash);

/** A real hash of a random string, so failed logins for unknown emails cost the same as wrong passwords. */
export const DUMMY_HASH = bcrypt.hashSync("not-a-real-password-" + Math.random(), 10);

export interface TokenService {
  sign(user: SessionUser): string;
  verify(token: string): SessionUser | null;
  maxAgeSeconds: number;
}

export function createTokenService(secret: string, ttl: string): TokenService {
  const sign = (user: SessionUser) =>
    jwt.sign({ role: user.role }, secret, { subject: user.id, expiresIn: ttl as jwt.SignOptions["expiresIn"], algorithm: "HS256" });
  const probe = jwt.decode(sign({ id: "probe", role: "donor" })) as { iat: number; exp: number };
  return {
    sign,
    verify(token) {
      try {
        const p = jwt.verify(token, secret, { algorithms: ["HS256"] }) as jwt.JwtPayload;
        if (typeof p.sub !== "string" || typeof p.role !== "string") return null;
        return { id: p.sub, role: p.role as Role };
      } catch {
        return null;
      }
    },
    maxAgeSeconds: probe.exp - probe.iat,
  };
}

/** Bearer header wins (mobile app); otherwise the httpOnly cookie (web app). */
export function tokenFrom(req: FastifyRequest, cookieName: string): string | null {
  const h = req.headers.authorization;
  if (h && /^Bearer\s+/i.test(h)) return h.replace(/^Bearer\s+/i, "").trim() || null;
  return req.cookies?.[cookieName] ?? null;
}

export function requireUser(req: FastifyRequest): SessionUser {
  if (!req.session) fail(401, "unauthorized", "Please sign in");
  return req.session;
}

export function requireRole(req: FastifyRequest, ...roles: Role[]): SessionUser {
  const u = requireUser(req);
  if (!roles.includes(u.role)) fail(403, "forbidden", "This action is not available for your account");
  return u;
}

export function setSessionCookie(reply: FastifyReply, opts: { name: string; token: string; secure: boolean; maxAge: number }) {
  reply.setCookie(opts.name, opts.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: opts.secure,
    path: "/",
    maxAge: opts.maxAge,
  });
}

export function clearSessionCookie(reply: FastifyReply, opts: { name: string; secure: boolean }) {
  reply.clearCookie(opts.name, { httpOnly: true, sameSite: "lax", secure: opts.secure, path: "/" });
}

declare module "fastify" {
  interface FastifyRequest {
    /** Set from a valid JWT (cookie or Bearer). The role is re-read from the database per request. */
    session: SessionUser | null;
  }
}
