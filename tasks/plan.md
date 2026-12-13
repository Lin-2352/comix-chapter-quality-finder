# Comix chapter quality finder

Target: deliver a Chromium extension and a mobile-friendly website hosted on both Vercel Hobby and Render Free. A reader chooses a title, language and chapter, gets one recommended release only when evidence supports it, and can open that release directly. Both clients use the same comparator and selection policy. Hosting is static: all Comix access and image inspection must run in the user's browser. The hosted service must never receive Comix cookies or credentials.

Current implementation status: the browser extension has a lookup/sample/export workflow, exact-origin image permission flow, mobile layout and downloadable Android bundle. Desktop and Android extension runs are not yet exercised against the live site. The mobile-friendly static PWA imports and reviews reports; live Android lookup uses the extension in Vivaldi, not the PWA alone. Image metrics are synthetic-tested, not calibrated against manually matched live pages; multi-release quality recommendations are intentionally disabled until that validation passes.

## Hosting targets and constraints (provider docs checked 2026-12-13)

- Deploy the same static PWA from `public/` to both hosts, using the private GitHub repository's `main` branch. Use Vercel Hobby as the primary URL and Render Free Static Site as the independent mirror/fallback. Keep both deploys static; do not add paid functions, databases, storage, or server-side Comix fetching.
- Vercel Hobby is free for personal, non-commercial projects. Its included monthly usage is capped; exceeding a limit can suspend use of that feature until the applicable reset. Record the deployed URL and inspect the usage dashboard after deployment. Source: https://vercel.com/docs/plans/hobby
- Render offers free static sites on its global CDN with automatic Git deploys and managed TLS. Static sites do not sleep and do not consume the free web-service instance-hour pool. They do count against monthly bandwidth and build-pipeline included usage; exceeding limits can pause service/builds if there is no payment method, and can incur charges if billing is enabled. Check the current workspace limits and billing settings before/after deployment. Sources: https://render.com/docs/static-sites and https://render.com/docs/free
- Render's 15-minute idle sleep and ~1-minute wake-up are for Free web services, not this project's static-site deployment. Do not claim either host is unlimited or promise 24/7 operation. Stop if either dashboard proposes a paid service/add-on or unexpected billing.
- Neither static host is a backend capable of bypassing Comix's Cloudflare checks. All Comix access and image inspection must run in the user's browser. The hosted service must never receive Comix cookies or credentials.
- The mobile site can display/import a comparison report. Fresh phone-side extraction from Comix must be separately proven; a desktop extension report imported on Android does not count as standalone Android lookup.

## Decide what wins

| Verified official releases | Eligible releases for the recommendation |
| --- | --- |
| Zero | All releases |
| One | The single official release, selected by reader preference |
| Multiple | All official releases, compared on image quality |

Measure every accessible release, including unofficial releases. Present one primary reader link. Explain the reason for selection and show per-release findings in expandable evidence. If an unofficial scan measures better than the official selection, say so explicitly. Reserve the claim “best measured overall” for a comparison that supports it.

If the release list or badge status is uncertain, return “Comparison incomplete” and explain what is missing. A sole official release can be recommended by preference even if measurements are incomplete. With multiple eligible candidates, an unreadable contender or insufficient matching evidence prevents a definitive quality winner. Expand close comparisons across the chapter. If eligible versions have identical decoded artwork, choose one using a stable release ID and label the quality tie. If the evidence cannot distinguish different versions, report “No clear winner”. Never break a quality tie using uploader popularity or file size.

## Build and verify in order

