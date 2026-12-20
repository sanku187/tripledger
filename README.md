# TripLedger

[Open the online demo](https://sanku187.github.io/tripledger/) · Sample data resets on refresh. The demo has no shared accounts.

To host shared trips, import this repository as a [Render Blueprint](https://dashboard.render.com/blueprints). The included render.yaml requests a **paid** web service and 1 GB persistent disk. Review costs before approving. Use the resulting HTTPS service URL for real accounts and invitations.

Shared trip expenses, treasurer-confirmed deposits, balance tracking and settlement reports. WhatsApp sharing opens a message preview. The sender chooses a chat and confirms delivery.

## Run locally

Use Node.js 26 with built-in SQLite. No package installation is needed.

1. Run `node server.mjs` from this directory.
2. Open http://127.0.0.1:3000/ or use the Windows launcher `Start TripLedger.cmd` instead, which uses port 3010.
3. Explore the temporary sample trip or sign up to save a new trip.

Run `node test.mjs` to test two accounts with an in-memory database on port 38647.

## Hosting

GitHub stores the source code. This version needs a running Node.js server and persistent writable storage. GitHub Pages alone cannot run the backend.

For a single-instance deployment behind HTTPS, set `HOST=0.0.0.0`, use the platform's `PORT`, set `SECURE=1` and point `DB` to a SQLite file on a persistent volume. Back up this file privately. It holds accounts, sessions, trips and receipts. A fresh deployment starts with an empty database.

Anyone with a trip invitation link can join that trip. Share links privately. Device alerts require the app to be open. Before public deployment, review registration controls, request limits and backups.
