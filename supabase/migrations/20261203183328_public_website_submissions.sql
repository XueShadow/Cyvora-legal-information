CREATE TABLE IF NOT EXISTS public.website_feedback_submissions (
  id UUID PRIMARY KEY,
  public_reference VARCHAR(36) NOT NULL UNIQUE,
  idempotency_key VARCHAR(64) NOT NULL UNIQUE,
  category VARCHAR(32) NOT NULL,
  subject VARCHAR(120) NOT NULL,
  description VARCHAR(5000) NOT NULL,
  reply_email VARCHAR(254),
  app_version VARCHAR(100),
  android_version VARCHAR(100),
  device_model VARCHAR(100),
  rating SMALLINT CHECK (rating IS NULL OR rating BETWEEN 1 AND 5),
  status VARCHAR(32) NOT NULL DEFAULT 'RECEIVED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.website_security_reports (
  id UUID PRIMARY KEY,
  public_reference VARCHAR(36) NOT NULL UNIQUE,
  idempotency_key VARCHAR(64) NOT NULL UNIQUE,
  category VARCHAR(32) NOT NULL DEFAULT 'security_report',
  subject VARCHAR(120) NOT NULL,
  description VARCHAR(5000) NOT NULL,
  reply_email VARCHAR(254),
  app_version VARCHAR(100),
  android_version VARCHAR(100),
  device_model VARCHAR(100),
  rating SMALLINT,
  status VARCHAR(32) NOT NULL DEFAULT 'RECEIVED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.website_submission_notifications (
  id UUID PRIMARY KEY,
  channel VARCHAR(16) NOT NULL CHECK (channel IN ('feedback', 'security')),
  feedback_submission_id UUID REFERENCES public.website_feedback_submissions(id) ON DELETE CASCADE,
  security_report_id UUID REFERENCES public.website_security_reports(id) ON DELETE CASCADE,
  public_reference VARCHAR(36) NOT NULL,
  status VARCHAR(16) NOT NULL CHECK (status IN ('pending', 'accepted', 'failed', 'skipped')),
  attempts SMALLINT NOT NULL DEFAULT 0,
  last_error_code VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT website_submission_notification_exact_target CHECK (
    (feedback_submission_id IS NOT NULL AND security_report_id IS NULL)
    OR
    (feedback_submission_id IS NULL AND security_report_id IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS website_feedback_submissions_created_idx ON public.website_feedback_submissions(created_at);
CREATE INDEX IF NOT EXISTS website_security_reports_created_idx ON public.website_security_reports(created_at);
CREATE INDEX IF NOT EXISTS website_submission_notifications_status_idx ON public.website_submission_notifications(status, updated_at);

ALTER TABLE public.website_feedback_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_security_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_submission_notifications ENABLE ROW LEVEL SECURITY;
