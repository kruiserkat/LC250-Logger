# LC250 Logger

Live OBD-II dashboard and CSV logger for a 2026 Land Cruiser LC250. Runs in Chrome
(desktop or Android) and talks to a Bluetooth Low Energy OBD adapter (e.g. OBDLink CX).

- Run locally: `npm start`, then open http://localhost:8080 in Chrome
- Tests: `npm test`
- Demo mode works without an adapter.

Files: `app/pids.js` (what to read and how to decode it), `app/elm327.js` (adapter
commands and reply parsing), `app/transports.js` (Bluetooth + simulator), `app/app.js` (UI).
