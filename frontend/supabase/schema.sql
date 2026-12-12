-- ============================================================================
-- ROADGUARD AI — Production-Conscious PostgreSQL Schema for Supabase
-- ============================================================================
-- IMPORTANT:
--   - Review this file carefully before applying in the Supabase SQL Editor.
--   - No seed/fake records are included.
--   - Row Level Security (RLS) is enabled on all tables.
--   - Safe to re-run (idempotent tables, indexes, triggers, and policies).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- Shared Trigger Function: automatically maintain updated_at timestamps
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC;

-- ----------------------------------------------------------------------------
-- 1. hospitals (created before profiles so profiles.hospital_id can reference it)
-- Stores verified / pending hospital directory entries without unverified
-- capacity or live emergency availability claims.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.hospitals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  address TEXT NOT NULL CHECK (char_length(trim(address)) > 0),
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  phone TEXT,
  verification_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('pending', 'verified', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_hospitals_verification_status
  ON public.hospitals (verification_status);
CREATE INDEX IF NOT EXISTS idx_hospitals_coords
  ON public.hospitals (latitude, longitude);

-- ----------------------------------------------------------------------------
-- 2. profiles
-- Stores application-level user metadata linked 1:1 with Supabase auth.users.
-- Every new user defaults to 'citizen' with no hospital assignment.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) > 0),
  role TEXT NOT NULL DEFAULT 'citizen'
    CHECK (role IN ('citizen', 'responder', 'hospital_staff', 'admin')),
  hospital_id UUID REFERENCES public.hospitals(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_profiles_hospital_staff_only
    CHECK (role = 'hospital_staff' OR hospital_id IS NULL)
);

CREATE INDEX IF NOT EXISTS idx_profiles_role
  ON public.profiles (role);
CREATE INDEX IF NOT EXISTS idx_profiles_hospital_id
  ON public.profiles (hospital_id);

DROP TRIGGER IF EXISTS trg_profiles_set_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. accidents
-- Stores road accident reports submitted by authenticated users.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.accidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  incident_type TEXT NOT NULL CHECK (char_length(trim(incident_type)) > 0),
  description TEXT,
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  severity TEXT NOT NULL
    CHECK (severity IN ('low', 'moderate', 'high', 'critical')),
  status TEXT NOT NULL DEFAULT 'reported'
    CHECK (status IN ('reported', 'under_assessment', 'active_review', 'resolved', 'closed')),
  incident_time TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_accidents_reporter_id
  ON public.accidents (reporter_id);
CREATE INDEX IF NOT EXISTS idx_accidents_status
  ON public.accidents (status);
CREATE INDEX IF NOT EXISTS idx_accidents_severity
  ON public.accidents (severity);
CREATE INDEX IF NOT EXISTS idx_accidents_incident_time
  ON public.accidents (incident_time DESC);
CREATE INDEX IF NOT EXISTS idx_accidents_coords
  ON public.accidents (latitude, longitude);

DROP TRIGGER IF EXISTS trg_accidents_set_updated_at ON public.accidents;
CREATE TRIGGER trg_accidents_set_updated_at
  BEFORE UPDATE ON public.accidents
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. emergency_responses
-- Tracks response coordination between an accident and an assigned hospital.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.emergency_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  accident_id UUID NOT NULL REFERENCES public.accidents(id) ON DELETE CASCADE,
  assigned_hospital_id UUID REFERENCES public.hospitals(id) ON DELETE SET NULL,
  response_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (response_status IN ('pending', 'acknowledged', 'en_route', 'on_scene', 'completed', 'cancelled')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_emergency_responses_accident_id
  ON public.emergency_responses (accident_id);
CREATE INDEX IF NOT EXISTS idx_emergency_responses_hospital_id
  ON public.emergency_responses (assigned_hospital_id);
CREATE INDEX IF NOT EXISTS idx_emergency_responses_status
  ON public.emergency_responses (response_status);

DROP TRIGGER IF EXISTS trg_emergency_responses_set_updated_at ON public.emergency_responses;
CREATE TRIGGER trg_emergency_responses_set_updated_at
  BEFORE UPDATE ON public.emergency_responses
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- Role & Hospital Helpers (SECURITY DEFINER to avoid recursive RLS)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;

CREATE OR REPLACE FUNCTION public.current_user_hospital_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT hospital_id FROM public.profiles WHERE id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.current_user_hospital_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_user_hospital_id() TO authenticated;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() = 'admin', FALSE);
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

