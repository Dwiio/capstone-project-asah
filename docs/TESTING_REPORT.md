# Testing Report

**Executed:** 4 December 2026 in the provided workspace.  
**Command:** `npm test`  
**Result:** 16 tests passed, 0 failed.

| Test ID | Scenario | Actual result | Status |
|---|---|---|---|
| SYS-01 | Versioned health endpoint | HTTP 200; `ok=true` | PASS |
| SYS-02 | Public website served by Express | HTTP 200; HTML document returned | PASS |
| SYS-03 | Unversioned API compatibility alias | `/api/health` HTTP 200; `ok=true` | PASS |
| AUTH-01 | Unauthenticated member API | HTTP 401 | PASS |
| AUTH-02 | Valid development admin login | HTTP 200; session and CSRF token issued | PASS |
| MEM-01 | Search synthetic member by name | Exact matching member returned | PASS |
| MEM-02 | Create member | HTTP 201; member returned | PASS |
| MEM-03 | Reject duplicate phone/email, including normalized phone and case-insensitive email | HTTP 409; invalid email format returns HTTP 422 | PASS |
| PAY-01 | Payment proof format/size checks, storage, and admin-only retrieval | PNG/JPEG accepted; invalid/oversized files rejected | PASS |
| MEM-04 | Invalid end date before start date | HTTP 422 | PASS |
| MEM-05 | Update and soft archive | HTTP 200; archived member hidden from detail route | PASS |
| ANA-01 | Analytics totals and members without payment proof | Count matches non-archived JSON records without proof metadata | PASS |
| ANA-02 | H-7 and H-3 reminder groups | 7 days maps to H-7; 3 days maps to H-3 | PASS |
| CHAT-01 | Known price FAQ and unknown question | Grounded answer and safe fallback returned | PASS |
| SEC-01 | Missing CSRF token on logout | HTTP 403 | PASS |
| AUTH-03 | Logout and session invalidation | HTTP 200; subsequent `/api/v1/me` HTTP 401 | PASS |

> The test runner executes 16 test blocks, including duplicate contact validation, payment proof handling, the analytics count for members without proof, and distinct H-7/H-3 reminders. Final runner summary is 16/16 passed.

## Manual browser check

On 4 December 2026, the admin sign-in message and Console showed 4 upcoming memberships (H-7: 2, H-3: 2). The Membership table displayed distinct H-7/H-3 badges for the active sample members.

With the fixed six-member demo fixture, the Console and admin-entry toast report four upcoming memberships (H-7: 2, H-3: 2) and six non-archived members with no payment proof. These counts are calculated from the in-memory fixture.

## Automated test coverage boundaries

- These tests exercise the Node.js in-memory demo runtime, not MySQL.
- They do not constitute a penetration test, external device/browser compatibility certification, or real-world UMKM user acceptance test.
- Visual responsiveness has been implemented with CSS breakpoints but not validated on a physical device/browser farm in this environment.
- SQL import was not executed because this environment has no MySQL/MariaDB client or server.
- Live LLM evaluation was not executed because no model provider/key was supplied and chatbot is currently FAQ-based.
- Public internet deployment and its HTTPS termination were not tested because no hosting/domain credentials were supplied. Local testing uses HTTP.

## Test data hygiene

Tests create temporary QA members and payment proofs in memory; the test setup resets the fixture before and after the suite. Each app start likewise reloads `fixtures/demo-seed.json`. Uploaded proof bytes, member/package edits, activity logs, and chat history are not persisted. Existing `storage/db.json` and `storage/payment-proofs/` files are left untouched.
