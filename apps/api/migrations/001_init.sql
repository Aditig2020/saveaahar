-- SaveAahar initial schema.
-- Geo search uses the cube + earthdistance contrib extensions (no PostGIS): ll_to_earth(lat, lng)
-- turns a point into a cube, earth_box(...) @> ll_to_earth(...) is the GiST-indexable bounding
-- box test and earth_distance(...) gives the exact great-circle distance in metres.

CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS cube;
CREATE EXTENSION IF NOT EXISTS earthdistance;

-- ---------------------------------------------------------------- users
CREATE TABLE users (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name                  text NOT NULL,
  email                 citext NOT NULL UNIQUE,
  password_hash         text NOT NULL,
  role                  text NOT NULL CHECK (role IN ('donor', 'volunteer', 'ngo', 'admin')),
  phone                 text,
  city                  text NOT NULL,
  org_name              text,
  donor_kind            text CHECK (donor_kind IN ('restaurant', 'event', 'marriage_hall', 'hostel_pg', 'caterer', 'household', 'other')),
  verified              boolean NOT NULL DEFAULT false,
  lang                  text NOT NULL DEFAULT 'en' CHECK (lang IN ('en', 'hi')),
  home_lat              double precision CHECK (home_lat BETWEEN -90 AND 90),
  home_lng              double precision CHECK (home_lng BETWEEN -180 AND 180),
  notify_radius_km      double precision NOT NULL DEFAULT 10 CHECK (notify_radius_km > 0),
  -- External notification channels. Both optional; the app works without them.
  telegram_chat_id      text,
  web_push_subscription jsonb,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  CHECK ((home_lat IS NULL) = (home_lng IS NULL))
);

-- "Who lives near this new listing?" for nearby notifications.
CREATE INDEX users_home_earth_idx ON users USING gist (ll_to_earth(home_lat, home_lng))
  WHERE home_lat IS NOT NULL AND role IN ('volunteer', 'ngo');

-- ---------------------------------------------------------------- listings
CREATE TABLE listings (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  donor_id           uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  title              text NOT NULL,
  description        text NOT NULL DEFAULT '',
  food_type          text NOT NULL CHECK (food_type IN ('veg', 'nonveg', 'vegan', 'mixed')),
  category           text NOT NULL CHECK (category IN ('cooked', 'packaged', 'raw', 'bakery', 'fruits')),
  servings           integer NOT NULL CHECK (servings > 0),
  pickup_from        timestamptz NOT NULL,
  pickup_until       timestamptz NOT NULL,
  best_before        timestamptz NOT NULL,
  address            text NOT NULL,
  lat                double precision NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng                double precision NOT NULL CHECK (lng BETWEEN -180 AND 180),
  photos             text[] NOT NULL DEFAULT '{}',
  safety             jsonb NOT NULL,
  show_phone         boolean NOT NULL DEFAULT true,
  status             text NOT NULL DEFAULT 'available'
                     CHECK (status IN ('available', 'claimed', 'picked_up', 'delivered', 'expired', 'cancelled')),
  claimed_by         uuid REFERENCES users (id) ON DELETE SET NULL,
  claimed_at         timestamptz,
  servings_delivered integer CHECK (servings_delivered > 0),
  delivered_to       text,
  delivered_at       timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CHECK (pickup_until > pickup_from),
  CHECK (CASE WHEN status = 'available' THEN claimed_by IS NULL AND claimed_at IS NULL
              WHEN status IN ('claimed', 'picked_up') THEN claimed_by IS NOT NULL
              ELSE true END)
);

CREATE INDEX listings_earth_idx ON listings USING gist (ll_to_earth(lat, lng));
CREATE INDEX listings_available_until_idx ON listings (pickup_until) WHERE status = 'available';
CREATE INDEX listings_claimed_idx ON listings (claimed_at) WHERE status = 'claimed';
CREATE INDEX listings_donor_idx ON listings (donor_id, created_at DESC);
CREATE INDEX listings_claimed_by_idx ON listings (claimed_by) WHERE claimed_by IS NOT NULL;
CREATE INDEX listings_delivered_at_idx ON listings (delivered_at) WHERE status = 'delivered';

