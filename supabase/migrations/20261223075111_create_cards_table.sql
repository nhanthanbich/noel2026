/*
# Create cards table for published Christmas cards

1. Plain-English explanation
This app lets anyone open a Studio page, personalize a Christmas card (text, wishes, photos), then publish it to get a public read-only link like /123456789. This migration creates the single table that stores each published card.

2. New Tables
- `cards`
  - `slug` (bigint, primary key): the random 9-digit number used in the public URL.
  - `config` (jsonb, not null): the full card configuration (all texts, wishes list, photo URLs in order).
  - `created_at` (timestamp): when the card was published.

There is no sign-in / accounts in this product, so the table is single-tenant with no user_id column.

3. Security
- Enable RLS on `cards`.
- Grant SELECT to `anon` + `authenticated` so the public card page can read published cards through the Data API.
- Grant nothing for writes to `anon`: publishing is done through an Edge Function that uses the service role (bypasses RLS but still needs explicit grants — the function's own migration/grants cover that). This prevents random visitors from overwriting or deleting published cards directly from the browser.
- Policies: anon/authenticated can only SELECT rows; inserts, updates and deletes are denied to anon/authenticated.

4. Important notes
- Writes happen only from server-side code (Edge Function) using the service role key, which needs explicit GRANT even though it bypasses RLS.
- The slug is generated client-side (random 9-digit number) and uniqueness is guaranteed by the primary key plus retry on conflict.
*/

CREATE TABLE IF NOT EXISTS cards (
  slug bigint PRIMARY KEY CHECK (slug >= 100000000 AND slug <= 999999999),
  config jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE cards ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON cards TO anon, authenticated;
GRANT SELECT, INSERT ON cards TO service_role;

DROP POLICY IF EXISTS "cards_select_public" ON cards;
CREATE POLICY "cards_select_public"
ON cards FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "cards_insert_service" ON cards;
CREATE POLICY "cards_insert_service"
ON cards FOR INSERT
TO service_role
WITH CHECK (true);
