import {
  ApiRequestError,
  CreateListingInput,
  CreateRequestInput,
  DeliverInput,
  ForgotPasswordInput,
  LoginInput,
  NearbyQuery,
  NoteInput,
  ResetPasswordInput,
  SignupInput,
  UpdateMeInput,
  VerificationInput,
  VerifyEmailInput,
  type FoodRequest,
  type Impact,
  type Listing,
  type ListingStatus,
  type Role,
  type SaveAaharClient,
  type User,
} from "@saveaahar/shared";
import type { z } from "zod";
import { distanceKm } from "../lib/geo";
import { seedState, type MockState, type MockUser } from "./mockSeed";

/*
 * In-memory implementation of the SaveAahar client, used with VITE_MOCK=1 and in tests.
 * It follows the same contract as the real API: inputs are validated with the shared zod
 * schemas, only one claim on a listing wins, and a listing moves strictly
 * available -> claimed -> picked_up -> delivered (or cancelled / expired).
 */

const STATE_KEY = "saveaahar-mock-state-v1";
const SESSION_KEY = "saveaahar-mock-session-v1";
export const MOCK_MATCH_RADIUS_KM = 10;
export const KG_PER_SERVING = 0.4;

export interface MockStore {
  state: MockState;
  now: () => number;
  save: () => void;
  reset: () => void;
}

export interface MockStoreOptions {
  /** Keep data in localStorage so a page reload keeps it (browser mock mode). */
  persist?: boolean;
  now?: () => number;
}

export function createMockStore(opts: MockStoreOptions = {}): MockStore {
  const now = opts.now ?? (() => Date.now());
  let state: MockState | null = null;
  if (opts.persist && typeof localStorage !== "undefined") {
    try {
      const raw = localStorage.getItem(STATE_KEY);
      if (raw) state = JSON.parse(raw) as MockState;
    } catch {
      state = null;
    }
  }
  const store: MockStore = {
    state: state ?? seedState(now()),
    now,
    save() {
      if (opts.persist && typeof localStorage !== "undefined") {
        try {
          localStorage.setItem(STATE_KEY, JSON.stringify(store.state));
        } catch {
          /* storage full or blocked: keep going in memory */
        }
      }
    },
    reset() {
      store.state = seedState(now());
      store.save();
    },
  };
  return store;
}

export interface MockClientOptions {
  store?: MockStore;
  /** Simulated network delay in ms. */
  latencyMs?: number;
  /** Remember who is signed in across reloads (browser mock mode). */
  persistSession?: boolean;
  /**
   * Act like a server with email set up: new accounts must enter this code before they can post or
   * claim, and forgot password accepts it. Without it the mock acts like a server with no email.
   */
  emailCode?: string;
}

export type MockClient = SaveAaharClient & { mock: { store: MockStore; userId: () => string | null } };

const clone = <T,>(v: T): T => (v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T));

function fail(status: number, code: string, message: string, details?: unknown): never {
  throw new ApiRequestError(status, code, message, details);
}

function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const r = schema.safeParse(input);
  if (!r.success) {
    fail(400, "validation_error", "Some details need fixing", {
      issues: r.error.issues.map((i) => ({ path: i.path.map(String).join("."), code: i.code, message: i.message })),
    });
  }
  return r.data;
}

const NEXT: Partial<Record<ListingStatus, ListingStatus>> = {
  available: "claimed",
  claimed: "picked_up",
  picked_up: "delivered",
};

