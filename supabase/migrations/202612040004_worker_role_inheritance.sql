ALTER ROLE cyvora_website_runtime INHERIT;
ALTER ROLE cyvora_website_app_login INHERIT;
ALTER ROLE cyvora_website_notification_worker INHERIT;
ALTER ROLE cyvora_website_worker_login INHERIT;

REVOKE EXECUTE ON FUNCTION public.cyvora_claim_notifications(INTEGER)
  FROM cyvora_website_runtime, PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.cyvora_persist_feedback(
  UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR,
  VARCHAR, VARCHAR, VARCHAR, VARCHAR, SMALLINT
) FROM cyvora_website_notification_worker;

REVOKE EXECUTE ON FUNCTION public.cyvora_persist_security_report(
  UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR,
  VARCHAR, VARCHAR, VARCHAR
) FROM cyvora_website_notification_worker;

GRANT USAGE ON SCHEMA public TO cyvora_website_app_login;
GRANT USAGE ON SCHEMA public TO cyvora_website_worker_login;
