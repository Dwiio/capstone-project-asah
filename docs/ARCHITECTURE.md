# Architecture

```text
Public browser (HTML/CSS/JS)
  ├─ Public landing page + light/dark theme
  ├─ FAQ chat UI ────────────────> POST /api/v1/chat (grounded FAQ)
  └─ Admin login ────────────────> POST /api/v1/login
                                      │ session cookie + CSRF token
                                      ▼
                              Express application
                               ├─ Versioned REST API (/api/v1)
                               ├─ Authentication/session
                               ├─ Membership CRUD & validation
                               ├─ Search/filter/pagination
                               ├─ Package management
                               ├─ Analytics aggregation
                               ├─ Activity log
                               ├─ In-memory demo data (reset at startup)
                               └─ In-memory payment proof storage

Local testing: HTTP on `127.0.0.1:4177`.
Production target: MySQL 8+/MariaDB via phpMyAdmin schema in database/.
```

The current runtime uses Express on Node.js. Each process starts with a fresh in-memory copy of `fixtures/demo-seed.json`; member/package edits, logs, chat history, and uploaded proof bytes are discarded when it stops. Existing `storage/db.json` and `storage/payment-proofs/` files are not read or modified. The SQL schema is a separate production database deliverable, not a runtime persistence backend. Unversioned `/api/*` routes remain available as compatibility aliases; clients should use `/api/v1/*`. A persistent MySQL repository and file/object storage adapter are required before production data migration.

## Trust boundaries

- Public routes expose no member data.
- Admin APIs require authenticated session.
- Mutating admin APIs require both same-site CSRF cookie and matching `X-CSRF-Token` header.
- Session and CSRF cookies use the `Secure` flag for HTTPS requests and production configuration.
- Passwords are stored as scrypt hashes with random salt.
- API responses never return password hashes.
- Chatbot answers only from a small verified FAQ; it does not access admin/member data.
