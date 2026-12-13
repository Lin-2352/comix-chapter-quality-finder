# Comix chapter quality finder

Deliver a Chromium extension and a free-to-self-host mobile website. A reader chooses a title, language and chapter, gets one recommended release when the evidence supports a decision, and can open that release directly. Both clients use the same comparator and selection policy.

## Decide what wins

| Verified official releases | Eligible releases for the recommendation |
| --- | --- |
| Zero | All releases |
| One | The single official release, selected by reader preference |
| Multiple | All official releases, compared on image quality |

Measure every accessible release, including unofficial releases. Present one primary reader link. Explain the reason for selection and show per-release findings in expandable evidence. If an unofficial scan measures better than the official selection, say so explicitly. Reserve the claim “best measured overall” for a comparison that supports it.

If the release list or badge status is uncertain, return “Comparison incomplete” and explain what is missing. A sole official release can be recommended by preference even if measurements are incomplete. With multiple eligible candidates, an unreadable contender or insufficient matching evidence prevents a definitive quality winner. Expand close comparisons across the chapter. If eligible versions have identical decoded artwork, choose one using a stable release ID and label the quality tie. If the evidence cannot distinguish different versions, report “No clear winner”. Never break a quality tie using uploader popularity or file size.

## Build and verify in order

1. Establish a real reference chapter. Record the title URL, language, volume or edition where relevant, exact chapter number, retrieval time and release IDs. Check pagination and manually reconcile the list against the site. Inspect the badge label and identify where its meaning comes from. Record uncertain badges as unknown. Verify the reader links and decoded page access separately in the browser and the self-hosted service. Use the reference chapter below.
2. Build the comparator. Match common artwork despite credit pages, different page splits, margins and cropping. Compare aligned regions at a common viewing scale and check native detail. Inspect linework, blur, compression and sharpening halos. Record match coverage across the beginning, middle and end and identify missing content separately. When the lead is small, coverage is poor or regions disagree, inspect additional pages. Document and calibrate the decision thresholds on known examples before evaluating the reference chapter.
3. Validate the decision. Use a known clean image and derived examples with blur, JPEG damage, upscaling, sharpening, split pages and identical decoded pixels. Keep independent examples for testing. Check every official-provider case, mixed quality, failed downloads, and independence from input order. For the live chapter, manually inspect matched crops from the selected release and its closest competitor. Record disagreement and investigate before claiming a winner.
4. Deliver the extension. From a clean install, open a title, select a chapter, compare releases and follow the one recommended reader link. Confirm the destination matches the selected release ID. Verify the incomplete-comparison and tie displays.
5. Deliver the mobile website. Provide local setup for development and support both Vercel Hobby and Render Free for personal hosted use with no paid add-ons. Run comparisons on demand. Verify a fresh Chapter 33 comparison from each hosted URL with the local service stopped, record resource usage, and confirm access to reader images from the deployed service. Request the Android device over ADB when the running site is ready for the device test. On Android, paste the same title URL, select the same chapter and open the recommended release. Verify identical decisions for identical inputs across clients. Restrict source fetching to supported public hosts. A successful import of desktop results verifies import only. Live standalone lookup needs its own end-to-end run.
6. Close the session with reproducible evidence. For each checklist item record the command or manual steps, input, expected and observed outcome, date, and evidence location. Keep source URLs, release IDs, page hashes, matched-region coordinates, component measurements and the policy decision sufficient to explain the live result. Record test output and the browser/device used. Mark a step complete only after its checks pass. If something is blocked, record the failing step and its effect on the result. Distinguish the specific chapter tested from broader site coverage.


## Reference chapter and discovery checks

The Villain Wants to Live has title URL https://comix.li/title/n7ee-the-villain-wants-to-live. The supplied Tapas reader URL is https://comix.li/title/n7ee-the-villain-wants-to-live/9904378-chapter-33.

On the title page, use Chapters, All groups and the exact chapter number. On the reader page, open the sidebar Chapter list and filter the dialog by the current chapter number and All groups. Respect the reader's group lock and navigation settings. Compare the complete release lists from both paths, including pagination. Reconcile by release ID. The selected row identifies the current release.

Screenshot reference for Chapter 33: seven rows. Tapas and Official have ticks. QI Scans, Vortex Scans, MistScans, Asura Scans and Reaper Scans have no visible tick. The highlighted Tapas row corresponds to release 9904378. For Chapter 35 the screenshot shows the same providers except Reaper Scans, six rows total. These are snapshot expectations. Discover the releases again for each chapter and report any changes.

Direct HTTP checks returned 200 for both supplied URLs and HTML titles matching the title and chapter. Reader image decoding, the remaining release IDs, and an image-quality winner still require verification.
