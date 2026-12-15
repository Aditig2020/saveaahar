import { Counter, Gauge, Histogram, Registry, collectDefaultMetrics } from "prom-client";

/*
 * One registry per process. Metric objects are module singletons so building several Fastify
 * apps in one process (tests) never registers a metric twice.
 */
export const registry = new Registry();
collectDefaultMetrics({ register: registry, prefix: "saveaahar_" });

export const httpRequestDuration = new Histogram({
  name: "saveaahar_http_request_duration_seconds",
  help: "HTTP request duration in seconds, labelled by route template (not raw URL).",
  labelNames: ["method", "route", "status_code"] as const,
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [registry],
});

export const listingsCreated = new Counter({
  name: "saveaahar_listings_created_total",
  help: "Food listings posted by donors.",
  registers: [registry],
});

export const listingsClaimed = new Counter({
  name: "saveaahar_listings_claimed_total",
  help: "Successful claims on listings.",
  registers: [registry],
});

export const listingsDelivered = new Counter({
  name: "saveaahar_listings_delivered_total",
  help: "Listings marked delivered.",
  registers: [registry],
});

export const servingsDelivered = new Counter({
  name: "saveaahar_servings_delivered_total",
  help: "Servings (meals) delivered.",
  registers: [registry],
});

export const claimConflicts = new Counter({
  name: "saveaahar_claim_conflicts_total",
  help: "Claims that lost the race (409 already_claimed).",
  registers: [registry],
});

export const notificationsSent = new Counter({
  name: "saveaahar_notifications_sent_total",
  help: "Notifications by channel (in_app, email, telegram, webpush) and result (created, sent, failed, retry, skipped).",
  labelNames: ["channel", "result"] as const,
  registers: [registry],
});

export const listingsExpired = new Counter({
  name: "saveaahar_listings_expired_total",
  help: "Listings expired by the worker.",
  labelNames: ["from_status"] as const,
  registers: [registry],
});

export const claimsReleased = new Counter({
  name: "saveaahar_stale_claims_released_total",
  help: "Claims released by the worker because pickup did not happen in time.",
  registers: [registry],
});

export const workerLastRun = new Gauge({
  name: "saveaahar_worker_last_run_timestamp_seconds",
  help: "Unix time of the worker's last completed loop. Alert if it stops moving.",
  registers: [registry],
});

export const workerRunDuration = new Histogram({
  name: "saveaahar_worker_run_duration_seconds",
  help: "Duration of one worker loop.",
  buckets: [0.01, 0.05, 0.1, 0.5, 1, 5, 15, 60],
  registers: [registry],
});

export const workerErrors = new Counter({
  name: "saveaahar_worker_errors_total",
  help: "Worker steps that threw.",
  labelNames: ["step"] as const,
  registers: [registry],
});

export const buildInfo = new Gauge({
  name: "saveaahar_build_info",
  help: "Always 1. Labels carry the running version and whether demo fault injection is on.",
  labelNames: ["version", "component", "fault_injection"] as const,
  registers: [registry],
});
