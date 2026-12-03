# Architecture

The public website is a Next.js 16 App Router application with static public
pages and dynamic API route handlers. PostgreSQL persistence is isolated from
public feedback retrieval; no public submission listing/search endpoint exists.

Submission flow:
1. Validate origin, content type, size, schema, honeypot, and rate limit.
2. Insert the submission into a separate feedback or security table.
3. Create a persistent notification record.
4. Attempt SMTP acknowledgement independently.
5. Update notification outcome.
6. Return a public reference and actual storage/delivery state.

No administrator routes or administrator authentication are implemented.
