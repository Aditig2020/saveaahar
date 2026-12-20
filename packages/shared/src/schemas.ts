import { z } from "zod";

/*
 * The API contract. The API validates every request with these schemas, and the
 * web app (and later the mobile app) uses the same types, so the three never drift.
 */

export const ROLES = ["donor", "volunteer", "ngo", "admin"] as const;
export const SIGNUP_ROLES = ["donor", "volunteer", "ngo"] as const;
export const FOOD_TYPES = ["veg", "nonveg", "vegan", "mixed"] as const;
export const FOOD_CATEGORIES = ["cooked", "packaged", "raw", "bakery", "fruits"] as const;
export const DONOR_KINDS = ["restaurant", "event", "marriage_hall", "hostel_pg", "caterer", "household", "other"] as const;
export const LISTING_STATUSES = ["available", "claimed", "picked_up", "delivered", "expired", "cancelled"] as const;
export const REQUEST_STATUSES = ["open", "fulfilled", "closed"] as const;
export const LANGS = ["en", "hi"] as const;

export type Role = (typeof ROLES)[number];
export type FoodType = (typeof FOOD_TYPES)[number];
export type FoodCategory = (typeof FOOD_CATEGORIES)[number];
export type DonorKind = (typeof DONOR_KINDS)[number];
export type ListingStatus = (typeof LISTING_STATUSES)[number];
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

const lat = z.number().min(-90).max(90);
const lng = z.number().min(-180).max(180);
const isoDate = z.iso.datetime({ offset: true });
const phone = z.string().trim().regex(/^\+?[0-9 -]{7,16}$/, "Enter a valid phone number");

export const Location = z.object({
  address: z.string().trim().min(3).max(300),
  lat,
  lng,
});
export type Location = z.infer<typeof Location>;

// ---------- Auth and users ----------

export const SignupInput = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.email().max(200).transform((e) => e.toLowerCase()),
  password: z.string().min(8, "Use at least 8 characters").max(200),
  role: z.enum(SIGNUP_ROLES),
  phone: phone.optional(),
  city: z.string().trim().min(2).max(80),
  /** Organisation name for NGOs and business donors (restaurant, hall, hostel). */
  orgName: z.string().trim().min(2).max(120).optional(),
  donorKind: z.enum(DONOR_KINDS).optional(),
  lang: z.enum(LANGS).default("en"),
});
export type SignupInput = z.input<typeof SignupInput>;

export const LoginInput = z.object({
  email: z.email().transform((e) => e.toLowerCase()),
  password: z.string().min(1).max(200),
});
export type LoginInput = z.infer<typeof LoginInput>;

/** A 6-digit code from an email. Spaces and dashes people type are ignored. */
export const EmailCode = z
  .string()
  .transform((c) => c.replace(/[\s-]/g, ""))
  .pipe(z.string().regex(/^\d{6}$/, "Enter the 6-digit code"));

export const VerifyEmailInput = z.object({ code: EmailCode });
export type VerifyEmailInput = z.input<typeof VerifyEmailInput>;

export const ForgotPasswordInput = z.object({ email: z.email().max(200).transform((e) => e.toLowerCase()) });
export type ForgotPasswordInput = z.input<typeof ForgotPasswordInput>;

export const ResetPasswordInput = z.object({
  email: z.email().max(200).transform((e) => e.toLowerCase()),
  code: EmailCode,
  password: z.string().min(8, "Use at least 8 characters").max(200),
});
export type ResetPasswordInput = z.input<typeof ResetPasswordInput>;

export const User = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.enum(ROLES),
  phone: z.string().nullable(),
  city: z.string(),
  orgName: z.string().nullable(),
  donorKind: z.enum(DONOR_KINDS).nullable(),
  verified: z.boolean(),
  /** True once the user has typed the code we emailed them (accounts made before email codes count as confirmed). */
  emailVerified: z.boolean().optional(),
  /** Where the user's verification request stands. The API always sends it. */
  verificationStatus: z.enum(["none", "pending", "approved", "rejected"]).optional(),
  lang: z.enum(LANGS),
  homeLat: z.number().nullable(),
  homeLng: z.number().nullable(),
  notifyRadiusKm: z.number(),
  createdAt: z.string(),
});
export type User = z.infer<typeof User>;

