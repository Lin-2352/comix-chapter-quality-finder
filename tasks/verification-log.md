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
| Current build and extension download route | Run the current `server.js` on isolated port 18880 and GET `/`, `/comix-quality-finder-extension.zip`, `/manifest.webmanifest`, `/sw.js`, `/api/compare` | Current artifacts return 200 with correct MIME; archive matches local bytes; API remains absent | 200 HTML, ZIP (`application/octet-stream`, 11,057 bytes), manifest (`application/manifest+json`), service worker; `/api/compare` 404. Served ZIP SHA-256 equals local `8de15554fc464533ffb4cfe69e28f199e607341a904c591264039b9a32871e78` | Node fetch smoke, isolated local process stopped after request, 2026-12-13 |
| PWA manifest/icons and service worker | `npm test` | Valid standalone manifest, 192/512 PNG icons, same-origin static-only cache | Passed; icon dimensions validated; worker excludes Comix/external URLs | `tests/site.test.js`, 12 tests passed, 2026-12-13 |
| Hosting configuration | Parse Vercel JSON and inspect Render Blueprint; `npm test` | Both publish same static `public/` directory | Passed | `vercel.json`, `render.yaml`, `tests/site.test.js`, 2026-12-13 |
| Android Chromium extension package | `npm run package:extension`; `npm test` | Download ZIP matches extension source byte-for-byte and appears in mobile viewer | Generated 8-file bundle (10,898 bytes); test verifies every ZIP entry against source | `public/comix-quality-finder-extension.zip`, `scripts/package-extension.py`, `tests/site.test.js`, 14 tests passed, 2026-12-13 |
| Scoped image-host permissions | Extension source checks and `npm test` | Discover reader image hosts before a second user click requests only those HTTPS origins; fetch without cookies | Implemented and source-checked; live host list and browser permission prompt remain unverified | `extension/results.js`, `extension/background.js`, `extension/manifest.json`, `tests/site.test.js`, 2026-12-13 |
| Provider badge parsing | `npm test`, inspect title-row parsing | Unknown badge markup must remain unknown and prevent a recommendation | Parser now recognizes only explicit official/unofficial metadata, otherwise returns `null`; live Comix DOM semantics remain unverified | `extension/results.js`, policy tests in `tests/comparison.test.js`, 2026-12-13 |
| Mobile comparison layout | CSS/source inspection and `npm test` | Comparison screen remains usable at phone viewport widths | Responsive styles implemented; actual Vivaldi Android rendering not yet checked | `extension/results.css`, `tests/site.test.js`, 2026-12-13 |
| Comix public HTTP reachability from this environment | Unauthenticated GET to supplied title and Chapter 33 reader URLs | Page content and usable CORS headers available | Both returned HTTP 403 with a Cloudflare “Just a moment…” page and no `Access-Control-Allow-Origin` header | PowerShell request output on 2026-12-13; this is server/environment evidence, not a test of the user's logged-in browser |
| Unpacked extension load | Isolated hidden Chrome and Chrome for Testing profiles; attempted `Extensions.loadUnpacked` | Extension page and service worker load | Chrome says Developer mode is administrator-managed and extension permissions are disabled; navigation to extension pages is blocked. Temporary profiles were closed and removed. | Chrome `chrome://extensions` UI text and `ERR_BLOCKED_BY_CLIENT` on 2026-12-13 |

## Not verified yet

- `npm ci` was attempted but Windows returned `EPERM` while unlinking Sharp's native binary. `npm install` restored the package and the full test suite passed afterward. A fresh clean install on this workstation should be retried once the file lock is cleared.
- The extension has not been exercised against Comix. The isolated test was blocked by browser policy; do not attempt to bypass it. Chrome's CLI load flag was also removed in recent branded builds, so manual Load unpacked requires permitted Developer mode.
- No fresh Chapter 33 live image comparison was run. Direct requests in this environment hit Cloudflare; existing page samples/crops are historical and include false blank-margin matches, so they cannot establish a quality winner.
- Vercel and Render CLIs are not installed, no account authentication is configured, and neither deployment has been created.
- Static PWA assets have only been checked locally; installation/offline behavior and public HTTPS endpoints are not yet verified because the sites are not deployed.
- The Android route now has an install bundle and a responsive comparison page, but no Android device is connected. Vivaldi Android install, page injection, permission prompts, memory behavior and successful comparison remain unverified.
- ADB reports no connected device in the latest workspace check. Live Android lookup is implemented through the Vivaldi extension path but remains unverified on a device; the report-import PWA alone does not perform lookup.
