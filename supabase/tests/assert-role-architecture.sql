DO $$
DECLARE
  role_count INTEGER;
  membership_count INTEGER;
BEGIN
  SELECT count(*) INTO role_count
  FROM pg_roles
  WHERE rolname IN (
    'cyvora_website_runtime',
    'cyvora_website_app_login',
    'cyvora_website_notification_worker',
    'cyvora_website_worker_login',
    'cyvora_app_login',
    'cyvora_worker_login'
  );
  IF role_count <> 6 THEN
    RAISE EXCEPTION 'expected all six website privilege and login roles';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_roles
    WHERE rolname IN (
      'cyvora_website_runtime',
      'cyvora_website_app_login',
      'cyvora_website_notification_worker',
      'cyvora_website_worker_login'
    )
      AND rolcanlogin
  ) OR EXISTS (
    SELECT 1
    FROM pg_roles
    WHERE rolname IN ('cyvora_app_login', 'cyvora_worker_login')
      AND NOT rolcanlogin
  ) THEN
    RAISE EXCEPTION 'website shell roles must be NOLOGIN and dedicated identities LOGIN';
  END IF;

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
    RAISE EXCEPTION 'website roles have unsafe attributes or do not inherit';
  END IF;

  SELECT count(*) INTO membership_count
  FROM pg_auth_members m
  JOIN pg_roles member_role ON member_role.oid = m.member
  JOIN pg_roles granted_role ON granted_role.oid = m.roleid
  WHERE (member_role.rolname, granted_role.rolname) IN (
    ('cyvora_website_app_login', 'cyvora_website_runtime'),
    ('cyvora_app_login', 'cyvora_website_app_login'),
    ('cyvora_website_worker_login', 'cyvora_website_notification_worker'),
    ('cyvora_worker_login', 'cyvora_website_worker_login')
  );
  IF membership_count <> 4 THEN
    RAISE EXCEPTION 'website role hierarchy has missing memberships';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_auth_members m
    JOIN pg_roles member_role ON member_role.oid = m.member
    JOIN pg_roles granted_role ON granted_role.oid = m.roleid
    WHERE (
      member_role.rolname IN (
        'cyvora_website_runtime',
        'cyvora_website_app_login',
        'cyvora_website_notification_worker',
        'cyvora_website_worker_login',
        'cyvora_app_login',
        'cyvora_worker_login'
      )
      OR granted_role.rolname IN (
        'cyvora_website_runtime',
        'cyvora_website_app_login',
        'cyvora_website_notification_worker',
        'cyvora_website_worker_login',
        'cyvora_app_login',
        'cyvora_worker_login'
      )
    )
      AND member_role.rolname <> 'postgres'
      AND (member_role.rolname, granted_role.rolname) NOT IN (
        ('cyvora_website_app_login', 'cyvora_website_runtime'),
        ('cyvora_app_login', 'cyvora_website_app_login'),
        ('cyvora_website_worker_login', 'cyvora_website_notification_worker'),
        ('cyvora_worker_login', 'cyvora_website_worker_login')
      )
  ) THEN
    RAISE EXCEPTION 'website role hierarchy has unexpected cross-memberships';
  END IF;
END
$$;
