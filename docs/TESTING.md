# Testing

Commands:

```powershell
npm test
npm run typecheck
npm run lint
npm run build
npm run e2e
npm run validate:migrations
npm run audit:dependencies
npm run audit:secrets
npm run check:legal
```

Unit tests mock external database, SMTP, Redis, and GitHub services. Playwright
tests use no production credentials. Live database, SMTP, Redis, release, proxy,
and production-host verification remains a separate external validation phase.
