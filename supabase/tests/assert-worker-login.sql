DO $$
BEGIN
  IF NOT has_function_privilege(
    current_user,
    'public.cyvora_claim_notifications(integer)',
    'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'worker login cannot claim notifications';
  END IF;
  IF NOT has_function_privilege(
    current_user,
    'public.cyvora_update_notification(character varying,character varying,character varying)',
    'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'worker login cannot update notification state';
  END IF;
  IF NOT has_function_privilege(
    current_user,
    'public.cyvora_record_worker_heartbeat(timestamp with time zone,timestamp with time zone,character varying)',
    'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'worker login cannot record heartbeat';
  END IF;
  IF NOT has_function_privilege(
    current_user,
    'public.cyvora_get_worker_health(integer)',
    'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'worker login cannot read worker health telemetry';
  END IF;
  IF has_function_privilege(
    current_user,
    'public.cyvora_persist_feedback(uuid,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying,smallint)',
    'EXECUTE'
  ) OR has_function_privilege(
    current_user,
    'public.cyvora_persist_security_report(uuid,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying)',
    'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'worker login can create submissions';
  END IF;
  IF has_any_column_privilege(current_user, 'public.website_feedback_submissions', 'SELECT')
     OR has_table_privilege(current_user, 'public.website_feedback_submissions', 'INSERT')
     OR has_table_privilege(current_user, 'public.website_feedback_submissions', 'UPDATE')
     OR has_table_privilege(current_user, 'public.website_feedback_submissions', 'DELETE')
     OR has_any_column_privilege(current_user, 'public.website_security_reports', 'SELECT')
     OR has_table_privilege(current_user, 'public.website_security_reports', 'INSERT')
     OR has_table_privilege(current_user, 'public.website_security_reports', 'UPDATE')
     OR has_table_privilege(current_user, 'public.website_security_reports', 'DELETE')
     OR has_any_column_privilege(current_user, 'public.website_submission_notifications', 'SELECT')
     OR has_table_privilege(current_user, 'public.website_submission_notifications', 'INSERT')
     OR has_table_privilege(current_user, 'public.website_submission_notifications', 'UPDATE')
     OR has_table_privilege(current_user, 'public.website_submission_notifications', 'DELETE')
     OR has_any_column_privilege(current_user, 'public.website_worker_heartbeat', 'SELECT')
     OR has_table_privilege(current_user, 'public.website_worker_heartbeat', 'INSERT')
     OR has_table_privilege(current_user, 'public.website_worker_heartbeat', 'UPDATE')
     OR has_table_privilege(current_user, 'public.website_worker_heartbeat', 'DELETE') THEN
    RAISE EXCEPTION 'worker login has direct private-table access';
  END IF;
END
$$;

BEGIN;
SELECT * FROM public.cyvora_claim_notifications(25);
SELECT public.cyvora_update_notification(
  'CVR-33333333333333333333333333333333',
  'accepted',
  NULL
);
SELECT public.cyvora_record_worker_heartbeat(now(), now(), NULL);
ROLLBACK;
