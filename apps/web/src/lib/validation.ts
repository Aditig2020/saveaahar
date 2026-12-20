import type { z } from "zod";
import type { MessageKey, TFunction } from "../i18n";

/** Custom messages written in the shared schemas, mapped to translated text. */
const KNOWN: Record<string, MessageKey> = {
  "Enter a valid phone number": "v.phone",
  "Use at least 8 characters": "v.password",
  "Pickup must end after it starts": "v.pickupOrder",
  "Food must stay good until pickup ends": "v.bestBefore",
  "Cooked food needs every safety check ticked": "safety.cookedNeedsAll",
  "FSSAI numbers have 14 digits": "v.fssai",
  "Enter the 6-digit code": "v.code",
};

type Issue = z.core.$ZodIssue;

export function issueMessage(issue: Issue, t: TFunction): string {
  const known = KNOWN[issue.message];
  if (known) return t(known);
  switch (issue.code) {
    case "too_small":
      if (issue.origin === "string") return Number(issue.minimum) <= 1 ? t("v.required") : t("v.minChars", { n: Number(issue.minimum) });
      if (issue.origin === "number") return t("v.minNumber", { n: Number(issue.minimum) });
      return t("v.required");
    case "too_big":
      if (issue.origin === "string") return t("v.maxChars", { n: Number(issue.maximum) });
      if (issue.origin === "number") return t("v.maxNumber", { n: Number(issue.maximum) });
      return t("v.tooMany");
    case "invalid_format":
      if (issue.format === "email") return t("v.email");
      if (issue.format === "url") return t("v.url");
      if (issue.format === "datetime") return t("v.dateTime");
      return t("v.format");
    case "invalid_type":
      return t("v.required");
    case "invalid_value":
      return t("v.choose");
    default:
      return t("v.format");
  }
}

/** Turn zod issues into { "field.path": "message" }, first message per field. */
export function fieldErrors(error: z.ZodError, t: TFunction): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join(".") || "_form";
    if (!(key in out)) out[key] = issueMessage(issue, t);
  }
  return out;
}

/** The same, for issues an API returned in error.details.issues ({ path, message }). */
export function apiFieldErrors(details: unknown, t: TFunction): Record<string, string> {
  const out: Record<string, string> = {};
  const issues = (details as { issues?: { path?: string; message?: string }[] } | undefined)?.issues;
  if (!Array.isArray(issues)) return out;
  for (const i of issues) {
    const key = i.path || "_form";
    if (!(key in out)) out[key] = i.message && KNOWN[i.message] ? t(KNOWN[i.message]!) : (i.message ?? t("v.format"));
  }
  return out;
}
