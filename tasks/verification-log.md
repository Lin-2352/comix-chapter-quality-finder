# Verification log

Date: 2026-12-13 (Asia/Kolkata)

## Local checks

| Check | Input/command | Expected | Observed | Evidence |
|---|---|---|---|---|
| Ranking and image fixtures | `npm test` | All synthetic policy and image cases pass | 10 tests passed, 0 failed | Terminal output during this session; test sources in `tests/` |
| Dependency audit | `npm audit` | No known dependency vulnerabilities | 0 vulnerabilities | Terminal output during this session |
| Static site response | `npm start`, then `GET http://127.0.0.1:8787/` | Site HTML returned | HTTP 200, `text/html; charset=utf-8` | Local smoke check; server stopped afterward |
| No server comparison API | `GET http://127.0.0.1:8787/api/compare` | No crawler endpoint | HTTP 404 | Local smoke check |
| Report import UI | Chromium headless; selected an in-memory `comix-quality-report/v1` fixture with two synthetic providers | Parses locally and reports calibrated recommendation state | Initial smoke check parsed the fixture. After that check, the product was changed to hard-code the live calibration gate off; source-level test confirms multi-release imports cannot enable it. Runtime import was not rerun after this gate change. | Browser smoke check plus `tests/site.test.js`; fixture was synthetic, not a live Comix result |
| Extension/config syntax | `node --check` on JS modules; JSON parse on extension manifest and Vercel config | No syntax/parse errors | Passed | Terminal output during this session |

## Not verified yet

- `npm ci` was attempted but Windows returned `EPERM` while unlinking Sharp's native binary. `npm install` restored the package and the full test suite passed afterward. A fresh clean install on this workstation should be retried once the file lock is cleared.
- The current extension has not been loaded in a clean interactive Chromium profile. The headless browser build used for the report-import check does not expose the extension service worker, so it cannot validate the unpacked extension.
- No fresh Chapter 33 live image comparison was run. Existing page samples/crops are historical and include false blank-margin matches; they cannot establish a quality winner.
- Vercel and Render CLIs are not installed, no account authentication is configured, and neither deployment has been created.
- ADB reports no connected device in the prior workspace check. Android live lookup remains unverified and currently is not implemented by the report-import website.
