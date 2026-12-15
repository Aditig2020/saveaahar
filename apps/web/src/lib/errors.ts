import { ApiRequestError } from "@saveaahar/shared";
import type { TFunction } from "../i18n";

export function isApiError(e: unknown): e is ApiRequestError {
  return e instanceof ApiRequestError || (typeof e === "object" && e !== null && "status" in e && "code" in e);
}

export function statusOf(e: unknown): number | null {
  return isApiError(e) ? e.status : null;
}

/** A short, friendly, translated message for any error. */
export function errorMessage(e: unknown, t: TFunction): string {
  if (!isApiError(e)) return t("error.network");
  switch (e.status) {
    case 400:
      return t("error.validation");
    case 401:
      return e.code === "invalid_credentials" ? t("auth.wrongPassword") : t("error.signin");
    case 403:
      return t("error.forbidden");
    case 404:
      return t("error.notFound");
    case 409:
      if (e.code === "email_taken") return t("auth.emailTaken");
      return t("error.conflict");
    case 413:
      return t("photo.tooBig");
    case 415:
      return t("photo.wrongType");
    case 429:
      return t("error.tooMany");
    default:
      return t("error.generic");
  }
}
