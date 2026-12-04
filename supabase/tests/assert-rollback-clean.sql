DO $$
BEGIN
  IF (SELECT count(*) FROM public.website_feedback_submissions) <> 0 OR
     (SELECT count(*) FROM public.website_security_reports) <> 0 OR
     (SELECT count(*) FROM public.website_submission_notifications) <> 0 OR
     (SELECT count(*) FROM public.website_worker_heartbeat) <> 0 THEN
    RAISE EXCEPTION 'synthetic app login test data was not rolled back';
  END IF;
END
$$;
