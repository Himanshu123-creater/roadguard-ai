-- ============================================================================
-- ROADGUARD AI — Additive Migration for Public Accident Reporting
-- ============================================================================
-- IMPORTANT:
--   - Additive only: does NOT overwrite schema.sql or weaken existing RLS.
--   - Do NOT execute until reviewed.
-- ============================================================================

-- 1. Add optional public-reporting metadata columns to public.accidents
ALTER TABLE public.accidents
  ADD COLUMN IF NOT EXISTS location_name TEXT
    CHECK (location_name IS NULL OR char_length(trim(location_name)) > 0),
  ADD COLUMN IF NOT EXISTS image_path TEXT,
  ADD COLUMN IF NOT EXISTS submission_source TEXT NOT NULL DEFAULT 'authenticated'
    CHECK (submission_source IN ('authenticated', 'public'));

CREATE INDEX IF NOT EXISTS idx_accidents_submission_source
  ON public.accidents (submission_source);

-- 2. Private Storage bucket for optional accident images
--    Public access is disabled (public = false). Uploads are performed only
--    server-side by the submit-public-accident Edge Function.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'accident-images',
  'accident-images',
  false,
  5242880, -- 5 MB
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- 3. Server-side rate-limit tracking table (only accessible via service_role)
CREATE TABLE IF NOT EXISTS public.public_submission_rate_limits (
  ip_hash TEXT PRIMARY KEY,
  window_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  request_count INTEGER NOT NULL DEFAULT 1 CHECK (request_count >= 1)
);

ALTER TABLE public.public_submission_rate_limits ENABLE ROW LEVEL SECURITY;

-- Intentionally NO anon or authenticated RLS policies on
-- public_submission_rate_limits: only the Edge Function (service_role) can access it.

-- 4. Atomic rate-limit check-and-increment RPC (prevents concurrent TOCTOU bypass)
CREATE OR REPLACE FUNCTION public.consume_public_rate_limit(
  p_ip_hash TEXT,
  p_window_seconds INTEGER DEFAULT 600,
  p_max_requests INTEGER DEFAULT 5
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
  v_now TIMESTAMPTZ := now();
BEGIN
  INSERT INTO public.public_submission_rate_limits (ip_hash, window_start, request_count)
  VALUES (p_ip_hash, v_now, 1)
  ON CONFLICT (ip_hash) DO UPDATE
  SET
    window_start = CASE
      WHEN public_submission_rate_limits.window_start <= v_now - make_interval(secs => p_window_seconds)
        THEN v_now
      ELSE public_submission_rate_limits.window_start
    END,
    request_count = CASE
      WHEN public_submission_rate_limits.window_start <= v_now - make_interval(secs => p_window_seconds)
        THEN 1
      ELSE public_submission_rate_limits.request_count + 1
    END
  RETURNING request_count INTO v_count;

  RETURN v_count <= p_max_requests;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_public_rate_limit(TEXT, INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.consume_public_rate_limit(TEXT, INTEGER, INTEGER) TO service_role;
