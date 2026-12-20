import type {
  AuthResponse, CreateListingInput, CreateRequestInput, DeliverInput, FoodRequest, Impact, Listing,
  ForgotPasswordInput, LoginInput, NearbyQuery, Notification, SignupInput, ResetPasswordInput, UpdateMeInput, User, Verification, VerificationInput, VerifyEmailInput,
} from "./schemas.js";

export class ApiRequestError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message);
  }
}

export interface ClientOptions {
  /** e.g. "https://api.saveaahar.in" or "" for same-origin. */
  baseUrl?: string;
  /** Bearer token for the mobile app. The web app uses the httpOnly cookie instead. */
  getToken?: () => string | null | undefined;
  fetch?: typeof fetch;
}

/** Typed client for the SaveAahar API, shared by the web app and the future mobile app. */
export function createClient(opts: ClientOptions = {}) {
  const base = `${opts.baseUrl ?? ""}/api/v1`;
  const f = opts.fetch ?? globalThis.fetch.bind(globalThis);

  async function call<T>(method: string, path: string, body?: unknown, query?: Record<string, unknown>): Promise<T> {
    const qs = query
      ? "?" + new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, String(v)]))
      : "";
    const headers: Record<string, string> = { Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const token = opts.getToken?.();
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await f(`${base}${path}${qs}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "include",
    });
    if (res.status === 204) return undefined as T;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new ApiRequestError(res.status, data.error ?? "error", data.message ?? `Request failed (${res.status})`, data.details);
    }
    return data as T;
  }

  return {
    auth: {
      signup: (input: SignupInput) => call<AuthResponse>("POST", "/auth/signup", input),
      login: (input: LoginInput) => call<AuthResponse>("POST", "/auth/login", input),
      logout: () => call<void>("POST", "/auth/logout"),
      /** Email a fresh 6-digit code to the signed-in user. */
      sendEmailCode: () => call<void>("POST", "/auth/email/send-code"),
      verifyEmail: (input: VerifyEmailInput) => call<{ user: User }>("POST", "/auth/email/verify", input),
      /** Always succeeds (204), so it never reveals whether an account exists. */
      forgotPassword: (input: ForgotPasswordInput) => call<void>("POST", "/auth/password/forgot", input),
      resetPassword: (input: ResetPasswordInput) => call<AuthResponse>("POST", "/auth/password/reset", input),
    },
    me: {
      get: () => call<{ user: User; emailVerificationRequired?: boolean }>("GET", "/me"),
      update: (input: UpdateMeInput) => call<{ user: User }>("PATCH", "/me", input),
      listings: () => call<{ listings: Listing[] }>("GET", "/me/listings"),
      claims: () => call<{ listings: Listing[] }>("GET", "/me/claims"),
      requests: () => call<{ requests: FoodRequest[] }>("GET", "/me/requests"),
      notifications: () => call<{ notifications: Notification[]; unread: number }>("GET", "/me/notifications"),
      markNotificationsRead: () => call<void>("POST", "/me/notifications/read"),
      requestVerification: (input: VerificationInput) => call<{ verification: Verification }>("POST", "/me/verification", input),
    },
    listings: {
      nearby: (q: NearbyQuery) => call<{ listings: Listing[] }>("GET", "/listings", undefined, q as Record<string, unknown>),
      get: (id: string) => call<{ listing: Listing }>("GET", `/listings/${id}`),
      create: (input: CreateListingInput) => call<{ listing: Listing; matchedRequests: number }>("POST", "/listings", input),
      claim: (id: string) => call<{ listing: Listing }>("POST", `/listings/${id}/claim`),
      release: (id: string, note?: string) => call<{ listing: Listing }>("POST", `/listings/${id}/release`, { note }),
      pickup: (id: string) => call<{ listing: Listing }>("POST", `/listings/${id}/pickup`, {}),
      deliver: (id: string, input: DeliverInput) => call<{ listing: Listing }>("POST", `/listings/${id}/deliver`, input),
      cancel: (id: string, note?: string) => call<{ listing: Listing }>("POST", `/listings/${id}/cancel`, { note }),
    },
    requests: {
      nearby: (q: NearbyQuery) => call<{ requests: FoodRequest[] }>("GET", "/requests", undefined, q as Record<string, unknown>),
      create: (input: CreateRequestInput) => call<{ request: FoodRequest }>("POST", "/requests", input),
      close: (id: string) => call<{ request: FoodRequest }>("POST", `/requests/${id}/close`),
    },
    uploads: {
      /** Upload a photo (JPEG, PNG or WebP, up to 5 MB). Returns the path to store on a listing. */
      photo: async (file: Blob) => {
        const token = opts.getToken?.();
        const res = await f(`${base}/uploads`, {
          method: "POST",
          headers: { "Content-Type": file.type || "application/octet-stream", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
          body: file,
          credentials: "include",
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new ApiRequestError(res.status, data.error ?? "error", data.message ?? "Upload failed");
        return data as { path: string };
      },
    },
    admin: {
      verifications: () => call<{ verifications: Verification[] }>("GET", "/admin/verifications"),
      decide: (id: string, approve: boolean) => call<{ verification: Verification }>("POST", `/admin/verifications/${id}`, { approve }),
    },
    impact: () => call<Impact>("GET", "/impact"),
  };
}

export type SaveAaharClient = ReturnType<typeof createClient>;
