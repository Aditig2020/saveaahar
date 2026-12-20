import { createClient, type SaveAaharClient } from "@saveaahar/shared";
import { createMockClient, createMockStore } from "./mock";

export const IS_MOCK = import.meta.env.VITE_MOCK === "1";
/** API origin. Empty means same origin (the API serves /api/v1 and /uploads). */
export const API_ORIGIN = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");

/** The client the app uses. Everything goes through the shared typed client (or its mock twin). */
export function createAppClient(): SaveAaharClient {
  if (IS_MOCK) {
    // VITE_MOCK_EMAIL_CODE=123456 makes the mock act like a server with email codes switched on.
    const emailCode = import.meta.env.VITE_MOCK_EMAIL_CODE || undefined;
    return createMockClient({ store: createMockStore({ persist: true }), latencyMs: 250, persistSession: true, emailCode });
  }
  return createClient({ baseUrl: API_ORIGIN });
}

/** Turn a stored photo path (e.g. /uploads/abc.webp) into a URL the browser can load. */
export function photoUrl(path: string): string {
  if (/^(https?:|blob:|data:)/.test(path)) return path;
  return `${API_ORIGIN}${path.startsWith("/") ? "" : "/"}${path}`;
}
