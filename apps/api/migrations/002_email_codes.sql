-- Email codes: confirm an email address at sign-up, and reset a forgotten password.

-- NULL until the user types the code we emailed them. Accounts made before this migration
-- never had a way to confirm, so they count as confirmed rather than being locked out.
ALTER TABLE users ADD COLUMN email_verified_at timestamptz;
UPDATE users SET email_verified_at = created_at;

CREATE TABLE email_codes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose     text NOT NULL CHECK (purpose IN ('verify_email', 'reset_password')),
  -- HMAC of the code; the code itself is never stored.
  code_hash   text NOT NULL,
  attempts    integer NOT NULL DEFAULT 0,
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX email_codes_user_idx ON email_codes (user_id, purpose, created_at DESC);
