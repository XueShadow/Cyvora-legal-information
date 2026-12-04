DO $$
BEGIN
  IF NOT has_function_privilege(
    current_user,
    'public.cyvora_persist_feedback(uuid,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying,smallint)',
    'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'application login cannot persist feedback';
  END IF;
  IF NOT has_function_privilege(
    current_user,
    'public.cyvora_persist_security_report(uuid,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying)',
    'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'application login cannot persist security reports';
  END IF;
  IF NOT has_function_privilege(
    current_user,
    'public.cyvora_update_notification(character varying,character varying,character varying)',
    'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'application login cannot update notification state';
  END IF;
  IF has_function_privilege(
    current_user,
    'public.cyvora_claim_notifications(integer)',
    'EXECUTE'
  ) OR has_function_privilege(
    current_user,
    'public.cyvora_record_worker_heartbeat(timestamp with time zone,timestamp with time zone,character varying)',
    'EXECUTE'
  ) OR has_function_privilege(
    current_user,
    'public.cyvora_get_worker_health(integer)',
    'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'application login can execute a worker-only function';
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
     OR has_table_privilege(current_user, 'public.website_submission_notifications', 'DELETE') THEN
    RAISE EXCEPTION 'application login has direct private-table access';
  END IF;
END
$$;

BEGIN;
DO $$
DECLARE
  first_feedback RECORD;
  duplicate_feedback RECORD;
  first_security RECORD;
  duplicate_security RECORD;
BEGIN
  SELECT * INTO first_feedback FROM public.cyvora_persist_feedback(
    gen_random_uuid(),
    'CVR-11111111111111111111111111111111',
    'ci-app-feedback-submission-0001',
    'bug_report',
    'CI feedback submission',
    'Synthetic CI-only feedback to verify function execution and rollback.',
    NULL,
    NULL,
    NULL,
    NULL,
    NULL
  );
  SELECT * INTO duplicate_feedback FROM public.cyvora_persist_feedback(
    gen_random_uuid(),
    'CVR-12121212121212121212121212121212',
    'ci-app-feedback-submission-0001',
    'bug_report',
    'Duplicate CI feedback',
    'Synthetic duplicate to verify idempotency without creating a second row.',
    NULL,
    NULL,
    NULL,
    NULL,
    NULL
  );
  IF NOT first_feedback.created OR duplicate_feedback.created OR
     first_feedback.id <> duplicate_feedback.id THEN
    RAISE EXCEPTION 'feedback idempotency check failed';
  END IF;

  SELECT * INTO first_security FROM public.cyvora_persist_security_report(
    gen_random_uuid(),
    'CVR-22222222222222222222222222222222',
    'ci-app-security-submission-0001',
    'CI security submission',
    'Synthetic CI-only report to verify function execution and rollback.',
    NULL,
    NULL,
    NULL,
    NULL
  );
  SELECT * INTO duplicate_security FROM public.cyvora_persist_security_report(
    gen_random_uuid(),
    'CVR-23232323232323232323232323232323',
    'ci-app-security-submission-0001',
    'Duplicate CI security report',
    'Synthetic duplicate to verify idempotency without a second private report.',
    NULL,
    NULL,
    NULL,
    NULL
  );
  IF NOT first_security.created OR duplicate_security.created OR
     first_security.id <> duplicate_security.id THEN
    RAISE EXCEPTION 'security report idempotency check failed';
  END IF;
END
$$;
ROLLBACK;