CREATE OR REPLACE FUNCTION public.is_responder_or_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() IN ('responder', 'admin'), FALSE);
$$;

REVOKE ALL ON FUNCTION public.is_responder_or_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_responder_or_admin() TO authenticated;

CREATE OR REPLACE FUNCTION public.is_hospital_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() = 'hospital_staff', FALSE);
$$;

REVOKE ALL ON FUNCTION public.is_hospital_staff() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_hospital_staff() TO authenticated;

-- ============================================================================
-- Auth & Profile Integrity Triggers
-- ============================================================================

-- Automatically create a 'citizen' profile whenever a user signs up in auth.users.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
BEGIN
  v_full_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    'Citizen User'
  );

  INSERT INTO public.profiles (id, full_name, role, hospital_id)
  VALUES (NEW.id, v_full_name, 'citizen', NULL)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Defense-in-depth: block non-admins from altering role or hospital_id via API.
-- Note: auth.uid() IS NULL when executed by Supabase SQL Editor / service role,
-- which allows secure initial admin promotion by the project owner.
CREATE OR REPLACE FUNCTION public.protect_profile_role_and_hospital()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Only administrators can change user roles.';
    END IF;
    IF NEW.hospital_id IS DISTINCT FROM OLD.hospital_id THEN
      RAISE EXCEPTION 'Only administrators can change hospital assignments.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_profile_role_and_hospital() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_protect_profile_role_and_hospital ON public.profiles;
CREATE TRIGGER trg_protect_profile_role_and_hospital
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_role_and_hospital();

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
ALTER TABLE public.hospitals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_responses ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- RLS Policies: profiles
-- No anonymous access. Users can view/update only their own profile and cannot
-- change role or hospital_id. Admins can view, update, and delete any profile.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can view own profile or admin can view all" ON public.profiles;
CREATE POLICY "Users can view own profile or admin can view all"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "Users can insert own citizen profile" ON public.profiles;
CREATE POLICY "Users can insert own citizen profile"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = id
    AND role = 'citizen'
    AND hospital_id IS NULL
  );

DROP POLICY IF EXISTS "Users can update own profile or admin can update all" ON public.profiles;
CREATE POLICY "Users can update own profile or admin can update all"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (
    public.is_admin()
    OR (
      auth.uid() = id
      AND role = public.current_user_role()
      AND hospital_id IS NOT DISTINCT FROM public.current_user_hospital_id()
    )
  );

DROP POLICY IF EXISTS "Admins can delete profiles" ON public.profiles;
CREATE POLICY "Admins can delete profiles"
  ON public.profiles
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- RLS Policies: accidents
-- No anonymous access.
--   - Reporters can view their own reports and edit them only while 'reported'.
--   - Responders and admins can view and update any accident.
--   - Hospital staff can view accidents for coordination, but CANNOT modify them.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authorized users can view accidents" ON public.accidents;
CREATE POLICY "Authorized users can view accidents"
  ON public.accidents
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = reporter_id
    OR public.is_responder_or_admin()
    OR public.is_hospital_staff()
  );

DROP POLICY IF EXISTS "Authenticated users can report accidents" ON public.accidents;
CREATE POLICY "Authenticated users can report accidents"
  ON public.accidents
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = reporter_id
    AND status = 'reported'
  );

