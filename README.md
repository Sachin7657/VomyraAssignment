# Repeat-Caller History View — Vomyra Assignment

A local-only repeat-caller callback desk built with Node.js, Express, and React. Staff review repeat-caller history, approve fictional callbacks before a single mock Vomyra call is initiated, store the call ID and verified outcome, and read the last verified outcome through a mock Google Sheets adapter. If history retrieval fails, the UI explicitly shows `Unknown` instead of a false success.

## Quick Start

Requires **Node.js 24+** and **npm**. No credentials, API keys, external databases, or live calls are used.

```bash
npm ci
npm test
npm start
```

Open **http://127.0.0.1:3000**.

- `public/app.js` is pre-built. Run `npm run build` after editing `app.jsx`.
- To reset the local fixtures, stop the server, delete `desk.json`, and run `npm start`.

## Demos

- **Success flow — Approval & resolution:** [demos/success.mp4](demos/success.mp4)
  On Rahul Verma's refund ticket (`#101`), keep **Normal** selected, approve the pending callback to generate a call ID, choose **Resolved** to record the verified outcome, and reload to confirm persistence.
- **Failure flow — History outage & recovery:** [demos/failure.mp4](demos/failure.mp4)
  Click **Simulate history failure** (`GET /api/desk?fail=1`). Every row's last outcome becomes **Unknown** and mutating actions are disabled. Click **Retry history** to restore the saved call IDs and outcomes without re-approving.

## What You Can Try

- **Repeat-caller lookup:** Search `Rahul` to view both of his issues (`#101` and `#106`).
- **Issue workflow:** **Log enquiry** records inbound contact without changing ticket status; **Reopen issue** reopens a resolved ticket for a new callback; **+ New issue** attaches a ticket to an existing caller or generates a fictional one.
- **Approval & failure handling:**
  - **Reject** / **Cancel** close a pending request without initiating a call.
  - **Provider failure** simulates a pre-dial refusal (no call created). **Request retry** creates a fresh request requiring approval.
  - **Timeout** simulates a lost acknowledgement (`Uncertain` state) and blocks duplicate retries until reconciled with a verified outcome.

## Architecture & Implementation Notes

| File | Responsibility |
| --- | --- |
| `server.js` | Serves the React bundle from `public/` and exposes `GET /api/desk` (`Cache-Control: no-store`, `?fail=1` outage toggle) and `POST /api/actions` (optimistic `version` check returning `409` on stale submissions, atomic `desk.json.tmp` → `desk.json` writes). |
| `desk.js` | Normalized in-memory schema (`customers`, `issues`, `requests`, `calls`), mock Google Sheets reader (`sheets.read`), local [Vomyra Initiate Call](https://docs.vomyra.com/docs/api-reference/calls/create) mock (`initiate`), and validated state transitions (`change`). |
| `app.jsx` | Single-screen React 19 UI bundled with `esbuild`. Disables controls during requests and history outages so staff cannot act on unconfirmed state. |
| `desk.test.js` | 6 unit tests (`node --test`) covering approval gating, version conflicts, outage/recovery sorting, issue isolation, and provider failure/timeout paths. |

### Vomyra Contract & Mock Limits

- The local `initiate()` mock implements the `assistant_id` branch of `POST /v1/calls` (`customer_name`, fictional `customer_number` restricted to `0000000xxx`, 24-hex `assistant_id`, no `assigned_number`, and `additional_data` containing `{ issue, request }`).
- Only `Pending` requests with a matching `request` ID and current `version` can initiate a call. Initiated calls start with `result: null` so the grid continues showing only the latest timestamped, **verified** outcome.
- **Production scope:** This single-process demo uses local JSON storage and assumes a trusted local operator. In production, it would use a transactional database (e.g., MongoDB), authenticated staff approvals, idempotency keys, Vomyra webhooks for call outcomes, and the live Google Sheets API with retries/backoff.
