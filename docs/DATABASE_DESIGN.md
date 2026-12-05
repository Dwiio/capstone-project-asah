# Database Design

The production SQL schema is `database/power_gym_fitness.sql` (MySQL 8+/MariaDB; utf8mb4).

| Table | Purpose | Key fields |
|---|---|---|
| users | Administrator accounts | email unique, password_hash, role |
| membership_packages | Configurable membership packages | code unique, duration_days, price, is_active |
| members | Member records | member_code unique, full_name, phone, package_id, start/end date, payment proof metadata, deleted_at |
| membership_histories | Membership changes/history | member_id, package_id, date range, changed_by |
| activity_logs | Admin activity audit | user_id, action, description, created_at |

## Business rules

- `member_code` is unique.
- Member name and phone are required.
- The API rejects duplicate phone numbers and non-empty email addresses among non-archived members. Phone comparison ignores formatting and treats `+62`/`62` as `08`; email comparison ignores letter case and surrounding spaces. Email is optional but must have a valid format when provided.
- Existing duplicate contacts are not changed automatically. Review and resolve them before adding database-level unique constraints during migration.
- Package is a foreign key and must be active for new membership.
- End date cannot precede start date.
- Administrative status is `active` or `inactive`.
- Effective status is `expired` if `end_date < current_date`; otherwise it follows administrative status.
- Member deletion is a soft delete (`deleted_at`); package deletion is restricted while referenced.
- Zero price in seeded package rows means **unconfirmed**, not free membership.

## Expiry reminders and future migration

H-7/H-3 reminders are calculated from each member's `end_date`; they are not saved as separate database columns. Use `DATEDIFF(end_date, CURDATE())`: H-7 means 4–7 days remaining, and H-3 means 0–3 days remaining. Only active, non-deleted members ending within the next seven days are included. The existing `idx_member_dates(end_date)` index supports this lookup.

The local demo fixture is `fixtures/demo-seed.json`; PG-0007–PG-0009 are synthetic reminder samples whose expiry dates are generated relative to each startup. The runtime does not use or change `storage/db.json`. For a future migration, map `endDate` to `end_date`, `status` to `administrative_status`, and `deletedAt` to `deleted_at`; calculate the API's `daysRemaining` and `reminderLevel` values when queried rather than storing them. Do not treat the disposable fixture or existing local JSON file as a production data source without explicitly reviewing and selecting the records to migrate.

## Payment proof files

During local testing, proof metadata and image bytes are held in memory only. PNG and JPEG files are limited to 5 MiB, and the authenticated API serves proof files to admins only. Both the record and bytes disappear when the server stops; existing files under `storage/payment-proofs/` are not read or changed.

The analytics API calculates `membersWithoutPaymentProof` from non-archived member records with no proof metadata. This count is displayed in the browser Console and the admin-entry toast; it is calculated from stored records and is not saved as a separate field. Older records without proof metadata are included in the count.

For a future persistent MySQL implementation, map proof metadata to `payment_proof_path`, `payment_proof_original_name`, `payment_proof_mime_type`, and `payment_proof_size_bytes` in `members`, and use persistent file/object storage. Do not store base64 image data in a SQL text column.

## Runtime caveat

The current runnable Node build uses a disposable in-memory store initialized from the demo fixture on each start. The SQL schema is importable separately; no live MySQL connection is configured in this environment. A MySQL repository adapter and persistent payment-proof storage are required before production.