export function createMockClient(opts: MockClientOptions = {}): MockClient {
  const store = opts.store ?? createMockStore();
  const latency = opts.latencyMs ?? 0;
  let sessionUserId: string | null = null;
  if (opts.persistSession && typeof localStorage !== "undefined") {
    sessionUserId = localStorage.getItem(SESSION_KEY);
  }
  const S = () => store.state;
  const emailRequired = opts.emailCode !== undefined;
  const needEmail = () => {
    if (!emailRequired) fail(503, "email_unavailable", "Email is not set up on this server");
  };
  const nowIso = () => new Date(store.now()).toISOString();

  function setSession(id: string | null) {
    sessionUserId = id;
    if (opts.persistSession && typeof localStorage !== "undefined") {
      if (id) localStorage.setItem(SESSION_KEY, id);
      else localStorage.removeItem(SESSION_KEY);
    }
  }

  async function run<T>(fn: () => T): Promise<T> {
    if (latency > 0) await new Promise((r) => setTimeout(r, latency));
    sweep();
    const out = fn();
    store.save();
    return clone(out);
  }

  /** Expire listings whose pickup window has passed and close requests past their time. */
  function sweep() {
    const t = store.now();
    for (const l of S().listings) {
      if (l.status === "available" && new Date(l.pickupUntil).getTime() < t) {
        l.status = "expired";
        l.timeline.push({ status: "expired", at: l.pickupUntil, by: null, note: null });
      }
    }
    for (const r of S().requests) {
      if (r.status === "open" && new Date(r.neededBy).getTime() < t) r.status = "closed";
    }
  }

  const nextId = (prefix: string) => `${prefix}_${++S().seq}`;
  const publicUser = (u: MockUser): User => {
    const { password: _password, ...rest } = u;
    const latest = S().verifications.find((v) => v.user.id === u.id);
    return { ...rest, emailVerified: u.emailVerified ?? true, verificationStatus: u.verified ? "approved" : (latest?.status ?? "none") };
  };

  function current(): MockUser {
    const u = sessionUserId ? S().users.find((x) => x.id === sessionUserId) : undefined;
    if (!u) fail(401, "unauthorized", "Please sign in");
    return u;
  }
  function requireRole(...roles: Role[]): MockUser {
    const u = current();
    if (!roles.includes(u.role)) fail(403, "forbidden", "This action is not available for your account");
    return u;
  }
  function findListing(id: string) {
    const l = S().listings.find((x) => x.id === id);
    if (!l) fail(404, "not_found", "Listing not found");
    return l;
  }

  /** What a given viewer may see: the donor's phone only goes to the claimer (if allowed) and the donor. */
  function view(l: Listing, viewerId: string | null, from?: { lat: number; lng: number }): Listing {
    const out = clone(l);
    const isDonor = viewerId === l.donor.id;
    const isClaimer = viewerId !== null && l.claimedBy?.id === viewerId && (l.status === "claimed" || l.status === "picked_up");
    if (!(isDonor || (isClaimer && !S().hidePhone[l.id]))) out.donor.phone = null;
    out.distanceKm = from ? Math.round(distanceKm(from, l.location) * 10) / 10 : null;
    if (isDonor) out.showPhoneToVolunteer = !S().hidePhone[l.id];
    else delete out.showPhoneToVolunteer;
    return out;
  }

  function notify(userId: string, kind: string, title: string, body: string, link: string | null) {
    S().notifications.unshift({ id: nextId("n"), userId, kind, title, body, link, read: false, createdAt: nowIso() });
  }

  function advance(l: Listing, to: ListingStatus, by: string | null, note: string | null = null) {
    l.status = to;
    l.timeline.push({ status: to, at: nowIso(), by, note });
  }

  function matchingRequests(l: Listing): FoodRequest[] {
    return S().requests.filter(
      (r) =>
        r.status === "open" &&
        distanceKm(r.location, l.location) <= MOCK_MATCH_RADIUS_KM &&
        (r.foodType === null || r.foodType === l.foodType || (r.foodType === "veg" && l.foodType === "vegan")) &&
        new Date(r.neededBy).getTime() >= new Date(l.pickupFrom).getTime(),
    );
  }

  const client: SaveAaharClient = {
    auth: {
      signup: (input) =>
        run(() => {
          const data = parse(SignupInput, input);
          if (S().users.some((u) => u.email === data.email)) fail(409, "email_taken", "An account with this email already exists");
          const user: MockUser = {
            id: nextId("u"),
            name: data.name,
            email: data.email,
            role: data.role,
            phone: data.phone ?? null,
            city: data.city,
            orgName: data.orgName ?? null,
            donorKind: data.role === "donor" ? (data.donorKind ?? "other") : null,
            verified: false,
            emailVerified: false,
            lang: data.lang,
            homeLat: null,
            homeLng: null,
            notifyRadiusKm: 10,
            createdAt: nowIso(),
            password: data.password,
          };
          S().users.push(user);
          setSession(user.id);
          return { user: publicUser(user), token: `mock-${user.id}`, emailVerificationRequired: emailRequired };
        }),
      login: (input) =>
        run(() => {
          const data = parse(LoginInput, input);
          const u = S().users.find((x) => x.email === data.email);
          if (!u || u.password !== data.password) fail(401, "invalid_credentials", "Email or password is wrong");
          setSession(u.id);
          return { user: publicUser(u), token: `mock-${u.id}`, emailVerificationRequired: emailRequired };
        }),
      logout: () =>
        run(() => {
          setSession(null);
          return undefined;
        }),
      sendEmailCode: () =>
        run(() => {
          current();
          needEmail();
          return undefined;
        }),
      verifyEmail: (input) =>
        run(() => {
          const u = current();
          const { code } = parse(VerifyEmailInput, input);
          if (u.emailVerified === false && code !== opts.emailCode) fail(400, "invalid_code", "That code is wrong or has expired. Ask for a new one.");
          u.emailVerified = true;
          return { user: publicUser(u) };
        }),
      forgotPassword: (input) =>
        run(() => {
          parse(ForgotPasswordInput, input);
          needEmail();
          return undefined;
        }),
      resetPassword: (input) =>
        run(() => {
          const data = parse(ResetPasswordInput, input);
          const u = S().users.find((x) => x.email === data.email);
          if (!u || !emailRequired || data.code !== opts.emailCode) fail(400, "invalid_code", "That code is wrong or has expired. Ask for a new one.");
          u.password = data.password;
          u.emailVerified = true;
          setSession(u.id);
          return { user: publicUser(u), token: `mock-${u.id}`, emailVerificationRequired: emailRequired };
        }),
    },
    me: {
      get: () => run(() => ({ user: publicUser(current()), emailVerificationRequired: emailRequired })),
      update: (input) =>
        run(() => {
          const u = current();
          const data = parse(UpdateMeInput, input);
          for (const [k, v] of Object.entries(data)) if (v !== undefined) (u as unknown as Record<string, unknown>)[k] = v;
          return { user: publicUser(u) };
        }),
      listings: () =>
        run(() => {
          const u = current();
          const listings = S()
            .listings.filter((l) => l.donor.id === u.id)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .map((l) => view(l, u.id));
          return { listings };
        }),
      claims: () =>
        run(() => {
          const u = current();
          const listings = S()
            .listings.filter((l) => l.claimedBy?.id === u.id)
            .sort((a, b) => (b.timeline.at(-1)?.at ?? "").localeCompare(a.timeline.at(-1)?.at ?? ""))
            .map((l) => view(l, u.id));
          return { listings };
        }),
      requests: () =>
        run(() => {
          const u = current();
          return { requests: S().requests.filter((r) => r.ngo.id === u.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) };
        }),
      notifications: () =>
        run(() => {
          const u = current();
          const notifications = S()
            .notifications.filter((n) => n.userId === u.id)
            .slice(0, 50)
            .map(({ userId: _userId, ...n }) => n);
          return { notifications, unread: notifications.filter((n) => !n.read).length };
        }),
      markNotificationsRead: () =>
        run(() => {
          const u = current();
          for (const n of S().notifications) if (n.userId === u.id) n.read = true;
          return undefined;
        }),
      requestVerification: (input) =>
        run(() => {
          const u = requireRole("ngo", "donor");
          const data = parse(VerificationInput, input);
          if (u.verified) fail(409, "already_verified", "Your account is already verified");
          S().verifications = S().verifications.filter((v) => !(v.user.id === u.id && v.status === "pending"));
          const verification = {
            id: nextId("v"),
            user: { id: u.id, name: u.name, orgName: u.orgName, role: u.role, city: u.city },
            registrationNumber: data.registrationNumber,
            fssaiNumber: data.fssaiNumber ?? null,
            website: data.website ?? null,
            note: data.note,
            status: "pending" as const,
            createdAt: nowIso(),
          };
          S().verifications.unshift(verification);
          return { verification };
        }),
    },
    listings: {
      nearby: (q) =>
        run(() => {
          const query = parse(NearbyQuery, q);
          const from = { lat: query.lat, lng: query.lng };
          const viewer = sessionUserId;
          const listings = S()
            .listings.filter((l) => l.status === "available")
            .filter((l) => !query.foodType || l.foodType === query.foodType)
            .filter((l) => !query.vegOnly || l.foodType === "veg" || l.foodType === "vegan")
            .map((l) => view(l, viewer, from))
            .filter((l) => (l.distanceKm ?? 0) <= query.radiusKm)
            .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0))
            .slice(0, query.limit);
          return { listings };
        }),
      get: (id) => run(() => ({ listing: view(findListing(id), sessionUserId) })),
      create: (input) =>
        run(() => {
          const u = requireRole("donor");
          const data = parse(CreateListingInput, input);
          if (new Date(data.pickupUntil).getTime() <= store.now()) {
            fail(400, "validation_error", "Pickup must end in the future", { issues: [{ path: "pickupUntil", code: "custom", message: "Pickup must end in the future" }] });
          }
          const listing: Listing = {
            id: nextId("l"),
            title: data.title,
            description: data.description,
            foodType: data.foodType,
            category: data.category,
            servings: data.servings,
            pickupFrom: data.pickupFrom,
            pickupUntil: data.pickupUntil,
            bestBefore: data.bestBefore,
            location: data.location,
            photos: data.photos,
            safety: data.safety,
            status: "available",
            donor: { id: u.id, name: u.name, orgName: u.orgName, donorKind: u.donorKind, verified: u.verified, phone: u.phone },
            claimedBy: null,
            servingsDelivered: null,
            deliveredTo: null,
            distanceKm: null,
            timeline: [{ status: "available", at: nowIso(), by: u.id, note: null }],
            createdAt: nowIso(),
          };
          S().listings.unshift(listing);
          if (!data.showPhoneToVolunteer) S().hidePhone[listing.id] = true;
          const matched = matchingRequests(listing);
          for (const r of matched) notify(r.ngo.id, "request_match", "Food posted near your request", `${listing.title} · ${listing.servings}`, `/listings/${listing.id}`);
          for (const other of S().users) {
            if ((other.role === "volunteer" || other.role === "ngo") && other.homeLat !== null && other.homeLng !== null) {
              if (distanceKm({ lat: other.homeLat, lng: other.homeLng }, listing.location) <= other.notifyRadiusKm && !matched.some((r) => r.ngo.id === other.id)) {
                notify(other.id, "listing_nearby", "New food near you", `${listing.title} · ${listing.servings}`, `/listings/${listing.id}`);
              }
            }
          }
          return { listing: view(listing, u.id), matchedRequests: matched.length };
        }),
      claim: (id) =>
        run(() => {
          const u = requireRole("volunteer", "ngo");
          const l = findListing(id);
          if (l.status !== "available") fail(409, "already_claimed", "Someone has already claimed this food");
          l.claimedBy = { id: u.id, name: u.name, orgName: u.orgName, verified: u.verified };
          advance(l, "claimed", u.id);
          notify(l.donor.id, "listing_claimed", "Your food was claimed", `${u.name} will pick up ${l.title}.`, `/listings/${l.id}`);
          return { listing: view(l, u.id) };
        }),
      release: (id, note) =>
        run(() => {
          const u = current();
          const l = findListing(id);
          const { note: n } = parse(NoteInput, { note });
          if (l.claimedBy?.id !== u.id) fail(403, "forbidden", "Only the person who claimed this can release it");
          if (l.status !== "claimed") fail(409, "invalid_status", "This food can no longer be released");
          l.claimedBy = null;
          advance(l, "available", u.id, n ?? null);
          notify(l.donor.id, "listing_released", "Pickup cancelled", `${u.name} can't make it. Your food is open again.`, `/listings/${l.id}`);
          return { listing: view(l, u.id) };
        }),
      pickup: (id) =>
        run(() => {
          const u = current();
          const l = findListing(id);
          if (l.claimedBy?.id !== u.id) fail(403, "forbidden", "Only the person who claimed this can mark it picked up");
          if (NEXT[l.status] !== "picked_up") fail(409, "invalid_status", "This food is not waiting for pickup");
          advance(l, "picked_up", u.id);
          notify(l.donor.id, "listing_picked_up", "Food picked up", `${u.name} has picked up ${l.title}.`, `/listings/${l.id}`);
          return { listing: view(l, u.id) };
        }),
      deliver: (id, input) =>
        run(() => {
          const u = current();
          const l = findListing(id);
          const data = parse(DeliverInput, input);
          if (l.claimedBy?.id !== u.id) fail(403, "forbidden", "Only the person who claimed this can mark it delivered");
          if (NEXT[l.status] !== "delivered") fail(409, "invalid_status", "Mark the food as picked up first");
          if (data.servingsDelivered > l.servings) {
            fail(400, "validation_error", "More servings than were posted", { issues: [{ path: "servingsDelivered", code: "too_big", message: "More servings than were posted" }] });
          }
          if (data.requestId) {
            const r = S().requests.find((x) => x.id === data.requestId);
            if (!r || r.status !== "open") fail(409, "request_closed", "That request is no longer open");
            r.servingsReceived += data.servingsDelivered;
            if (r.servingsReceived >= r.servingsNeeded) r.status = "fulfilled";
            notify(r.ngo.id, "request_progress", "Food delivered for your request", `${data.servingsDelivered} servings: ${r.title}`, `/requests`);
          }
          l.servingsDelivered = data.servingsDelivered;
          l.deliveredTo = data.deliveredTo;
          if (data.photo) l.photos = [...l.photos, data.photo].slice(0, 4);
          advance(l, "delivered", u.id, `${data.servingsDelivered} servings to ${data.deliveredTo}`);
          notify(l.donor.id, "listing_delivered", "Delivered!", `${l.title} reached ${data.servingsDelivered} people.`, `/listings/${l.id}`);
          return { listing: view(l, u.id) };
        }),
      cancel: (id, note) =>
        run(() => {
          const u = current();
          const l = findListing(id);
          const { note: n } = parse(NoteInput, { note });
          if (l.donor.id !== u.id) fail(403, "forbidden", "Only the donor can cancel this");
          if (l.status !== "available") fail(409, "invalid_status", "Food that is already claimed can't be cancelled");
          advance(l, "cancelled", u.id, n ?? null);
          return { listing: view(l, u.id) };
        }),
    },
    requests: {
      nearby: (q) =>
        run(() => {
          const query = parse(NearbyQuery, q);
          const from = { lat: query.lat, lng: query.lng };
          const requests = S()
            .requests.filter((r) => r.status === "open")
            .filter((r) => !query.foodType || r.foodType === null || r.foodType === query.foodType)
            .map((r) => ({ ...clone(r), distanceKm: Math.round(distanceKm(from, r.location) * 10) / 10 }))
            .filter((r) => r.distanceKm <= query.radiusKm)
            .sort((a, b) => a.distanceKm - b.distanceKm)
            .slice(0, query.limit);
          return { requests };
        }),
      create: (input) =>
        run(() => {
          const u = requireRole("ngo");
          const data = parse(CreateRequestInput, input);
          const request: FoodRequest = {
            id: nextId("r"),
            title: data.title,
            servingsNeeded: data.servingsNeeded,
            servingsReceived: 0,
            neededBy: data.neededBy,
            foodType: data.foodType ?? null,
            location: data.location,
            notes: data.notes,
            status: "open",
            ngo: { id: u.id, name: u.name, orgName: u.orgName, verified: u.verified },
            distanceKm: null,
            createdAt: nowIso(),
          };
          S().requests.unshift(request);
          return { request };
        }),
      close: (id) =>
        run(() => {
          const u = current();
          const r = S().requests.find((x) => x.id === id);
          if (!r) fail(404, "not_found", "Request not found");
          if (r.ngo.id !== u.id) fail(403, "forbidden", "Only the NGO that posted this can close it");
          if (r.status === "open") r.status = "closed";
          return { request: r };
        }),
    },
    uploads: {
      photo: async (file: Blob) => {
        if (latency > 0) await new Promise((r) => setTimeout(r, latency));
        current();
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) fail(415, "unsupported_type", "Use a JPEG, PNG or WebP photo");
        if (file.size > 5 * 1024 * 1024) fail(413, "too_large", "Photos can be up to 5 MB");
        const path =
          typeof URL !== "undefined" && typeof URL.createObjectURL === "function"
            ? URL.createObjectURL(file)
            : `/uploads/mock-${++S().seq}.${file.type.split("/")[1]}`;
        return { path };
      },
    },
    admin: {
      verifications: () =>
        run(() => {
          requireRole("admin");
          return { verifications: [...S().verifications].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) };
        }),
      decide: (id, approve) =>
        run(() => {
          requireRole("admin");
          const v = S().verifications.find((x) => x.id === id);
          if (!v) fail(404, "not_found", "Verification not found");
          if (v.status !== "pending") fail(409, "already_decided", "This request was already decided");
          v.status = approve ? "approved" : "rejected";
          const u = S().users.find((x) => x.id === v.user.id);
          if (u) {
            u.verified = approve;
            notify(u.id, "verification", approve ? "You're verified" : "Verification not approved", approve ? "Your account now shows a verified badge." : "Please check your details and try again.", "/profile");
          }
          return { verification: v };
        }),
    },
    impact: () =>
      run((): Impact => {
        const delivered = S().listings.filter((l) => l.status === "delivered");
        const cityOf = (l: Listing) => S().users.find((u) => u.id === l.donor.id)?.city ?? "Aligarh";
        const byDay = new Map<string, number>();
        const byCity = new Map<string, number>();
        let meals = 0;
        for (const h of S().history) {
          meals += h.meals;
          byDay.set(h.day, (byDay.get(h.day) ?? 0) + h.meals);
          byCity.set(h.city, (byCity.get(h.city) ?? 0) + h.meals);
        }
        for (const l of delivered) {
          const n = l.servingsDelivered ?? 0;
          meals += n;
          const at = l.timeline.find((e) => e.status === "delivered")?.at ?? l.createdAt;
          const d = at.slice(0, 10);
          byDay.set(d, (byDay.get(d) ?? 0) + n);
          byCity.set(cityOf(l), (byCity.get(cityOf(l)) ?? 0) + n);
        }
        const last30Days = Array.from({ length: 30 }, (_, i) => {
          const d = new Date(store.now() - (29 - i) * 86_400_000).toISOString().slice(0, 10);
          return { day: d, meals: byDay.get(d) ?? 0 };
        });
        const users = S().users;
        return {
          mealsDelivered: meals,
          donationsCompleted: delivered.length + S().history.length,
          activeDonors: new Set(S().listings.map((l) => l.donor.id)).size,
          activeVolunteers: new Set(S().listings.map((l) => l.claimedBy?.id).filter(Boolean)).size,
          ngosVerified: users.filter((u) => u.role === "ngo" && u.verified).length,
          foodSavedKg: Math.round(meals * KG_PER_SERVING),
          cities: [...byCity.entries()].map(([city, m]) => ({ city, meals: m })).sort((a, b) => b.meals - a.meals),
          last30Days,
        };
      }),
  };

  return Object.assign(client, { mock: { store, userId: () => sessionUserId } });
}
