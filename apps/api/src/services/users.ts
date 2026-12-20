import type { User } from "@saveaahar/shared";
import type { Queryable } from "../db/pool.js";

export const USER_SELECT = `
  SELECT u.*,
         (SELECT v.status FROM verifications v WHERE v.user_id = u.id ORDER BY v.created_at DESC LIMIT 1) AS latest_verification
    FROM users u`;

export interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: User["role"];
  phone: string | null;
  city: string;
  org_name: string | null;
  donor_kind: User["donorKind"];
  verified: boolean;
  lang: User["lang"];
  home_lat: number | null;
  home_lng: number | null;
  notify_radius_km: number;
  email_verified_at: Date | null;
  created_at: Date;
  latest_verification: "pending" | "approved" | "rejected" | null;
}

/** Public shape of a user. Never includes the password hash or channel secrets. */
export function toUser(row: UserRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    phone: row.phone,
    city: row.city,
    orgName: row.org_name,
    donorKind: row.donor_kind,
    verified: row.verified,
    emailVerified: row.email_verified_at !== null,
    verificationStatus: row.verified ? "approved" : (row.latest_verification ?? "none"),
    lang: row.lang,
    homeLat: row.home_lat,
    homeLng: row.home_lng,
    notifyRadiusKm: row.notify_radius_km,
    createdAt: row.created_at.toISOString(),
  };
}

export async function getUser(db: Queryable, id: string): Promise<UserRow | null> {
  const { rows } = await db.query<UserRow>(`${USER_SELECT} WHERE u.id = $1`, [id]);
  return rows[0] ?? null;
}
