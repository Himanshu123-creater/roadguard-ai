-- ============================================================================
-- ROADGUARD AI — Milestone 1: Additive Migration for AI Severity Assessments
--                & Immutable Human Review Audit History
-- ============================================================================
-- IMPORTANT:
--   - Additive only: preserves schema.sql, public_reporting.sql, and all
--     existing RLS policies.
--   - Do NOT execute until reviewed.
--   - Idempotent where safe; all triggers and policies use DROP ... IF EXISTS.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. public.accident_ai_assessments (Immutable Versioned AI Advisory Records)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.accident_ai_assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  accident_id UUID NOT NULL REFERENCES public.accidents(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL CHECK (version_number >= 1),
  is_latest BOOLEAN NOT NULL DEFAULT true,
  source_updated_at TIMESTAMPTZ NOT NULL,
  ai_severity TEXT
    CHECK (ai_severity IS NULL OR ai_severity IN ('low', 'moderate', 'high', 'critical')),
  priority_tier TEXT NOT NULL
    CHECK (priority_tier IN ('INSUFFICIENT_INFO', 'STANDARD_REVIEW', 'URGENT_REVIEW', 'IMMEDIATE_REVIEW')),
  confidence TEXT NOT NULL
    CHECK (confidence IN ('low', 'medium', 'high')),
  insufficient_evidence BOOLEAN NOT NULL DEFAULT false,
  reasoning_summary TEXT NOT NULL CHECK (char_length(trim(reasoning_summary)) > 0),
  reported_facts JSONB NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(reported_facts) = 'array'),
  ai_inferences JSONB NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(ai_inferences) = 'array'),
  unknown_information JSONB NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(unknown_information) = 'array'),
  model_name TEXT NOT NULL CHECK (char_length(trim(model_name)) > 0),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT uq_ai_assessments_accident_version
    UNIQUE (accident_id, version_number),

  CONSTRAINT chk_ai_insufficient_severity CHECK (
    (insufficient_evidence = true AND priority_tier = 'INSUFFICIENT_INFO' AND ai_severity IS NULL)
    OR (insufficient_evidence = false AND priority_tier <> 'INSUFFICIENT_INFO' AND ai_severity IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_ai_assessment_latest
  ON public.accident_ai_assessments (accident_id)
  WHERE is_latest = true;

CREATE INDEX IF NOT EXISTS idx_ai_assessments_accident_version
  ON public.accident_ai_assessments (accident_id, version_number DESC);

CREATE INDEX IF NOT EXISTS idx_ai_assessments_priority_latest
  ON public.accident_ai_assessments (priority_tier)
  WHERE is_latest = true;

-- ----------------------------------------------------------------------------
-- 2. public.accident_assessment_reviews (Append-Only Human Decision Audit Log)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.accident_assessment_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  review_seq BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL UNIQUE,
  assessment_id UUID NOT NULL REFERENCES public.accident_ai_assessments(id) ON DELETE CASCADE,
  accident_id UUID NOT NULL REFERENCES public.accidents(id) ON DELETE CASCADE,
  decision TEXT NOT NULL
    CHECK (decision IN ('confirmed', 'overridden', 'flagged_insufficient')),
  verified_severity TEXT,
  review_notes TEXT
    CHECK (review_notes IS NULL OR char_length(review_notes) <= 2000),
  reviewed_by UUID NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT chk_review_decision_severity CHECK (
    (decision = 'flagged_insufficient' AND verified_severity IS NULL)
    OR (
      decision IN ('confirmed', 'overridden')
      AND verified_severity IN ('low', 'moderate', 'high', 'critical')
    )
  )
);

CREATE INDEX IF NOT EXISTS idx_assessment_reviews_accident_seq
  ON public.accident_assessment_reviews (accident_id, review_seq DESC);

CREATE INDEX IF NOT EXISTS idx_assessment_reviews_assessment_id
  ON public.accident_assessment_reviews (assessment_id);

-- ----------------------------------------------------------------------------
-- 3. public.ai_assessment_rate_limits (Per-User Gemini API Quota Tracking)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ai_assessment_rate_limits (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  window_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  request_count INTEGER NOT NULL DEFAULT 1 CHECK (request_count >= 1)
);

-- ----------------------------------------------------------------------------
-- 4. Append-Only & Immutability Triggers
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_ai_assessments()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF current_user IN ('anon', 'authenticated', 'service_role') THEN
      RAISE EXCEPTION 'accident_ai_assessments is immutable; deletes are prohibited.';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    -- Enforced unconditionally for all roles (including SECURITY DEFINER / owner)
    IF current_setting('roadguard.internal_version_flip', true) IS DISTINCT FROM 'on' THEN
      RAISE EXCEPTION 'accident_ai_assessments is immutable; direct updates are prohibited.';
    END IF;

    IF NOT (OLD.is_latest = true AND NEW.is_latest = false) THEN
      RAISE EXCEPTION 'Only true-to-false is_latest transitions are permitted.';
    END IF;

    IF NEW.id IS DISTINCT FROM OLD.id
      OR NEW.accident_id IS DISTINCT FROM OLD.accident_id
      OR NEW.version_number IS DISTINCT FROM OLD.version_number
      OR NEW.source_updated_at IS DISTINCT FROM OLD.source_updated_at
      OR NEW.ai_severity IS DISTINCT FROM OLD.ai_severity
      OR NEW.priority_tier IS DISTINCT FROM OLD.priority_tier
      OR NEW.confidence IS DISTINCT FROM OLD.confidence
      OR NEW.insufficient_evidence IS DISTINCT FROM OLD.insufficient_evidence
      OR NEW.reasoning_summary IS DISTINCT FROM OLD.reasoning_summary
      OR NEW.reported_facts IS DISTINCT FROM OLD.reported_facts
      OR NEW.ai_inferences IS DISTINCT FROM OLD.ai_inferences
      OR NEW.unknown_information IS DISTINCT FROM OLD.unknown_information
      OR NEW.model_name IS DISTINCT FROM OLD.model_name
      OR NEW.created_by IS DISTINCT FROM OLD.created_by
      OR NEW.created_at IS DISTINCT FROM OLD.created_at
    THEN
      RAISE EXCEPTION 'Assessment content columns cannot be modified.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_ai_assessments() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_protect_ai_assessments ON public.accident_ai_assessments;
CREATE TRIGGER trg_protect_ai_assessments
  BEFORE UPDATE OR DELETE ON public.accident_ai_assessments
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_ai_assessments();

CREATE OR REPLACE FUNCTION public.protect_assessment_reviews()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    -- Reviews are strictly append-only for all roles (including table owner)
    RAISE EXCEPTION 'accident_assessment_reviews is append-only; updates are prohibited.';
  END IF;

  IF TG_OP = 'DELETE' AND current_user IN ('anon', 'authenticated', 'service_role') THEN
    RAISE EXCEPTION 'accident_assessment_reviews is append-only; deletes are prohibited.';
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

REVOKE ALL ON FUNCTION public.protect_assessment_reviews() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_immutable_assessment_reviews ON public.accident_assessment_reviews;
CREATE TRIGGER trg_immutable_assessment_reviews
  BEFORE UPDATE OR DELETE ON public.accident_assessment_reviews
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_assessment_reviews();

-- ----------------------------------------------------------------------------
-- 5. Table Privileges & Row Level Security (RLS)
-- ----------------------------------------------------------------------------
REVOKE ALL ON TABLE public.accident_ai_assessments FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.accident_ai_assessments TO authenticated, service_role;

REVOKE ALL ON TABLE public.accident_assessment_reviews FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.accident_assessment_reviews TO authenticated, service_role;

REVOKE ALL ON TABLE public.ai_assessment_rate_limits FROM PUBLIC, anon, authenticated, service_role;

ALTER TABLE public.accident_ai_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accident_assessment_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_assessment_rate_limits ENABLE ROW LEVEL SECURITY;

-- SELECT only for responders, admins, and hospital staff assigned to the accident
DROP POLICY IF EXISTS "Authorized responders and assigned hospital staff can view AI assessments"
  ON public.accident_ai_assessments;
CREATE POLICY "Authorized responders and assigned hospital staff can view AI assessments"
  ON public.accident_ai_assessments
  FOR SELECT
  TO authenticated
  USING (
    public.is_responder_or_admin()
    OR (
      public.is_hospital_staff()
      AND EXISTS (
        SELECT 1
        FROM public.emergency_responses er
        WHERE er.accident_id = accident_ai_assessments.accident_id
          AND er.assigned_hospital_id IS NOT NULL
          AND er.assigned_hospital_id = public.current_user_hospital_id()
      )
    )
  );

DROP POLICY IF EXISTS "Authorized responders and assigned hospital staff can view assessment reviews"
  ON public.accident_assessment_reviews;
CREATE POLICY "Authorized responders and assigned hospital staff can view assessment reviews"
  ON public.accident_assessment_reviews
  FOR SELECT
  TO authenticated
  USING (
    public.is_responder_or_admin()
    OR (
      public.is_hospital_staff()
      AND EXISTS (
        SELECT 1
        FROM public.emergency_responses er
        WHERE er.accident_id = accident_assessment_reviews.accident_id
          AND er.assigned_hospital_id IS NOT NULL
          AND er.assigned_hospital_id = public.current_user_hospital_id()
      )
    )
  );

-- Note: No direct INSERT/UPDATE/DELETE RLS policies exist on either table.
-- All AI assessments are inserted via create_ai_assessment_version (service_role).
-- All human reviews are inserted via submit_accident_assessment_review (authenticated).

-- ----------------------------------------------------------------------------
-- 6. RPC: consume_ai_rate_limit (service_role only)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.consume_ai_rate_limit(
  p_user_id UUID,
  p_window_seconds INTEGER DEFAULT 600,
  p_max_requests INTEGER DEFAULT 10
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
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'p_user_id is required.';
  END IF;
  IF p_window_seconds IS NULL OR p_window_seconds <= 0 THEN
    RAISE EXCEPTION 'p_window_seconds must be positive.';
  END IF;
  IF p_max_requests IS NULL OR p_max_requests <= 0 THEN
    RAISE EXCEPTION 'p_max_requests must be positive.';
  END IF;

  INSERT INTO public.ai_assessment_rate_limits (user_id, window_start, request_count)
  VALUES (p_user_id, v_now, 1)
  ON CONFLICT (user_id) DO UPDATE
  SET
    window_start = CASE
      WHEN public.ai_assessment_rate_limits.window_start <= v_now - make_interval(secs => p_window_seconds)
        THEN v_now
      ELSE public.ai_assessment_rate_limits.window_start
    END,
    request_count = CASE
      WHEN public.ai_assessment_rate_limits.window_start <= v_now - make_interval(secs => p_window_seconds)
        THEN 1
      ELSE public.ai_assessment_rate_limits.request_count + 1
    END
  RETURNING request_count INTO v_count;

  RETURN v_count <= p_max_requests;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_ai_rate_limit(UUID, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_ai_rate_limit(UUID, INTEGER, INTEGER) TO service_role;

-- ----------------------------------------------------------------------------
-- 7. RPC: create_ai_assessment_version (service_role only)
--    Serializes on parent accidents row lock, enforces stale-source check and
--    cooldown/idempotency, then atomically flips is_latest and inserts version.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_ai_assessment_version(
  p_accident_id UUID,
  p_source_updated_at TIMESTAMPTZ,
  p_ai_severity TEXT,
  p_priority_tier TEXT,
  p_confidence TEXT,
  p_insufficient_evidence BOOLEAN,
  p_reasoning_summary TEXT,
  p_reported_facts JSONB,
  p_ai_inferences JSONB,
  p_unknown_information JSONB,
  p_model_name TEXT,
  p_created_by UUID,
  p_cooldown_seconds INTEGER DEFAULT 60
)
RETURNS TABLE (
  assessment_id UUID,
  version_number INTEGER,
  reused BOOLEAN,
  is_stale BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_creator_role TEXT;
  v_current_updated_at TIMESTAMPTZ;
  v_existing_id UUID;
  v_existing_version INTEGER;
  v_next_version INTEGER;
  v_new_id UUID;
BEGIN
  IF p_accident_id IS NULL OR p_source_updated_at IS NULL THEN
    RAISE EXCEPTION 'p_accident_id and p_source_updated_at are required.';
  END IF;
  IF p_created_by IS NULL THEN
    RAISE EXCEPTION 'p_created_by is required.';
  END IF;
  SELECT p.role INTO v_creator_role
  FROM public.profiles p
  WHERE p.id = p_created_by;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Creator profile not found.';
  END IF;
  IF v_creator_role IS NULL OR v_creator_role NOT IN ('responder', 'admin') THEN
    RAISE EXCEPTION 'Only responders and administrators can trigger AI assessments.'
      USING ERRCODE = '42501';
  END IF;
  IF p_cooldown_seconds IS NULL OR p_cooldown_seconds < 0 THEN
    RAISE EXCEPTION 'p_cooldown_seconds must be non-negative.';
  END IF;
  IF p_priority_tier IS NULL OR p_priority_tier NOT IN ('INSUFFICIENT_INFO', 'STANDARD_REVIEW', 'URGENT_REVIEW', 'IMMEDIATE_REVIEW') THEN
    RAISE EXCEPTION 'Invalid priority_tier.';
  END IF;
  IF p_confidence IS NULL OR p_confidence NOT IN ('low', 'medium', 'high') THEN
    RAISE EXCEPTION 'Invalid confidence.';
  END IF;
  IF p_insufficient_evidence IS NULL THEN
    RAISE EXCEPTION 'p_insufficient_evidence is required.';
  END IF;
  IF p_insufficient_evidence THEN
    IF p_priority_tier <> 'INSUFFICIENT_INFO' OR p_ai_severity IS NOT NULL THEN
      RAISE EXCEPTION 'Insufficient evidence assessments must use INSUFFICIENT_INFO and NULL ai_severity.';
    END IF;
  ELSE
    IF p_ai_severity IS NULL THEN
      RAISE EXCEPTION 'p_ai_severity is required when sufficient evidence is present.';
    END IF;
    IF p_priority_tier = 'INSUFFICIENT_INFO' OR p_ai_severity NOT IN ('low', 'moderate', 'high', 'critical') THEN
      RAISE EXCEPTION 'Valid ai_severity is required when sufficient evidence is present.';
    END IF;
  END IF;
  IF char_length(trim(COALESCE(p_reasoning_summary, ''))) = 0 THEN
    RAISE EXCEPTION 'p_reasoning_summary is required.';
  END IF;
  IF char_length(trim(COALESCE(p_model_name, ''))) = 0 THEN
    RAISE EXCEPTION 'p_model_name is required.';
  END IF;

  -- 1. Lock parent accident row first
  SELECT updated_at INTO v_current_updated_at
  FROM public.accidents
  WHERE id = p_accident_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Accident not found.';
  END IF;

  -- 2. Stale-source check while holding lock
  IF v_current_updated_at IS DISTINCT FROM p_source_updated_at THEN
    RETURN QUERY SELECT NULL::UUID, NULL::INTEGER, FALSE, TRUE;
    RETURN;
  END IF;

  -- 3. Recheck cooldown / existing latest assessment while holding lock
  SELECT a.id, a.version_number
  INTO v_existing_id, v_existing_version
  FROM public.accident_ai_assessments a
  WHERE a.accident_id = p_accident_id
    AND a.is_latest = true
    AND a.source_updated_at = p_source_updated_at
    AND a.created_at > now() - make_interval(secs => p_cooldown_seconds);

  IF v_existing_id IS NOT NULL THEN
    RETURN QUERY SELECT v_existing_id, v_existing_version, TRUE, FALSE;
    RETURN;
  END IF;

  -- 4. Compute next version and atomically flip is_latest
  SELECT COALESCE(MAX(a.version_number), 0) + 1
  INTO v_next_version
  FROM public.accident_ai_assessments a
  WHERE a.accident_id = p_accident_id;

  PERFORM set_config('roadguard.internal_version_flip', 'on', true);

  UPDATE public.accident_ai_assessments
  SET is_latest = false
  WHERE accident_id = p_accident_id
    AND is_latest = true;

  INSERT INTO public.accident_ai_assessments (
    accident_id,
    version_number,
    is_latest,
    source_updated_at,
    ai_severity,
    priority_tier,
    confidence,
    insufficient_evidence,
    reasoning_summary,
    reported_facts,
    ai_inferences,
    unknown_information,
    model_name,
    created_by
  )
  VALUES (
    p_accident_id,
    v_next_version,
    true,
    p_source_updated_at,
    p_ai_severity,
    p_priority_tier,
    p_confidence,
    p_insufficient_evidence,
    trim(p_reasoning_summary),
    COALESCE(p_reported_facts, '[]'::jsonb),
    COALESCE(p_ai_inferences, '[]'::jsonb),
    COALESCE(p_unknown_information, '[]'::jsonb),
    trim(p_model_name),
    p_created_by
  )
  RETURNING id INTO v_new_id;

  RETURN QUERY SELECT v_new_id, v_next_version, FALSE, FALSE;
END;
$$;

REVOKE ALL ON FUNCTION public.create_ai_assessment_version(
  UUID, TIMESTAMPTZ, TEXT, TEXT, TEXT, BOOLEAN, TEXT, JSONB, JSONB, JSONB, TEXT, UUID, INTEGER
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_ai_assessment_version(
  UUID, TIMESTAMPTZ, TEXT, TEXT, TEXT, BOOLEAN, TEXT, JSONB, JSONB, JSONB, TEXT, UUID, INTEGER
) TO service_role;

-- ----------------------------------------------------------------------------
-- 8. RPC: submit_accident_assessment_review (authenticated responders/admins)
--    Serializes concurrent reviews per accident via FOR UPDATE so review_seq
--    allocation order matches transaction commit order.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.submit_accident_assessment_review(
  p_accident_id UUID,
  p_assessment_id UUID,
  p_decision TEXT,
  p_verified_severity TEXT DEFAULT NULL,
  p_review_notes TEXT DEFAULT NULL
)
RETURNS public.accident_assessment_reviews
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_notes TEXT;
  v_accident_updated_at TIMESTAMPTZ;
  v_is_latest BOOLEAN;
  v_source_updated_at TIMESTAMPTZ;
  v_inserted public.accident_assessment_reviews;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  IF NOT public.is_responder_or_admin() THEN
    RAISE EXCEPTION 'Only responders and administrators can submit assessment reviews.'
      USING ERRCODE = '42501';
  END IF;

  IF p_accident_id IS NULL OR p_assessment_id IS NULL THEN
    RAISE EXCEPTION 'p_accident_id and p_assessment_id are required.';
  END IF;

  IF p_decision IS NULL OR p_decision NOT IN ('confirmed', 'overridden', 'flagged_insufficient') THEN
    RAISE EXCEPTION 'Invalid review decision.';
  END IF;

  IF p_decision = 'flagged_insufficient' THEN
    IF p_verified_severity IS NOT NULL THEN
      RAISE EXCEPTION 'verified_severity must be NULL when decision is flagged_insufficient.';
    END IF;
  ELSE
    IF p_verified_severity IS NULL OR p_verified_severity NOT IN ('low', 'moderate', 'high', 'critical') THEN
      RAISE EXCEPTION 'Valid verified_severity is required for confirmed or overridden decisions.';
    END IF;
  END IF;

  v_notes := NULLIF(trim(COALESCE(p_review_notes, '')), '');
  IF v_notes IS NOT NULL AND char_length(v_notes) > 2000 THEN
    RAISE EXCEPTION 'review_notes cannot exceed 2000 characters.';
  END IF;

  -- Lock parent accident row to serialize concurrent reviews and read current updated_at
  SELECT a.updated_at
  INTO v_accident_updated_at
  FROM public.accidents a
  WHERE a.id = p_accident_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Accident not found.';
  END IF;

  -- Ensure assessment exists, belongs to the locked accident, is latest, and is not stale
  SELECT ia.is_latest, ia.source_updated_at
  INTO v_is_latest, v_source_updated_at
  FROM public.accident_ai_assessments ia
  WHERE ia.id = p_assessment_id
    AND ia.accident_id = p_accident_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Assessment not found for the specified accident.';
  END IF;

  IF v_is_latest IS NOT TRUE THEN
    RAISE EXCEPTION 'Only the latest AI assessment version can be reviewed.';
  END IF;

  IF v_source_updated_at IS DISTINCT FROM v_accident_updated_at THEN
    RAISE EXCEPTION 'This AI assessment is outdated because the accident was updated. Please generate a fresh assessment before reviewing.';
  END IF;

  INSERT INTO public.accident_assessment_reviews (
    assessment_id,
    accident_id,
    decision,
    verified_severity,
    review_notes,
    reviewed_by
  )
  VALUES (
    p_assessment_id,
    p_accident_id,
    p_decision,
    p_verified_severity,
    v_notes,
    v_user_id
  )
  RETURNING * INTO v_inserted;

  RETURN v_inserted;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_accident_assessment_review(UUID, UUID, TEXT, TEXT, TEXT)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.submit_accident_assessment_review(UUID, UUID, TEXT, TEXT, TEXT)
  TO authenticated;
