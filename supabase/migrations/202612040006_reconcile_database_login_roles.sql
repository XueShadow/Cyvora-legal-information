DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'cyvora_app_login') THEN
    CREATE ROLE cyvora_app_login
      LOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'cyvora_worker_login') THEN
    CREATE ROLE cyvora_worker_login
      LOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  END IF;
END
$$;

ALTER ROLE cyvora_website_runtime
  NOLOGIN INHERIT;
ALTER ROLE cyvora_website_app_login
  NOLOGIN INHERIT;
ALTER ROLE cyvora_website_notification_worker
  NOLOGIN INHERIT;
ALTER ROLE cyvora_website_worker_login
  NOLOGIN INHERIT;
ALTER ROLE cyvora_app_login
  LOGIN INHERIT;
ALTER ROLE cyvora_worker_login
  LOGIN INHERIT;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_roles
    WHERE rolname IN (
      'cyvora_website_runtime',
      'cyvora_website_app_login',
      'cyvora_website_notification_worker',
      'cyvora_website_worker_login',
      'cyvora_app_login',
      'cyvora_worker_login'
    )
      AND (
        rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls
        OR NOT rolinherit
      )
  ) THEN
    RAISE EXCEPTION 'Website database roles must remain unprivileged and inheriting';
  END IF;
END
$$;

DO $$
DECLARE
  membership RECORD;
BEGIN
  FOR membership IN
    SELECT member_role.rolname AS member_name,
           granted_role.rolname AS granted_name
    FROM pg_auth_members existing
    JOIN pg_roles member_role ON member_role.oid = existing.member
    JOIN pg_roles granted_role ON granted_role.oid = existing.roleid
    WHERE member_role.rolname IN (
      'cyvora_website_runtime',
      'cyvora_website_app_login',
      'cyvora_website_notification_worker',
      'cyvora_website_worker_login',
      'cyvora_app_login',
      'cyvora_worker_login'
    )
      AND granted_role.rolname IN (
        'cyvora_website_runtime',
        'cyvora_website_app_login',
        'cyvora_website_notification_worker',
        'cyvora_website_worker_login',
        'cyvora_app_login',
        'cyvora_worker_login'
      )
  LOOP
    EXECUTE format(
      'REVOKE %I FROM %I',
      membership.granted_name,
      membership.member_name
    );
  END LOOP;
END
$$;

GRANT cyvora_website_runtime TO cyvora_website_app_login;
GRANT cyvora_website_notification_worker TO cyvora_website_worker_login;
GRANT cyvora_website_app_login TO cyvora_app_login;
GRANT cyvora_website_worker_login TO cyvora_worker_login;

REVOKE ALL ON TABLE
  public.website_feedback_submissions,
  public.website_security_reports,
  public.website_submission_notifications,
  public.website_worker_heartbeat
FROM PUBLIC, anon, authenticated,
  cyvora_website_runtime, cyvora_website_app_login, cyvora_app_login,
  cyvora_website_notification_worker, cyvora_website_worker_login, cyvora_worker_login;

REVOKE ALL ON FUNCTION public.cyvora_persist_feedback(
  UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR,
  VARCHAR, VARCHAR, VARCHAR, VARCHAR, SMALLINT
)
FROM PUBLIC, anon, authenticated,
  cyvora_website_runtime, cyvora_website_app_login, cyvora_app_login,
  cyvora_website_notification_worker, cyvora_website_worker_login, cyvora_worker_login;
REVOKE ALL ON FUNCTION public.cyvora_persist_security_report(
  UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR,
  VARCHAR, VARCHAR, VARCHAR
)
FROM PUBLIC, anon, authenticated,
  cyvora_website_runtime, cyvora_website_app_login, cyvora_app_login,
  cyvora_website_notification_worker, cyvora_website_worker_login, cyvora_worker_login;
REVOKE ALL ON FUNCTION public.cyvora_update_notification(VARCHAR, VARCHAR, VARCHAR)
FROM PUBLIC, anon, authenticated,
  cyvora_website_runtime, cyvora_website_app_login, cyvora_app_login,
  cyvora_website_notification_worker,
  cyvora_website_worker_login, cyvora_worker_login;
REVOKE ALL ON FUNCTION public.cyvora_claim_notifications(INTEGER)
FROM PUBLIC, anon, authenticated,
  cyvora_website_runtime, cyvora_website_app_login, cyvora_app_login,
  cyvora_website_notification_worker, cyvora_website_worker_login, cyvora_worker_login;
REVOKE ALL ON FUNCTION public.cyvora_record_worker_heartbeat(
  TIMESTAMPTZ, TIMESTAMPTZ, VARCHAR
)
FROM PUBLIC, anon, authenticated,
  cyvora_website_runtime, cyvora_website_app_login, cyvora_app_login,
  cyvora_website_notification_worker, cyvora_website_worker_login, cyvora_worker_login;
REVOKE ALL ON FUNCTION public.cyvora_get_worker_health(INTEGER)
FROM PUBLIC, anon, authenticated,
  cyvora_website_runtime, cyvora_website_app_login, cyvora_app_login,
  cyvora_website_notification_worker, cyvora_website_worker_login, cyvora_worker_login;

GRANT EXECUTE ON FUNCTION public.cyvora_persist_feedback(
  UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR,
  VARCHAR, VARCHAR, VARCHAR, VARCHAR, SMALLINT
) TO cyvora_website_runtime;
GRANT EXECUTE ON FUNCTION public.cyvora_persist_security_report(
  UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR,
  VARCHAR, VARCHAR, VARCHAR
) TO cyvora_website_runtime;
GRANT EXECUTE ON FUNCTION public.cyvora_update_notification(VARCHAR, VARCHAR, VARCHAR)
TO cyvora_website_runtime, cyvora_website_notification_worker;
GRANT EXECUTE ON FUNCTION public.cyvora_claim_notifications(INTEGER)
TO cyvora_website_notification_worker;
GRANT EXECUTE ON FUNCTION public.cyvora_record_worker_heartbeat(
  TIMESTAMPTZ, TIMESTAMPTZ, VARCHAR
) TO cyvora_website_notification_worker;
GRANT EXECUTE ON FUNCTION public.cyvora_get_worker_health(INTEGER)
TO cyvora_website_notification_worker;
