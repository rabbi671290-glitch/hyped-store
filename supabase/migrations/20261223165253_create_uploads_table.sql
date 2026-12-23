/*
# Create uploads table for admin image uploads

1. New Tables
- `uploads` — stores admin-uploaded images as base64 rows.
  - `name` (text, primary key): generated filename with extension.
  - `mime` (text): image mime type (image/jpeg, image/png, image/webp).
  - `data` (text): base64-encoded image bytes (max 8MB).
  - `created_at` (timestamptz).

2. Security
- RLS enabled; no public policies (the table is intentionally not reachable
  from the browser directly). The store-api server function reads and writes
  it with the service role.
- Grant all on uploads to service_role only.

3. Notes
- Served back to browsers through the /store-api/uploads/:name function route.
*/

CREATE TABLE IF NOT EXISTS uploads (
  name text PRIMARY KEY,
  mime text NOT NULL,
  data text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE uploads ENABLE ROW LEVEL SECURITY;

GRANT ALL ON uploads TO service_role;