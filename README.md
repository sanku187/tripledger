# TripLedger

[Open TripLedger](https://tripledger-two.vercel.app/) · Sign up or sign in to save trips. The sample trip resets on refresh.

## Shared trips with Vercel and Supabase

For a member added by name, choose **Members → Manage → Create personal link**. Send it privately to that person. The link works once for 48 hours, including for a closed trip. They sign in or register, then confirm **Link account**. Expenses, deposits and splits stay on the original member. Use **Revoke link** or **Replace link** before redemption if necessary. A regular group invitation is for new members only.

[Set up Vercel with Supabase](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fsanku187%2Ftripledger&project-name=tripledger&repository-name=tripledger-cloud&products=%5B%7B%22integrationSlug%22%3A%22supabase%22%2C%22productSlug%22%3A%22supabase%22%2C%22protocol%22%3A%22storage%22%7D%5D)

Use Vercel Hobby for personal trips and select Supabase Free. Stop if prompted for a paid plan. If importing the existing repository, select Other and keep the output directory set to public. Connect Supabase from Storage to the production environment. Use static credentials with the pooled POSTGRES_URL and redeploy if connected after the first deployment. Keep database credentials in Vercel server environment variables only.

The first request creates the private tripledger schema using the database owner connection. TripLedger handles email/password accounts and secure cookies itself. The database stores trip history, member accounts and receipts. Neither local accounts nor sample transactions are uploaded. There is no email verification or password reset flow. Keep invitation links private.

Sign up on the production HTTPS address, create a trip, then invite members from that address. Test with a second account and refresh after recording a deposit. Export records regularly. Free projects may pause after inactivity.

Run `npm ci` and `npm test` for the SQLite and embedded PostgreSQL tests. The latter exercises the Vercel handler with a local database, including a database restart.

Shared trip expenses, treasurer-confirmed deposits, balance tracking and settlement reports. WhatsApp sharing opens a message preview. The sender chooses a chat and confirms delivery.

## Run locally

Use Node.js 26 with built-in SQLite. No package installation is needed.

1. Run `node local-server.mjs` from this directory.
2. Open http://127.0.0.1:3000/ or use the Windows launcher `Start TripLedger.cmd` instead, which uses port 3010.
3. Explore the temporary sample trip or sign up to save a new trip.

Run `node test.mjs` to test two accounts with an in-memory database on port 38647.

## Hosting

GitHub stores the source code. This version needs a running Node.js server and persistent writable storage. GitHub Pages alone cannot run the backend.

For a single-instance deployment behind HTTPS, set `HOST=0.0.0.0`, use the platform's `PORT`, set `SECURE=1` and point `DB` to a SQLite file on a persistent volume. Back up this file privately. It holds accounts, sessions, trips and receipts. A fresh deployment starts with an empty database.

Anyone with a trip invitation link can join that trip. Share links privately. Device alerts require the app to be open. Before public deployment, review registration controls, request limits and backups.
