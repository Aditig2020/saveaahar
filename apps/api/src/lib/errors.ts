import type { ValidationIssue } from "@saveaahar/shared";
import type { z } from "zod";

/** An error that maps straight onto the API's JSON error shape: {error, message, details?}. */
export class HttpError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export function fail(status: number, code: string, message: string, details?: unknown): never {
  throw new HttpError(status, code, message, details);
}

export const notFound = (what: string): never => fail(404, "not_found", `${what} not found`);

export function validationError(message: string, issues: ValidationIssue[]): HttpError {
  return new HttpError(400, "validation_error", message, { issues });
}

/** Validate input with a shared zod schema; throws the contract's 400 validation_error. */
export function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const r = schema.safeParse(input);
  if (!r.success) {
    throw validationError(
      "Some details need fixing",
      r.error.issues.map((i) => ({ path: i.path.map(String).join("."), code: i.code, message: i.message })),
    );
  }
  return r.data;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Ids are uuids in the database; anything else can never match a row. */
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID_RE.test(v);
