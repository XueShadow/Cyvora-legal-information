CREATE TABLE IF NOT EXISTS public.website_worker_heartbeat (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  last_started_at TIMESTAMPTZ,
  last_completed_at TIMESTAMPTZ,
  last_error_code VARCHAR(64),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now()
);

ALTER TABLE public.website_worker_heartbeat ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.website_worker_heartbeat
FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.cyvora_record_worker_heartbeat(
  p_started_at TIMESTAMPTZ,
  p_completed_at TIMESTAMPTZ,
  p_error_code VARCHAR DEFAULT NULL
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  INSERT INTO public.website_worker_heartbeat
    (id, last_started_at, last_completed_at, last_error_code, updated_at)
  VALUES
    (1, p_started_at, p_completed_at, p_error_code, pg_catalog.now())
  ON CONFLICT (id) DO UPDATE SET
    last_started_at = EXCLUDED.last_started_at,
    last_completed_at = EXCLUDED.last_completed_at,
    last_error_code = EXCLUDED.last_error_code,
    updated_at = EXCLUDED.updated_at;
END;
$$;

CREATE OR REPLACE FUNCTION public.cyvora_get_worker_health(
  p_max_age_minutes INTEGER DEFAULT 30
) RETURNS TABLE(last_completed_at TIMESTAMPTZ, last_error_code VARCHAR, terminal_failures BIGINT)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF p_max_age_minutes IS NULL OR p_max_age_minutes < 1 OR p_max_age_minutes > 1440 THEN
    RAISE EXCEPTION 'Invalid heartbeat age';
  END IF;
  RETURN QUERY
  SELECT h.last_completed_at,
         h.last_error_code,
         (SELECT count(*) FROM public.website_submission_notifications n
          WHERE n.status = 'terminal_failure')
  FROM public.website_worker_heartbeat h
  WHERE h.id = 1
    AND h.last_completed_at >= pg_catalog.now() - (p_max_age_minutes * interval '1 minute');
END;
$$;

REVOKE ALL ON FUNCTION public.cyvora_record_worker_heartbeat(TIMESTAMPTZ,TIMESTAMPTZ,VARCHAR)
FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cyvora_get_worker_health(INTEGER)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.cyvora_record_worker_heartbeat(TIMESTAMPTZ,TIMESTAMPTZ,VARCHAR)
TO cyvora_website_notification_worker;
GRANT EXECUTE ON FUNCTION public.cyvora_get_worker_health(INTEGER)
TO cyvora_website_app_login;
