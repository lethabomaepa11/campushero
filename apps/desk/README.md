# CampusHero lost property desk (SvelteKit)

This app is the SvelteKit release candidate for the single-device lost property desk. It lives alongside the existing root project so nothing gets replaced before review.

1. Log a short item description and the area where it was found. Leave identifying details off the register.
2. Check an identifying feature with the claimant in person and choose **Record claim**. Give the displayed private receipt to the claimant.
3. At pickup choose **Confirm pickup**, enter the receipt and record the handover. An old receipt stops working when a new one is issued.

No account, student records, analytics, or external data service is required. Only a hash of the receipt is retained. Write transactions protect against stale tabs. The register belongs to a managed browser profile and its exact URL origin. Clearing site storage erases it; there is no sync or recovery. A university-wide rollout still needs staff access controls, a shared backend, retention and backup.

## Build

Node 22.12+ required. In `apps/desk` run `npm ci`, `npm run check`, then `npm run build`. GitHub Actions runs the browser journey against the generated files and attaches a downloadable release.

To test in the packaged format, copy `build/` to a `public/` directory alongside a copy of `scripts/serve-desk.mjs` named `serve.mjs`, then run `node serve.mjs`. In the app checkout, run `npx playwright install chromium` and `npm run test:desk`. The test accepts a loopback-only `DESK_TEST_URL` and, optionally, an existing Chromium-compatible `EDGE_PATH`.

## Hosting

For a preview project connected through GitHub, set the project root to `apps/desk`, build command to `npm run build`, and output to `build`. Serve at the root of an HTTPS origin. Do not point the existing production project at this candidate until the separate preview, review, and production approvals are in place. The downloadable CI artifact is not a hosted preview.

## Public synthetic test

The public Pages build must set both DESK_BASE_PATH=/campushero and VITE_DESK_SAMPLE_ONLY=true before npm run build. It is deliberately not the private desktop build. The intake offers fixed practice items only; all actions are browser-local, using a separate sample database, with no accounts, server submissions, or real records.

Only publish the generated build directory from a reviewed commit. The GitHub Pages source is a dedicated pages-campus-desk branch at / containing only generated static files, .nojekyll, and a build-provenance release.json. The root app on master and its hosting are unaffected. Use GitHub’s branch deployment; do not publish the normal desktop build publicly.

On a fresh Chromium browser context the browser smoke can also target the exact Pages URL, using DESK_TEST_SAMPLE_ONLY=1 and DESK_TEST_URL=https://lethabomaepa11.github.io/campushero/ with npm run test:desk. This path uses only preset browser-local samples and forbids network mutations.
