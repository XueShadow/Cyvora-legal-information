DO $$
DECLARE
  statement TEXT;
  table_name TEXT;
  tables TEXT[] := ARRAY[
    'public.website_feedback_submissions',
    'public.website_security_reports',
    'public.website_submission_notifications',
    'public.website_worker_heartbeat'
  ];
  statements TEXT[] := ARRAY[
    'SELECT 1 FROM public.website_feedback_submissions LIMIT 1',
    'INSERT INTO public.website_feedback_submissions (id, public_reference, idempotency_key, category, subject, description) VALUES (gen_random_uuid(), ''CVR-44444444444444444444444444444444'', ''ci-direct-feedback-insert-0001'', ''bug_report'', ''Denied'', ''Synthetic direct table access test.'' )',
    'UPDATE public.website_feedback_submissions SET updated_at = now() WHERE false',
    'DELETE FROM public.website_feedback_submissions WHERE false',
    'SELECT 1 FROM public.website_security_reports LIMIT 1',
    'INSERT INTO public.website_security_reports (id, public_reference, idempotency_key, subject, description) VALUES (gen_random_uuid(), ''CVR-55555555555555555555555555555555'', ''ci-direct-security-insert-0001'', ''Denied'', ''Synthetic direct table access test.'' )',
    'UPDATE public.website_security_reports SET updated_at = now() WHERE false',
    'DELETE FROM public.website_security_reports WHERE false',
    'SELECT 1 FROM public.website_submission_notifications LIMIT 1',
    'INSERT INTO public.website_submission_notifications (id, channel, public_reference) VALUES (gen_random_uuid(), ''feedback'', ''CVR-66666666666666666666666666666666'')',
    'UPDATE public.website_submission_notifications SET updated_at = now() WHERE false',
    'DELETE FROM public.website_submission_notifications WHERE false',
    'SELECT 1 FROM public.website_worker_heartbeat LIMIT 1',
    'INSERT INTO public.website_worker_heartbeat (id) VALUES (1)',
    'UPDATE public.website_worker_heartbeat SET updated_at = now() WHERE false',
    'DELETE FROM public.website_worker_heartbeat WHERE false'
  ];
BEGIN
  FOREACH table_name IN ARRAY tables LOOP
    IF has_any_column_privilege(current_user, table_name, 'SELECT')
       OR has_any_column_privilege(current_user, table_name, 'INSERT')
       OR has_any_column_privilege(current_user, table_name, 'UPDATE')
       OR has_any_column_privilege(current_user, table_name, 'REFERENCES')
       OR has_table_privilege(current_user, table_name, 'DELETE')
       OR has_table_privilege(current_user, table_name, 'TRUNCATE')
       OR has_table_privilege(current_user, table_name, 'REFERENCES')
       OR has_table_privilege(current_user, table_name, 'TRIGGER') THEN
      RAISE EXCEPTION 'Unexpected private-table privileges for % on %',
        current_user,
        table_name;
    END IF;
  END LOOP;

  FOREACH statement IN ARRAY statements LOOP
    BEGIN
      EXECUTE statement;
      RAISE EXCEPTION 'Unexpected private-table access for %: %', current_user, statement;
    EXCEPTION
      WHEN insufficient_privilege THEN
        NULL;
    END;
  END LOOP;
END
$$;
