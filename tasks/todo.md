# Delivery checklist

Status: local comparator and static report viewer are implemented. Live source comparison, both hosted deployments, and Android lookup are still open proof gates.

- [x] Identify the reference chapter. User screenshots show The Villain Wants to Live, Chapter 33, Tapas selected. Evidence files: `evidence/chapter-33.json`, `evidence/chapter-35.json`.
- [x] Reconcile provider list snapshots for Chapters 33 and 35. Prior browser evidence records seven Chapter 33 releases and six Chapter 35 releases. This is a snapshot, not a guarantee that Comix still shows the same rows.
- [x] Remove the server-side Comix crawler path. Local and hosted site now serve static files; no Comix cookies or reader images are sent to a server.
- [x] Configure Vercel Hobby and Render Free Static Site to publish the same `public/` output. Vercel is the primary URL and Render the independent mirror/fallback; both remain static with no backend Comix fetch. Deployment and dashboard usage/billing checks are pending.
- [x] Implement report import on the mobile site; it parses a selected JSON file in the browser, validates the report schema, applies the same policy function, and keeps the file local.
- [x] Add a PWA manifest, PNG install icons and service-worker cache for the static report viewer. This supports offline report review only; offline/fresh lookup is not implied.
- [x] Add extension UI and browser-side workflow for filtering title rows, enumerating pages, opening provider readers, requesting optional `*.site` access without credentials, sampling images, and exporting a report.
- [x] Synthetic checks: `npm test` on 2026-12-13, 11 tests passed. Coverage includes official-provider policy, unknown/incomplete evidence, blur, JPEG damage, upscaling, sharpened upscale, split pages, stable exact-file ties, URL validation, static report handling, both static hosting configs, and fail-closed behavior before quality calibration.
- [x] Dependency audit: `npm audit --omit=dev` on 2026-12-13, zero vulnerabilities.
- [x] Local server smoke check: `npm start`; `GET /` returned 200 HTML and `/api/compare` returned 404. The site has no server-side comparison endpoint.
- [ ] Verify the new extension in a clean unpacked Chromium profile. Attempted isolated installs on 2026-12-13. The browser reports Developer mode is administrator-managed and “Your parent has disabled extension permissions”; extension pages are blocked. Temporary profiles were closed and removed. Do not bypass the device policy. UI injection, permissions, live pagination and report export remain unverified.
- [ ] Verify image fetches and decoded pages for all seven Chapter 33 releases. Provider CDN restrictions, referrer requirements, Cloudflare and image host domains may still produce unreadable candidates. Any unreadable eligible candidate must block a definitive winner.
- [ ] Calibrate the panel matcher on known live pages and manually inspect paired crops. `evidence/official-crops.jpg` shows the earlier matcher paired blank margins; that evidence does not support any Chapter 33 winner. The current extension and website deliberately suppress quality recommendations among multiple candidates until the new matcher is calibrated on live matched pages.
- [ ] Run a fresh complete Chapter 33 comparison and reconcile it with the latest Comix list, including official badge labels and release IDs. Current available browser evidence is historical, not a fresh comparison.
- [ ] Deploy Vercel Hobby and Render Free from authenticated accounts. The private GitHub repo is ready at `Lin-2352/comix-chapter-quality-finder`; `vercel` and `render` CLIs are not installed and no provider authentication is configured. After deployment, verify both public URLs, static assets, report import, and usage dashboards with no paid services or add-ons.
- [ ] Test on Android using ADB after connecting a device. A report import on Android verifies import only. Standalone fresh Android extraction from Comix is still unimplemented/unverified and must not be described as complete.
- [ ] Verify PWA installation, service-worker updates and offline report import on Android and a second desktop browser after the site is hosted.
- [ ] Re-run all final checks and update this checklist with command/steps, input, expected result, observed result, date and artifact path. Claim delivery only after requested desktop and mobile workflows pass.

## Hosting behavior verified from provider documentation

- Vercel Hobby is free for personal use within plan limits; excess use may make a feature unavailable until its usage window resets: <https://vercel.com/docs/plans/hobby>.
- Render Free web services sleep after 15 minutes idle; this project uses a static site, not a web service. Free usage and bandwidth limits still apply: <https://render.com/docs/free>.
- Render Blueprint static-site schema (`type: web`, `runtime: static`, `staticPublishPath`) is documented at <https://render.com/docs/blueprint-spec>.