export const UpdateMeInput = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: phone.nullable().optional(),
  city: z.string().trim().min(2).max(80).optional(),
  lang: z.enum(LANGS).optional(),
  homeLat: lat.nullable().optional(),
  homeLng: lng.nullable().optional(),
  notifyRadiusKm: z.number().min(1).max(50).optional(),
});
export type UpdateMeInput = z.infer<typeof UpdateMeInput>;

export const AuthResponse = z.object({
  user: User,
  token: z.string(),
  /** True when this server emails sign-up codes, so an account must confirm its email before posting or claiming. */
  emailVerificationRequired: z.boolean().optional(),
});
export type AuthResponse = z.infer<typeof AuthResponse>;

// ---------- Surplus food listings ----------

/** Food-safety checklist the donor confirms before posting. All four must be true to post cooked food. */
export const SafetyChecklist = z.object({
  preparedAt: isoDate,
  keptCovered: z.boolean(),
  keptAtSafeTemp: z.boolean(),
  noSpoilage: z.boolean(),
  hygienicContainers: z.boolean(),
  allergens: z.array(z.string().trim().min(2).max(30)).max(10).default([]),
});
export type SafetyChecklist = z.infer<typeof SafetyChecklist>;

export const CreateListingInput = z
  .object({
    title: z.string().trim().min(3).max(100),
    description: z.string().trim().max(1000).default(""),
    foodType: z.enum(FOOD_TYPES),
    category: z.enum(FOOD_CATEGORIES),
    servings: z.number().int().min(1).max(5000),
    pickupFrom: isoDate,
    pickupUntil: isoDate,
    bestBefore: isoDate,
    location: Location,
    photos: z.array(z.string().max(300)).max(4).default([]),
    safety: SafetyChecklist,
    showPhoneToVolunteer: z.boolean().default(true),
  })
  .refine((v) => new Date(v.pickupUntil) > new Date(v.pickupFrom), {
    message: "Pickup must end after it starts",
    path: ["pickupUntil"],
  })
  .refine((v) => new Date(v.bestBefore) >= new Date(v.pickupUntil), {
    message: "Food must stay good until pickup ends",
    path: ["bestBefore"],
  })
  .refine(
    (v) =>
      v.category !== "cooked" ||
      (v.safety.keptCovered && v.safety.keptAtSafeTemp && v.safety.noSpoilage && v.safety.hygienicContainers),
    { message: "Cooked food needs every safety check ticked", path: ["safety"] },
  );
export type CreateListingInput = z.input<typeof CreateListingInput>;

export const TimelineEvent = z.object({
  status: z.enum(LISTING_STATUSES),
  at: z.string(),
  by: z.string().nullable(),
  note: z.string().nullable(),
});
export type TimelineEvent = z.infer<typeof TimelineEvent>;

export const Listing = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  foodType: z.enum(FOOD_TYPES),
  category: z.enum(FOOD_CATEGORIES),
  servings: z.number(),
  pickupFrom: z.string(),
  pickupUntil: z.string(),
  bestBefore: z.string(),
  location: Location,
  photos: z.array(z.string()),
  safety: SafetyChecklist,
  status: z.enum(LISTING_STATUSES),
  donor: z.object({
    id: z.string(),
    name: z.string(),
    orgName: z.string().nullable(),
    donorKind: z.enum(DONOR_KINDS).nullable(),
    verified: z.boolean(),
    /** Only shown to the volunteer who claimed it, and only if the donor allows it. */
    phone: z.string().nullable(),
  }),
  claimedBy: z
    .object({ id: z.string(), name: z.string(), orgName: z.string().nullable(), verified: z.boolean() })
    .nullable(),
  servingsDelivered: z.number().nullable(),
  deliveredTo: z.string().nullable(),
  /** Distance from the search point, when the list was searched by location. */
  distanceKm: z.number().nullable(),
  timeline: z.array(TimelineEvent),
  /** Whether the donor lets the claiming volunteer see their phone. Only sent to the donor. */
  showPhoneToVolunteer: z.boolean().optional(),
  createdAt: z.string(),
});
export type Listing = z.infer<typeof Listing>;

