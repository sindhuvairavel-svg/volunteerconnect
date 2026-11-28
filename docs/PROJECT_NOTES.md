# Project notes (for report and viva)

## Why Django
Built-in authentication, password hashing, CSRF protection, sessions, ORM, transactions
and a test runner.

## Entities
Event 1-* Shift *-1 Zone; Shift 1-* Signup *-1 User; Signup 1-0..1 Attendance;
User 1-1 Profile; Announcement, Notification, AuditLog, ProcessedRequest, WriteLock.

## Permission matrix
| Action | Volunteer | Zone Lead | Organizer | Admin |
|---|---|---|---|---|
| Sign up / withdraw | own | - | - | - |
| Create, edit, publish, cancel shift | - | - | yes | yes |
| Approve / reject signup | - | own zone | yes | yes |
| Mark attendance | - | own zone | yes | yes |
| Announcement | - | - | yes | yes |
| Audit history | - | - | yes | yes |
| Change roles | - | - | - | yes |

## Rules
- Seats are held by `pending` and `approved` signups.
- One signup row per volunteer per shift (database unique constraint).
- Two shifts clash if A.start < B.end and A.end > B.start.
- Capacity reduced below signups: organizer confirms; newest pending / approved signups move
  to the front of the waitlist. Nothing is deleted and the audit keeps old and new state.
- Time change that causes a clash moves that signup to the waitlist.
- A freed seat goes to the oldest waitlisted volunteer who has no clash.

## State transitions
Shift: draft -> published -> cancelled (draft -> cancelled allowed).
Signup: pending -> approved / rejected; waitlisted -> pending / approved; any active -> withdrawn;
pending / approved -> waitlisted (capacity or time change).

## Viva answers
- Simultaneous signup: every change runs in one transaction that first updates the WriteLock
  row, so changes run one after another. The second request sees the seat as taken.
  (Trade-off: simple and safe, but all writes queue; fine for this size.)
- Retry / double click: the browser sends a `request_id`; the server runs it once.
- Who can change a record: checked on the server in `services.py`, not only in the UI.
- Disconnect: the page polls every 4 s (8 s timeout), shows a red banner and keeps the last
  update time. Polling was chosen because it works with Django's normal server.

## Pages and API
/, /login/, /register/, /checkin/<token>/, /certificate/, /qr/<token>.svg,
GET /api/state/?q=&zone=&when=&open=, POST /api/<action>/

## Limits (be honest in the report)
- Alerts and reminders are in-app only (no email or SMS).
- Certificate PDF supports Latin letters only.
- `runserver` is for the local demo, not public hosting.
- Django 4.2 and Python 3.8 are used for Windows 7 and no longer get all security updates.
- AI assistance used: yes (Claude). Add your name, student ID, mentor and dates in your report.
