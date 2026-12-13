# Verification log

Date: 2026-12-13 (Asia/Kolkata)

## Local checks

| Check | Input/command | Expected | Observed | Evidence |
|---|---|---|---|---|
| Ranking and image fixtures | `npm test` | All synthetic policy and image cases pass | 11 tests passed, 0 failed | Terminal output during this session; test sources in `tests/` |
| Dependency audit | `npm audit` | No known dependency vulnerabilities | 0 vulnerabilities | Terminal output during this session |
| Static site response | `npm start`, then `GET http://127.0.0.1:8787/` | Site HTML returned | HTTP 200, `text/html; charset=utf-8` | Local smoke check; server stopped afterward |
| No server comparison API | `GET http://127.0.0.1:8787/api/compare` | No crawler endpoint | HTTP 404 | Local smoke check |
| Report import UI | Chromium headless; selected an in-memory `comix-quality-report/v1` fixture with two synthetic providers | Parses locally and reports calibrated recommendation state | Initial smoke check parsed the fixture. After that check, the product was changed to hard-code the live calibration gate off; source-level test confirms multi-release imports cannot enable it. Runtime import was not rerun after this gate change. | Browser smoke check plus `tests/site.test.js`; fixture was synthetic, not a live Comix result |
| Extension/config syntax | `node --check` on JS modules; JSON parse on extension manifest and Vercel config | No syntax/parse errors | Passed | Terminal output during this session |
| PWA assets and static routes | Start local server and GET `/`, `/manifest.webmanifest`, `/sw.js`, `/icon-192.png`, `/icon-512.png`, `/api/compare` | PWA files return 200; no comparison API | 200 for page/assets (1813/585/979/4591/16737 bytes); API returned 404 | Local PowerShell HTTP smoke check, 2026-12-13 |
| PWA manifest/icons and service worker | `npm test` | Valid standalone manifest, 192/512 PNG icons, same-origin static-only cache | Passed; icon dimensions validated; worker excludes Comix/external URLs | `tests/site.test.js`, 12 tests passed, 2026-12-13 |
| Hosting configuration | Parse Vercel JSON and inspect Render Blueprint; `npm test` | Both publish same static `public/` directory | Passed | `vercel.json`, `render.yaml`, `tests/site.test.js`, 2026-12-13 |
| Comix public HTTP reachability from this environment | Unauthenticated GET to supplied title and Chapter 33 reader URLs | Page content and usable CORS headers available | Both returned HTTP 403 with a Cloudflare “Just a moment…” page and no `Access-Control-Allow-Origin` header | PowerShell request output on 2026-12-13; this is server/environment evidence, not a test of the user's logged-in browser |
| Unpacked extension load | Isolated hidden Chrome and Chrome for Testing profiles; attempted `Extensions.loadUnpacked` | Extension page and service worker load | Chrome says Developer mode is administrator-managed and extension permissions are disabled; navigation to extension pages is blocked. Temporary profiles were closed and removed. | Chrome `chrome://extensions` UI text and `ERR_BLOCKED_BY_CLIENT` on 2026-12-13 |

## Not verified yet

- `npm ci` was attempted but Windows returned `EPERM` while unlinking Sharp's native binary. `npm install` restored the package and the full test suite passed afterward. A fresh clean install on this workstation should be retried once the file lock is cleared.
- The extension has not been exercised against Comix. The isolated test was blocked by browser policy; do not attempt to bypass it. Chrome's CLI load flag was also removed in recent branded builds, so manual Load unpacked requires permitted Developer mode.
- No fresh Chapter 33 live image comparison was run. Direct requests in this environment hit Cloudflare; existing page samples/crops are historical and include false blank-margin matches, so they cannot establish a quality winner.
- Vercel and Render CLIs are not installed, no account authentication is configured, and neither deployment has been created.
- Static PWA assets have only been checked locally; installation/offline behavior and public HTTPS endpoints are not yet verified because the sites are not deployed.
- ADB reports no connected device in the prior workspace check. Android live lookup remains unverified and currently is not implemented by the report-import website.