export const NearbyQuery = z.object({
  lat: z.coerce.number().pipe(lat),
  lng: z.coerce.number().pipe(lng),
  radiusKm: z.coerce.number().min(0.5).max(50).default(10),
  foodType: z.enum(FOOD_TYPES).optional(),
  /** Vegetarian-only search: returns veg and vegan food. Accepts true/false or "true"/"false" from a query string. */
  vegOnly: z
    .union([z.boolean(), z.enum(["true", "false", "1", "0"])])
    .transform((v) => v === true || v === "true" || v === "1")
    .optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export type NearbyQuery = z.input<typeof NearbyQuery>;

export const DeliverInput = z.object({
  servingsDelivered: z.number().int().min(1).max(5000),
  deliveredTo: z.string().trim().min(2).max(200),
  requestId: z.string().optional(),
  photo: z.string().max(300).optional(),
});
export type DeliverInput = z.infer<typeof DeliverInput>;

export const NoteInput = z.object({ note: z.string().trim().max(300).optional() });

// ---------- Food requests from NGOs and shelters ----------

export const CreateRequestInput = z.object({
  title: z.string().trim().min(3).max(100),
  servingsNeeded: z.number().int().min(1).max(5000),
  neededBy: isoDate,
  foodType: z.enum(FOOD_TYPES).optional(),
  location: Location,
  notes: z.string().trim().max(500).default(""),
});
export type CreateRequestInput = z.input<typeof CreateRequestInput>;

export const FoodRequest = z.object({
  id: z.string(),
  title: z.string(),
  servingsNeeded: z.number(),
  servingsReceived: z.number(),
  neededBy: z.string(),
  foodType: z.enum(FOOD_TYPES).nullable(),
  location: Location,
  notes: z.string(),
  status: z.enum(REQUEST_STATUSES),
  ngo: z.object({ id: z.string(), name: z.string(), orgName: z.string().nullable(), verified: z.boolean() }),
  distanceKm: z.number().nullable(),
  createdAt: z.string(),
});
export type FoodRequest = z.infer<typeof FoodRequest>;

// ---------- Verification, notifications, impact ----------

export const VerificationInput = z.object({
  /** NGO registration (e.g. Darpan ID or society/trust number), or FSSAI licence for food businesses. */
  registrationNumber: z.string().trim().min(3).max(60),
  fssaiNumber: z.string().trim().regex(/^\d{14}$/, "FSSAI numbers have 14 digits").optional(),
  website: z.url().max(200).optional(),
  note: z.string().trim().max(500).default(""),
});
export type VerificationInput = z.input<typeof VerificationInput>;

export const Verification = z.object({
  id: z.string(),
  user: z.object({ id: z.string(), name: z.string(), orgName: z.string().nullable(), role: z.enum(ROLES), city: z.string() }),
  registrationNumber: z.string(),
  fssaiNumber: z.string().nullable(),
  website: z.string().nullable(),
  note: z.string(),
  status: z.enum(["pending", "approved", "rejected"]),
  createdAt: z.string(),
});
export type Verification = z.infer<typeof Verification>;

export const Notification = z.object({
  id: z.string(),
  kind: z.string(),
  title: z.string(),
  body: z.string(),
  link: z.string().nullable(),
  read: z.boolean(),
  createdAt: z.string(),
});
export type Notification = z.infer<typeof Notification>;

export const Impact = z.object({
  mealsDelivered: z.number(),
  donationsCompleted: z.number(),
  activeDonors: z.number(),
  activeVolunteers: z.number(),
  ngosVerified: z.number(),
  /** Rough estimate: servings x 0.4 kg. The factor is shown next to the number on the page. */
  foodSavedKg: z.number(),
  cities: z.array(z.object({ city: z.string(), meals: z.number() })),
  last30Days: z.array(z.object({ day: z.string(), meals: z.number() })),
});
export type Impact = z.infer<typeof Impact>;

/** Shape of `details` on a 400 validation_error. */
export const ValidationIssue = z.object({ path: z.string(), code: z.string(), message: z.string() });
export type ValidationIssue = z.infer<typeof ValidationIssue>;

export const ApiError = z.object({
  error: z.string(),
  message: z.string(),
  details: z.unknown().optional(),
});
export type ApiError = z.infer<typeof ApiError>;
