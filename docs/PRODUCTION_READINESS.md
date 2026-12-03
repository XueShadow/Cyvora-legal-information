# Production Readiness

Current classification: **NOT READY**.

The website database migrations and restricted role/functions are remotely
applied and catalog-verified. The app and worker login shells are NOLOGIN and
separate, with remote role inheritance and function privilege verification.
Live database login credentials, SMTP, Redis, GitHub, proxy, HTTPS/HSTS,
CSP enforcement, legal approval, APK signing, staging, and production
deployment remain externally unverified.
