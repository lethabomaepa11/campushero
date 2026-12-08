# Single-device lost property desk

The home page is a working desk register, not a multi-campus student directory. It uses IndexedDB on one managed browser profile. No student sign-in, names, photos, phone numbers, email, analytics, or external data services are required. It starts empty. Do not use a shared student kiosk or a private browsing window for the operating desk.

1. Log a short item description and the area it was found. Leave any identifying feature off the register.
2. With the claimant physically present, independently check an identifying feature, then choose **Record claim**. Give them the generated private receipt. Do not post receipts publicly.
3. At pickup choose **Confirm pickup**, enter that receipt, and confirm the physical handover. Mistyped or replaced receipts cannot close the record. Remove completed entries when no longer needed.

Only a hash of each 80-bit randomly generated receipt is retained; the code is displayed once. If it is lost, verify ownership again and replace it. IndexedDB write transactions guard against stale browser tabs. Digital receipts are not identity documents; the desk worker remains responsible for ownership checks.

There is no cross-device sync, access management, backup or recovery in this edition. Browser storage removal also removes the register. Use HTTPS or localhost. A shared backend, retention policy and role-based staff access are required before a multi-user rollout. The existing Supabase issues remain open.

## Verify

Run `npm ci`, `npm run build` and start the Nuxt server with `node .output/server/index.mjs`. With Playwright available, run `node tests/desk.browser.mjs` against a local build (default: http://127.0.0.1:3000). Use `DESK_TEST_URL` to change the loopback port and `EDGE_PATH` to select an installed headless Chromium or Edge. Browser tests use an isolated empty profile and synthetic property only.


## Run the built app without hosting

Every successful desk PR acceptance run includes a **CampusHero-Desk** artifact. Download and extract the ZIP, then run `node serve.mjs` inside the extracted folder and open http://127.0.0.1:3074. The static files in `public/` can also be hosted over HTTPS; the register still belongs to each browser origin, not the server. A GitHub artifact is not a publicly hosted preview or production deployment.
