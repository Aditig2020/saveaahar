import type { Impact } from "@saveaahar/shared";
import type { FastifyPluginAsync } from "fastify";
import type { Deps } from "../app.js";
import { KG_PER_SERVING } from "../services/listings.js";

/** Public impact numbers. Meals = delivered servings plus imported history; food saved = meals x 0.4 kg. */
export const impactRoutes =
  (deps: Deps): FastifyPluginAsync =>
  async (app) => {
    const { pool } = deps;

    app.get("/impact", async (): Promise<Impact> => {
      const [totals, cities, days] = await Promise.all([
        pool.query<{
          delivered_meals: number;
          delivered_count: number;
          history_meals: number;
          history_count: number;
          active_donors: number;
          active_volunteers: number;
          ngos_verified: number;
        }>(`
          SELECT
            (SELECT coalesce(sum(servings_delivered), 0) FROM listings WHERE status = 'delivered') AS delivered_meals,
            (SELECT count(*) FROM listings WHERE status = 'delivered') AS delivered_count,
            (SELECT coalesce(sum(meals), 0) FROM impact_history) AS history_meals,
            (SELECT count(*) FROM impact_history) AS history_count,
            (SELECT count(DISTINCT donor_id) FROM listings) AS active_donors,
            (SELECT count(DISTINCT claimed_by) FROM listings WHERE claimed_by IS NOT NULL) AS active_volunteers,
            (SELECT count(*) FROM users WHERE role = 'ngo' AND verified) AS ngos_verified`),
        pool.query<{ city: string; meals: number }>(`
          SELECT city, sum(meals) AS meals FROM (
            SELECT u.city, coalesce(l.servings_delivered, 0) AS meals
              FROM listings l JOIN users u ON u.id = l.donor_id
             WHERE l.status = 'delivered'
            UNION ALL
            SELECT city, meals FROM impact_history
          ) x
          GROUP BY city
          ORDER BY meals DESC, city`),
        pool.query<{ day: string; meals: number }>(`
          WITH days AS (
            SELECT generate_series((now() AT TIME ZONE 'UTC')::date - 29, (now() AT TIME ZONE 'UTC')::date, interval '1 day')::date AS day
          ),
          meals AS (
            SELECT (coalesce(delivered_at, updated_at) AT TIME ZONE 'UTC')::date AS day, coalesce(servings_delivered, 0) AS meals
              FROM listings WHERE status = 'delivered'
            UNION ALL
            SELECT day, meals FROM impact_history
          )
          SELECT to_char(d.day, 'YYYY-MM-DD') AS day, coalesce(sum(m.meals), 0) AS meals
            FROM days d LEFT JOIN meals m ON m.day = d.day
           GROUP BY d.day ORDER BY d.day`),
      ]);
      const t = totals.rows[0]!;
      const meals = t.delivered_meals + t.history_meals;
      return {
        mealsDelivered: meals,
        donationsCompleted: t.delivered_count + t.history_count,
        activeDonors: t.active_donors,
        activeVolunteers: t.active_volunteers,
        ngosVerified: t.ngos_verified,
        foodSavedKg: Math.round(meals * KG_PER_SERVING),
        cities: cities.rows.map((c) => ({ city: c.city, meals: c.meals })),
        last30Days: days.rows.map((d) => ({ day: d.day, meals: d.meals })),
      };
    });
  };
