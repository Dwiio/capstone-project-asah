# Power Gym and Fitness Management System

Capstone Asah 2026 — Team A26-CS202 (Next Level)

## Implemented scope

- Public information website; admin-only console.
- Admin login/logout, password hashing (`scrypt`), session timeout, login throttling, CSRF token check, and protected API routes.
- Membership CRUD, unique member IDs, server-side validation, search by name/ID/phone, status/package filtering, pagination, and soft archive.
- Package management, dashboard metrics, package distribution, monthly registration trend, and activity log.
- Grounded FAQ chatbot with unknown-question fallback. **This is not an LLM chatbot**; no AI provider key or official AI quest checklist was supplied.
- Light/dark theme toggle.
- Original uploaded logo.

## Run locally

Requirements: Node.js 20+.

```bash
npm install
npm run start
```

Open `http://127.0.0.1:4177`.

The backend uses Express. API clients should use versioned routes under `/api/v1` (for example, `/api/v1/members`). Existing unversioned `/api/*` routes are retained as compatibility aliases.

Demo login (development only):
- Email: `admin@powergym.local`
- Password: `ChangeMe!2026`

Change the demo password before sharing or deploying. The server reads `ADMIN_EMAIL` and `ADMIN_PASSWORD` from the process environment or the project `.env` file. Do not reuse the demo credential in production.

## Temporary demo data and SQL

The local demo runtime loads a fresh copy of [`fixtures/demo-seed.json`](fixtures/demo-seed.json) into memory every time it starts. It includes the three original demonstration members and PG-0007–PG-0009 for H-7/H-3 reminder checks; dates are relative to the current day. Member/package edits, activity logs, chat history, and uploaded payment proof images are temporary and disappear when the server stops. They are never written to `storage/db.json` or `storage/payment-proofs/`; legacy files at those paths are not loaded, and both paths are ignored by Git.

The import-ready MySQL schema and synthetic demo rows are provided in `database/power_gym_fitness.sql` for phpMyAdmin. **The local demo runtime is not connected to the MySQL dump.** Before production or a real data migration, implement/configure a persistent MySQL repository and file/object storage, then run production integration tests.

## Testing

```bash
npm test
```

Test results and limitations: `docs/TESTING_REPORT.md`.

## Important source limitations

- Project Plan explicitly describes this as a prototype/MVP for demonstration and validation, not a fully commercial production platform.
- Prices, hours, address, contact number, and detailed facilities were not confirmed in supplied materials. The app intentionally does not invent them.
- No authentic gym facility photographs were present in the supplied files; the gallery shows an honest placeholder. Only the supplied official logo is used.
- Demo members are synthetic and clearly labeled. Do not mix them with actual member records.
- Official Asah Main Quest details are blocked pending the separate `Checklist Tech Stack` document referenced by the Project Brief.

See `docs/` for audit, quest matrix, architecture, database, user guide, testing, AI limitations, data-science analysis, and deployment.