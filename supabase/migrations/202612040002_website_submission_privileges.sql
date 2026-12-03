DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'cyvora_website_runtime') THEN
    CREATE ROLE cyvora_website_runtime
      NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
  END IF;
END $$;

REVOKE ALL ON TABLE
  public.website_feedback_submissions,
  public.website_security_reports,
  public.website_submission_notifications
FROM PUBLIC, anon, authenticated;

GRANT USAGE ON SCHEMA public TO cyvora_website_runtime;

CREATE OR REPLACE FUNCTION public.cyvora_persist_feedback(
  p_id UUID,
  p_public_reference VARCHAR,
  p_idempotency_key VARCHAR,
  p_category VARCHAR,
  p_subject VARCHAR,
  p_description VARCHAR,
  p_reply_email VARCHAR,
  p_app_version VARCHAR,
  p_android_version VARCHAR,
  p_device_model VARCHAR,
  p_rating SMALLINT
) RETURNS TABLE(id UUID, public_reference VARCHAR, created BOOLEAN)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_existing RECORD;
BEGIN
  INSERT INTO public.website_feedback_submissions
    (id, public_reference, idempotency_key, category, subject, description,
     reply_email, app_version, android_version, device_model, rating)
  VALUES
    (p_id, p_public_reference, p_idempotency_key, p_category, p_subject, p_description,
     p_reply_email, p_app_version, p_android_version, p_device_model, p_rating)
  ON CONFLICT (idempotency_key) DO NOTHING;

  SELECT s.id, s.public_reference
    INTO v_existing
  FROM public.website_feedback_submissions s
  WHERE s.idempotency_key = p_idempotency_key
  LIMIT 1;

  IF v_existing IS NULL THEN
    RAISE EXCEPTION 'Submission persistence failed';
  END IF;

  IF v_existing.id = p_id THEN
    INSERT INTO public.website_submission_notifications
      (id, channel, feedback_submission_id, public_reference, status, attempts)
    VALUES (gen_random_uuid(), 'feedback', p_id, p_public_reference, 'pending', 0);
  END IF;

  RETURN QUERY
  SELECT v_existing.id,
         v_existing.public_reference,
         (v_existing.id = p_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.cyvora_persist_security_report(
  p_id UUID,
  p_public_reference VARCHAR,
  p_idempotency_key VARCHAR,
  p_subject VARCHAR,
  p_description VARCHAR,
  p_reply_email VARCHAR,
  p_app_version VARCHAR,
  p_android_version VARCHAR,
  p_device_model VARCHAR
) RETURNS TABLE(id UUID, public_reference VARCHAR, created BOOLEAN)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_existing RECORD;
BEGIN
  INSERT INTO public.website_security_reports
    (id, public_reference, idempotency_key, category, subject, description,
     reply_email, app_version, android_version, device_model)
  VALUES
    (p_id, p_public_reference, p_idempotency_key, 'security_report', p_subject, p_description,
     p_reply_email, p_app_version, p_android_version, p_device_model)
  ON CONFLICT (idempotency_key) DO NOTHING;

  SELECT s.id, s.public_reference
    INTO v_existing
  FROM public.website_security_reports s
  WHERE s.idempotency_key = p_idempotency_key
  LIMIT 1;

  IF v_existing IS NULL THEN
    RAISE EXCEPTION 'Security report persistence failed';
  END IF;

  IF v_existing.id = p_id THEN
    INSERT INTO public.website_submission_notifications
      (id, channel, security_report_id, public_reference, status, attempts)
    VALUES (gen_random_uuid(), 'security', p_id, p_public_reference, 'pending', 0);
  END IF;

  RETURN QUERY
  SELECT v_existing.id,
         v_existing.public_reference,
         (v_existing.id = p_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.cyvora_update_notification(
  p_public_reference VARCHAR,
  p_status VARCHAR,
  p_error_code VARCHAR DEFAULT NULL
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF p_status NOT IN ('accepted', 'failed', 'skipped') THEN
    RAISE EXCEPTION 'Invalid notification status';
  END IF;

  UPDATE public.website_submission_notifications
  SET status = p_status,
      last_error_code = p_error_code,
      updated_at = pg_catalog.now()
  WHERE public_reference = p_public_reference;
END;
$$;

CREATE OR REPLACE FUNCTION public.cyvora_claim_notifications(p_limit INTEGER DEFAULT 25)
RETURNS TABLE(
  notification_id UUID,
  channel VARCHAR,
  public_reference VARCHAR,
  subject VARCHAR,
  reply_email VARCHAR,
  feedback_description VARCHAR
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 100 THEN
    RAISE EXCEPTION 'Invalid notification batch size';
  END IF;

  RETURN QUERY
  WITH claimed AS (
    SELECT n.id
    FROM public.website_submission_notifications n
    WHERE n.status IN ('pending', 'failed')
      AND n.attempts < 5
      AND n.updated_at < pg_catalog.now() - INTERVAL '15 minutes'
    ORDER BY n.updated_at
    FOR UPDATE SKIP LOCKED
    LIMIT p_limit
  ),
  locked AS (
    UPDATE public.website_submission_notifications n
    SET status = 'pending',
        attempts = n.attempts + 1,
        updated_at = pg_catalog.now()
    FROM claimed c
    WHERE n.id = c.id
    RETURNING n.id, n.channel, n.public_reference,
              n.feedback_submission_id, n.security_report_id
  )
  SELECT l.id,
         l.channel,
         l.public_reference,
         CASE WHEN l.channel = 'feedback'
              THEN f.subject
              ELSE s.subject
         END AS subject,
         CASE WHEN l.channel = 'feedback'
              THEN f.reply_email
              ELSE s.reply_email
         END AS reply_email,
         CASE WHEN l.channel = 'feedback'
              THEN f.description
              ELSE NULL
         END AS feedback_description
  FROM locked l
  LEFT JOIN public.website_feedback_submissions f ON f.id = l.feedback_submission_id
  LEFT JOIN public.website_security_reports s ON s.id = l.security_report_id;
END;
$$;

REVOKE ALL ON FUNCTION public.cyvora_persist_feedback(UUID,VARCHAR,VARCHAR,VARCHAR,VARCHAR,VARCHAR,VARCHAR,VARCHAR,VARCHAR,VARCHAR,SMALLINT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cyvora_persist_security_report(UUID,VARCHAR,VARCHAR,VARCHAR,VARCHAR,VARCHAR,VARCHAR,VARCHAR,VARCHAR) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cyvora_update_notification(VARCHAR,VARCHAR,VARCHAR) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cyvora_claim_notifications(INTEGER) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.cyvora_persist_feedback(UUID,VARCHAR,VARCHAR,VARCHAR,VARCHAR,VARCHAR,VARCHAR,VARCHAR,VARCHAR,VARCHAR,SMALLINT) TO cyvora_website_runtime;
GRANT EXECUTE ON FUNCTION public.cyvora_persist_security_report(UUID,VARCHAR,VARCHAR,VARCHAR,VARCHAR,VARCHAR,VARCHAR,VARCHAR,VARCHAR) TO cyvora_website_runtime;
GRANT EXECUTE ON FUNCTION public.cyvora_update_notification(VARCHAR,VARCHAR,VARCHAR) TO cyvora_website_runtime;
GRANT EXECUTE ON FUNCTION public.cyvora_claim_notifications(INTEGER) TO cyvora_website_runtime;
