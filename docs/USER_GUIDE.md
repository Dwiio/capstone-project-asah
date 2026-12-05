# User Guide

## Public website

1. For local testing, start the app with `npm run start` and open `http://127.0.0.1:4177`.
2. Use navigation to read About, Facilities, Membership, Gallery, and Contact sections.
3. Select the moon/sun icon to switch light/dark theme; the preference is stored in the browser.
4. Open “Ask us” to ask common membership questions. Chatbot replies are limited to confirmed information; unknown questions are referred to the gym administrator.
5. Select Admin Login in the top-right corner for administrator access.

## Administrator

1. Sign in using the administrator account supplied by the system owner.
2. Overview displays total, active, expired, and near-expiry membership counts.
3. On admin entry, the screen and browser Console report how many memberships end within seven days, including H-7/H-3 counts, and how many non-archived members have no payment proof recorded. H-7 marks 4–7 days remaining; H-3 marks 0–3 days remaining.
4. Membership menu: search by name, member ID, or phone; filter by status/package; add, edit, and archive members. The Reminder column shows H-7/H-3 badges for active members ending soon.
5. Packages menu: create/edit package duration and description. Set actual prices only after confirmation from the UMKM owner.
6. Analytics menu displays member totals, package distribution, and six-month registration trend from records stored by this app.
7. Activity Log displays recent admin events.
8. Sign out using the sidebar.

## Member form rules

- Name required.
- Phone must be 8–20 characters matching a phone-number pattern.
- Phone numbers cannot be reused by another non-archived member. Spaces and hyphens are ignored, and Indonesian `+62`/`62` prefixes are treated like `08`.
- Email is optional. If entered, it must have a valid format and cannot be reused by another non-archived member; matching ignores letter case and outer spaces.
- Package must be active.
- Start/end dates required; end date must not precede start date.
- Payment proof is optional. Upload PNG, JPG, or JPEG files up to 5 MB; after saving, admins can open the proof from the Payment Proof column.
- Archive is soft deletion; it removes the record from the active list without permanently deleting it.

## Demo account

Development only: `admin@powergym.local` / `ChangeMe!2026`. Replace this credential before deployment. Do not import synthetic demo member data as real UMKM data.

## Local test data

The app starts with the same six synthetic demo members each time. PG-0007–PG-0009 are included to test the H-7/H-3 expiry reminders, with dates relative to the current day. Changes to members/packages, activity logs, chat messages, and uploaded payment proofs exist only while the app is running and reset after stopping/restarting it. The app does not load, overwrite, or delete existing files in `storage/db.json` or `storage/payment-proofs/`.
