DO $$
DECLARE
  routine RECORD;
  signatures TEXT[] := ARRAY[
    'public.cyvora_persist_feedback(uuid,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying,smallint)',
    'public.cyvora_persist_security_report(uuid,character varying,character varying,character varying,character varying,character varying,character varying,character varying,character varying)',
    'public.cyvora_update_notification(character varying,character varying,character varying)',
    'public.cyvora_claim_notifications(integer)',
    'public.cyvora_record_worker_heartbeat(timestamp with time zone,timestamp with time zone,character varying)',
    'public.cyvora_get_worker_health(integer)'
  ];
  signature TEXT;
BEGIN
  FOREACH signature IN ARRAY signatures LOOP
    SELECT p.oid,
           p.prosecdef,
           p.proconfig,
           owner.rolname AS owner_name
      INTO routine
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    JOIN pg_roles owner ON owner.oid = p.proowner
    WHERE n.nspname = 'public'
      AND p.oid = signature::regprocedure;

    IF routine.oid IS NULL THEN
      RAISE EXCEPTION 'expected security function is missing: %', signature;
    END IF;
    IF NOT routine.prosecdef THEN
      RAISE EXCEPTION 'function is not SECURITY DEFINER: %', signature;
    END IF;
    IF NOT ('search_path=pg_catalog, public' = ANY(routine.proconfig)) THEN
      RAISE EXCEPTION 'function search_path is not pinned: %', signature;
    END IF;
    IF routine.owner_name IN ('cyvora_app_login', 'cyvora_worker_login') THEN
      RAISE EXCEPTION 'function has an unexpected owner: %', signature;
    END IF;
    IF has_function_privilege('anon', routine.oid, 'EXECUTE') OR
       has_function_privilege('authenticated', routine.oid, 'EXECUTE') THEN
      RAISE EXCEPTION 'public-facing role can execute private function: %', signature;
    END IF;
  END LOOP;
END
$$;