DROP POLICY IF EXISTS "Reporters can update own newly reported accidents" ON public.accidents;
CREATE POLICY "Reporters can update own newly reported accidents"
  ON public.accidents
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = reporter_id AND status = 'reported')
  WITH CHECK (auth.uid() = reporter_id AND status = 'reported');

DROP POLICY IF EXISTS "Responders and admins can update any accident" ON public.accidents;
CREATE POLICY "Responders and admins can update any accident"
  ON public.accidents
  FOR UPDATE
  TO authenticated
  USING (public.is_responder_or_admin())
  WITH CHECK (public.is_responder_or_admin());

DROP POLICY IF EXISTS "Admins can delete accidents" ON public.accidents;
CREATE POLICY "Admins can delete accidents"
  ON public.accidents
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- RLS Policies: hospitals
-- Authenticated users can view only verified hospitals. Unverified/suspended
-- hospitals are visible only to responders, hospital staff, and admins.
-- Only admins can insert, update, or delete hospital records.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated users can view verified hospitals" ON public.hospitals;
CREATE POLICY "Authenticated users can view verified hospitals"
  ON public.hospitals
  FOR SELECT
  TO authenticated
  USING (
    verification_status = 'verified'
    OR public.is_responder_or_admin()
    OR public.is_hospital_staff()
  );

DROP POLICY IF EXISTS "Admins can insert hospitals" ON public.hospitals;
CREATE POLICY "Admins can insert hospitals"
  ON public.hospitals
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update hospitals" ON public.hospitals;
CREATE POLICY "Admins can update hospitals"
  ON public.hospitals
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete hospitals" ON public.hospitals;
CREATE POLICY "Admins can delete hospitals"
  ON public.hospitals
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- RLS Policies: emergency_responses
-- No anonymous access.
--   - Responders and admins can view, create, and update any response.
--   - Hospital staff can ONLY view and update responses assigned to their own
--     hospital (profiles.hospital_id) and cannot reassign them elsewhere.
--   - Original accident reporters can view responses for their own report.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authorized users can view emergency responses" ON public.emergency_responses;
CREATE POLICY "Authorized users can view emergency responses"
  ON public.emergency_responses
  FOR SELECT
  TO authenticated
  USING (
    public.is_responder_or_admin()
    OR (
      public.is_hospital_staff()
      AND assigned_hospital_id IS NOT NULL
      AND assigned_hospital_id = public.current_user_hospital_id()
    )
    OR EXISTS (
      SELECT 1
      FROM public.accidents a
      WHERE a.id = emergency_responses.accident_id
        AND a.reporter_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Responders and admins can create responses" ON public.emergency_responses;
CREATE POLICY "Responders and admins can create responses"
  ON public.emergency_responses
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_responder_or_admin());

DROP POLICY IF EXISTS "Responders and admins can update responses" ON public.emergency_responses;
CREATE POLICY "Responders and admins can update responses"
  ON public.emergency_responses
  FOR UPDATE
  TO authenticated
  USING (public.is_responder_or_admin())
  WITH CHECK (public.is_responder_or_admin());

DROP POLICY IF EXISTS "Hospital staff can update own hospital responses" ON public.emergency_responses;
CREATE POLICY "Hospital staff can update own hospital responses"
  ON public.emergency_responses
  FOR UPDATE
  TO authenticated
  USING (
    public.is_hospital_staff()
    AND assigned_hospital_id IS NOT NULL
    AND assigned_hospital_id = public.current_user_hospital_id()
  )
  WITH CHECK (
    public.is_hospital_staff()
    AND assigned_hospital_id IS NOT NULL
    AND assigned_hospital_id = public.current_user_hospital_id()
  );

DROP POLICY IF EXISTS "Admins can delete responses" ON public.emergency_responses;
CREATE POLICY "Admins can delete responses"
  ON public.emergency_responses
  FOR DELETE
  TO authenticated
  USING (public.is_admin());
