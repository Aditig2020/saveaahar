import type { Verification } from "@saveaahar/shared";
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import type { Deps } from "../app.js";
import { withTransaction } from "../db/pool.js";
import { requireRole } from "../lib/auth.js";
import { fail, isUuid, parse } from "../lib/errors.js";
import { notify } from "../services/notify.js";

export const VERIFICATION_SELECT = `
  SELECT v.*, u.name AS u_name, u.org_name AS u_org_name, u.role AS u_role, u.city AS u_city
    FROM verifications v
    JOIN users u ON u.id = v.user_id`;

export interface VerificationRow {
  id: string;
  user_id: string;
  registration_number: string;
  fssai_number: string | null;
  website: string | null;
  note: string;
  status: Verification["status"];
  created_at: Date;
  u_name: string;
  u_org_name: string | null;
  u_role: Verification["user"]["role"];
  u_city: string;
}

export function toVerification(r: VerificationRow): Verification {
  return {
    id: r.id,
    user: { id: r.user_id, name: r.u_name, orgName: r.u_org_name, role: r.u_role, city: r.u_city },
    registrationNumber: r.registration_number,
    fssaiNumber: r.fssai_number,
    website: r.website,
    note: r.note,
    status: r.status,
    createdAt: r.created_at.toISOString(),
  };
}

const DecideInput = z.object({ approve: z.boolean() });

export const adminRoutes =
  (deps: Deps): FastifyPluginAsync =>
  async (app) => {
    const { pool } = deps;

    app.get("/admin/verifications", async (req) => {
      requireRole(req, "admin");
      const { rows } = await pool.query<VerificationRow>(`${VERIFICATION_SELECT} ORDER BY v.created_at DESC`);
      return { verifications: rows.map(toVerification) };
    });

    app.post<{ Params: { id: string } }>("/admin/verifications/:id", async (req) => {
      const admin = requireRole(req, "admin");
      const id = req.params.id;
      const { approve } = parse(DecideInput, req.body);
      const verification = await withTransaction(pool, async (db) => {
        const { rows } = isUuid(id)
          ? await db.query<{ status: string; user_id: string }>("SELECT status, user_id FROM verifications WHERE id = $1 FOR UPDATE", [id])
          : { rows: [] };
        const v = rows[0];
        if (!v) fail(404, "not_found", "Verification not found");
        if (v.status !== "pending") fail(409, "already_decided", "This request was already decided");
        await db.query("UPDATE verifications SET status = $2, decided_by = $3, decided_at = now() WHERE id = $1", [
          id,
          approve ? "approved" : "rejected",
          admin.id,
        ]);
        await db.query("UPDATE users SET verified = $2, updated_at = now() WHERE id = $1", [v.user_id, approve]);
        await notify(db, {
          userId: v.user_id,
          kind: "verification",
          title: approve ? "You're verified" : "Verification not approved",
          body: approve ? "Your account now shows a verified badge." : "Please check your details and try again.",
          link: "/profile",
        });
        const { rows: out } = await db.query<VerificationRow>(`${VERIFICATION_SELECT} WHERE v.id = $1`, [id]);
        return toVerification(out[0]!);
      });
      return { verification };
    });
  };