-- Status history shown as the listing's timeline.
CREATE TABLE listing_events (
  id         bigserial PRIMARY KEY,
  listing_id uuid NOT NULL REFERENCES listings (id) ON DELETE CASCADE,
  status     text NOT NULL,
  at         timestamptz NOT NULL DEFAULT clock_timestamp(),
  by_user    uuid REFERENCES users (id) ON DELETE SET NULL,
  note       text
);
CREATE INDEX listing_events_listing_idx ON listing_events (listing_id, id);

-- ---------------------------------------------------------------- food requests
CREATE TABLE requests (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ngo_id            uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  title             text NOT NULL,
  servings_needed   integer NOT NULL CHECK (servings_needed > 0),
  servings_received integer NOT NULL DEFAULT 0 CHECK (servings_received >= 0),
  needed_by         timestamptz NOT NULL,
  food_type         text CHECK (food_type IN ('veg', 'nonveg', 'vegan', 'mixed')),
  address           text NOT NULL,
  lat               double precision NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng               double precision NOT NULL CHECK (lng BETWEEN -180 AND 180),
  notes             text NOT NULL DEFAULT '',
  status            text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'fulfilled', 'closed')),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX requests_earth_idx ON requests USING gist (ll_to_earth(lat, lng)) WHERE status = 'open';
CREATE INDEX requests_ngo_idx ON requests (ngo_id, created_at DESC);
CREATE INDEX requests_open_needed_by_idx ON requests (needed_by) WHERE status = 'open';

-- ---------------------------------------------------------------- verification
CREATE TABLE verifications (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  registration_number text NOT NULL,
  fssai_number        text,
  website             text,
  note                text NOT NULL DEFAULT '',
  status              text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  decided_by          uuid REFERENCES users (id) ON DELETE SET NULL,
  decided_at          timestamptz,
  created_at          timestamptz NOT NULL DEFAULT clock_timestamp()
);
-- At most one pending request per user.
CREATE UNIQUE INDEX verifications_one_pending_idx ON verifications (user_id) WHERE status = 'pending';
CREATE INDEX verifications_user_idx ON verifications (user_id, created_at DESC);

-- ---------------------------------------------------------------- notifications
-- In-app notifications, written synchronously by the API and read by GET /me/notifications.
CREATE TABLE notifications (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  kind       text NOT NULL,
  title      text NOT NULL,
  body       text NOT NULL,
  link       text,
  read       boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX notifications_user_idx ON notifications (user_id, created_at DESC);
CREATE INDEX notifications_unread_idx ON notifications (user_id) WHERE NOT read;

-- Transactional outbox for external channels (email, telegram, web push), drained by the worker.
CREATE TABLE outbox (
  id              bigserial PRIMARY KEY,
  notification_id uuid REFERENCES notifications (id) ON DELETE CASCADE,
  user_id         uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  channel         text NOT NULL CHECK (channel IN ('email', 'telegram', 'webpush')),
  status          text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'skipped')),
  attempts        integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  last_error      text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  processed_at    timestamptz
);
CREATE INDEX outbox_pending_idx ON outbox (next_attempt_at, id) WHERE status = 'pending';

-- ---------------------------------------------------------------- impact
-- Meals delivered before a listing existed in this system (imports, demo history).
CREATE TABLE impact_history (
  id    bigserial PRIMARY KEY,
  day   date NOT NULL,
  city  text NOT NULL,
  meals integer NOT NULL CHECK (meals >= 0),
  -- 'import' for real historical data, 'demo' for rows the seed script owns.
  source text NOT NULL DEFAULT 'import'
);
CREATE INDEX impact_history_day_idx ON impact_history (day);
