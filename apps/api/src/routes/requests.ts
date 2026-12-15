import { CreateRequestInput, NearbyQuery } from "@saveaahar/shared";
import type { FastifyPluginAsync } from "fastify";
import type { Deps } from "../app.js";
import { requireRole, requireUser } from "../lib/auth.js";
import { fail, isUuid, parse } from "../lib/errors.js";
import { REQUEST_SELECT, toRequest, type RequestRow } from "../services/listings.js";

type IdParams = { Params: { id: string } };

export const requestRoutes =
  (deps: Deps): FastifyPluginAsync =>
  async (app) => {
    const { pool } = deps;

    const getRequest = async (id: string) => {
      const { rows } = await pool.query<RequestRow>(`${REQUEST_SELECT} WHERE r.id = $1`, [id]);
      return rows[0] ? toRequest(rows[0]) : null;
    };

    // Open requests near a point. A request with no food type accepts anything, so it matches
    // every foodType filter; vegOnly keeps requests that ask for veg or vegan food.
    app.get("/requests", async (req) => {
      const q = parse(NearbyQuery, req.query);
      const { rows } = await pool.query<RequestRow>(
        `SELECT * FROM (
           ${REQUEST_SELECT.replace("SELECT r.*,", "SELECT r.*, earth_distance(ll_to_earth($1, $2), ll_to_earth(r.lat, r.lng)) AS dist_m,")}
            WHERE r.status = 'open'
              AND r.needed_by >= now()
              AND earth_box(ll_to_earth($1, $2), $3::float8 + 50) @> ll_to_earth(r.lat, r.lng)
              AND ($4::text IS NULL OR r.food_type IS NULL OR r.food_type = $4)
              AND (NOT $5::boolean OR r.food_type IN ('veg', 'vegan'))
         ) s
         WHERE round((s.dist_m / 1000)::numeric, 1) <= $6
         ORDER BY s.dist_m, s.created_at DESC
         LIMIT $7`,
        [q.lat, q.lng, q.radiusKm * 1000, q.foodType ?? null, q.vegOnly ?? false, q.radiusKm, q.limit],
      );
      return { requests: rows.map(toRequest) };
    });

    app.post("/requests", async (req, reply) => {
      const u = requireRole(req, "ngo");
      const data = parse(CreateRequestInput, req.body);
      const { rows } = await pool.query<{ id: string }>(
        `INSERT INTO requests (ngo_id, title, servings_needed, needed_by, food_type, address, lat, lng, notes)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
        [u.id, data.title, data.servingsNeeded, data.neededBy, data.foodType ?? null, data.location.address, data.location.lat, data.location.lng, data.notes],
      );
      return reply.status(201).send({ request: await getRequest(rows[0]!.id) });
    });

    app.post<IdParams>("/requests/:id/close", async (req) => {
      const u = requireUser(req);
      const id = req.params.id;
      const { rows } = isUuid(id)
        ? await pool.query<{ ngo_id: string }>("SELECT ngo_id FROM requests WHERE id = $1", [id])
        : { rows: [] };
      const r = rows[0];
      if (!r) fail(404, "not_found", "Request not found");
      if (r.ngo_id !== u.id) fail(403, "forbidden", "Only the NGO that posted this can close it");
      await pool.query("UPDATE requests SET status = 'closed', updated_at = now() WHERE id = $1 AND status = 'open'", [id]);
      return { request: await getRequest(id) };
    });
  };