1. Establish a real reference chapter. Record the title URL, language when Comix exposes it, volume or edition where relevant, exact chapter number, retrieval time and release IDs. Check pagination and manually reconcile the list against the site. Inspect the badge label and identify where its meaning comes from. Record uncertain badges as unknown. Verify reader links and decoded page access in the authenticated browser; independently verify that the static hosted service never accesses Comix. Use the reference chapter below.
2. Build the comparator. Match common artwork despite credit pages, different page splits, margins and cropping. Compare aligned regions at a common viewing scale and check native detail. Inspect linework, blur, compression and sharpening halos. Record match coverage across the beginning, middle and end and identify missing content separately. When the lead is small, coverage is poor or regions disagree, inspect additional pages. Document and calibrate the decision thresholds on known examples before evaluating the reference chapter.
3. Validate the decision. Use a known clean image and derived examples with blur, JPEG damage, upscaling, sharpening, split pages and identical decoded pixels. Keep independent examples for testing. Check every official-provider case, mixed quality, failed downloads, and independence from input order. For the live chapter, manually inspect matched crops from the selected release and its closest competitor. Record disagreement and investigate before claiming a winner.
4. Deliver the extension. From a clean install, open a title, select a chapter, compare releases and follow the one recommended reader link. Confirm the destination matches the selected release ID. Verify the incomplete-comparison and tie displays.
5. Deliver the mobile workflow. Provide the static PWA report viewer and deploy the same `public/` output to Vercel Hobby and Render Free Static Site from `main`, without paid add-ons or backend Comix fetching. Verify each public URL, HTTPS, manifest/icons/service worker, and report import with the local service stopped; check usage/billing dashboards. This import check does not establish fresh lookup. Verify fresh Chapter 33 lookup on Android using the extension in Vivaldi; request the Android device over ADB when the public extension bundle is available. On Android, open the same title, select the same chapter and compare it. Verify identical decisions for identical inputs across clients. Restrict image fetching to user-approved exact HTTPS origins from Comix reader pages.
6. Close the session with reproducible evidence. For each checklist item record the command or manual steps, input, expected and observed outcome, date, and evidence location. Keep source URLs, release IDs, page hashes, matched-region coordinates, component measurements and the policy decision sufficient to explain the live result. Record test output and the browser/device used. Mark a step complete only after its checks pass. If something is blocked, record the failing step and its effect on the result. Distinguish the specific chapter tested from broader site coverage.


## Reference chapter and discovery checks

The Villain Wants to Live has title URL https://comix.li/title/n7ee-the-villain-wants-to-live. The supplied Tapas reader URL is https://comix.li/title/n7ee-the-villain-wants-to-live/9904378-chapter-33.

On the title page, use Chapters, All groups and the exact chapter number. On the reader page, open the sidebar Chapter list and filter the dialog by the current chapter number and All groups. Respect the reader's group lock and navigation settings. Compare the complete release lists from both paths, including pagination. Reconcile by release ID. The selected row identifies the current release.

Screenshot reference for Chapter 33: seven rows. Tapas and Official have ticks. QI Scans, Vortex Scans, MistScans, Asura Scans and Reaper Scans have no visible tick. The highlighted Tapas row corresponds to release 9904378. For Chapter 35 the screenshot shows the same providers except Reaper Scans, six rows total. These are snapshot expectations. Discover the releases again for each chapter and report any changes.

## Live Chrome evidence, 2026-12-13

Direct HTTP returned 403. The existing Chrome 158 profile initially displayed a challenge and subsequently loaded The Villain Wants to Live. Filtering the title page and reading exact chapter link paths returned these release IDs in display order.

- Chapter 33 (7) — 11853801, 11825609, 11536667, 11114216, 9904378, 9817056, 6006757
- Chapter 35 (6) — 11853803, 11825621, 11536679, 11114282, 9904435, 9817063

Reader 9904378 showed 138 .rpage-page containers. The first three images with nonzero natural width measured 940 × 1848 each. This verifies browser access and sampled dimensions only. Full decoding, badge semantics, extension results and a quality winner remain unverified.

Live Chapter 33 badge inspection confirmed that releases 9904378 and 9817056 both use the is-official class and an SVG labeled Official. The other five rows have plain group links with a group icon. The current extension recognizes the two positive labels, but treats the unmarked rows as unknown. End-to-end ranking remains unverified.

### All seven Chapter 33 readers

Existing Chrome 158, using the approved DevTools connection. Navigated a single tab to the previously enumerated release URLs. For each, checked the exact reader URL, title, page container count and the first up to three images with nonzero natural dimensions.

| Release | Containers | Observed dimensions |
| --- | ---: | --- |
| 11853801 | 98 | 1200 × 800, 800 × 1463 twice |
| 11825609 | 135 | 940 × 1848 three times |
| 11536667 | 129 | 940 × 1848 three times |
| 11114216 | 98 | 800 × 1463 three times |
| 9904378 | 138 | 940 × 1848 three times |
| 9817056 | 135 | 940 × 1848 once |
| 6006757 | 102 | 1200 × 800, 800 × 1393 twice |

Each page reported HTML language en. This describes the page document and does not establish the translation language. These checks establish initial reader image access only. Page container counts and unmatched dimensions cannot establish artwork coverage or a quality winner.
