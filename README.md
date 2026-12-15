# SaveAahar

**Leftover food, picked up before it goes to waste.** Restaurants, marriage halls and hostels post food
they can't use. Nearby volunteers claim it and carry it to NGOs and shelters that have asked for meals.

SaveAahar started as a college team project and never went live. This is a full rebuild, made to run in
production: an API a future mobile app can use as is, a fast installable web app, and the delivery
pipeline, monitoring and canary releases around it.

## What people can do

| Role | Can |
|---|---|
| Donor (restaurant, hall, hostel, home) | Post food with photo, servings, veg or non-veg, and a pickup window; see who is coming |
| Volunteer | See food near them on a map, claim it, mark it picked up and delivered |
| NGO or shelter | Post a need ("40 meals by 8 PM"), see food nearby, receive deliveries |
| Admin | Verify organisations so people know who they are dealing with |

Food whose pickup window has passed expires on its own. A claim nobody picks up is released after 90
minutes so someone else can take it. Everyone gets in-app notifications, and optionally email, Telegram
or web push. The impact page counts meals saved.

## How it's built

```mermaid
flowchart LR
  web[Web app: React, PWA, Leaflet map] -->|/api/v1| api[API: Fastify, Node 22]
  mobile[Future mobile app] -.->|same API and types| api
  api --> db[(Postgres 16, distance search)]
  worker[Worker] --> db
  worker --> notify[Email, Telegram, web push]
  api -->|/metrics| prom[Prometheus]
  worker -->|/metrics| prom
```

- `packages/shared`: the API contract as zod schemas and a typed client, shared by the web app and any
  future mobile app.
- `apps/api`: REST API. Signup and login (bcrypt, JWT in an HttpOnly cookie or a Bearer token), distance
  search with Postgres earthdistance, race-safe claiming, rate limits, structured logs, Prometheus metrics.
- `apps/api` worker: expires food, releases stale claims and sends notifications from an outbox table
  (`FOR UPDATE SKIP LOCKED`, so extra workers never double-send).
- `apps/web`: React 19 + Vite, installable, works on phones first. `VITE_MOCK=1` runs it with no backend.

## Run it

With Docker (everything, with demo data):

```bash
docker compose up --build
# open http://localhost:8081 and log in as volunteer@demo.saveaahar.in / password123
# other demo accounts: donor@, hall@, ngo@, admin@ (same domain and password)
```

For development:

```bash
npm ci
npm run build -w @saveaahar/shared
apps/api/scripts/test-db.sh start                 # local Postgres 16 on port 5433
# On a Mac: brew install postgresql@16, then PGBIN=$(brew --prefix postgresql@16)/bin apps/api/scripts/test-db.sh start
cp apps/api/.env.example apps/api/.env
npm run build -w @saveaahar/api && npm run migrate -w @saveaahar/api && npm run seed -w @saveaahar/api
npm run dev -w @saveaahar/api                     # API on :8080
npm run dev -w @saveaahar/web                     # web app on :5173
```

Tests: `npm test` (API tests need `TEST_DATABASE_URL`, for example
`postgres://postgres@127.0.0.1:5433/saveaahar_test`).

## Delivery

| Workflow | What it does |
|---|---|
| `ci.yml` | Lint, type checks, tests against a real Postgres, dependency audit, Dockerfile lint, Helm lint, kubeconform, promtool on the alert rules |
| `codeql.yml` | Code scanning |
| `release.yml` | On `main`: Trivy scan (fails on fixable high or critical), amd64 + arm64 images to GHCR, SBOM, provenance, cosign signature; then a pull request to the platform repo with the new tag |
| `e2e.yml` | A real kind cluster: installs Argo Rollouts and Prometheus, ships v1, promotes v2 through the canary, then ships a faulty v3 and checks it is rolled back automatically |

To let the release open pull requests on the platform repo, add a fine-grained token that can write
contents and pull requests on that one repo as the `GITOPS_REPO_TOKEN` secret here. Without it the release
still builds and signs images and prints the tag to deploy.

## Deploying

`deploy/helm/saveaahar` is the chart: an Argo Rollouts canary for the API with automatic analysis
against Prometheus, a worker, the web front end, Postgres, a migration Job per release, network
policies, disruption budgets, autoscaling, ServiceMonitors, SLO burn-rate alerts and a Grafana
dashboard. It runs on the [k8s-gitops-platform](https://github.com/Aditig2020/k8s-gitops-platform), which
deploys it with Argo CD on a laptop or live on Oracle Cloud.

`/version` reports the running version, which the incident assistant uses when it explains an alert.
`FAULT_ERROR_RATE` and `FAULT_LATENCY_MS` exist only to demonstrate a bad release and are off by default.

## Credits

The original SaveAahar was built by a team of five students. This rebuild keeps the name and the
problem it set out to solve.
