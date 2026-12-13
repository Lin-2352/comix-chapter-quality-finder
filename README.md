# Comix Chapter Quality Finder

This project has two pieces:

- A Chromium extension that reads the filtered Comix chapter rows, opens each release in a background tab, and samples image evidence in the browser.
- A static mobile-friendly site that opens a JSON comparison report exported by the extension. Report parsing happens on the device; it is not uploaded.

The report viewer is an installable PWA with offline access to its static UI. Offline install/report review does not provide fresh Comix lookup. For live Android lookup, use the Chromium extension in Vivaldi for Android; the mobile browser and extension path still needs device verification.

Comix requests and image decoding stay in the browser. The project does not send Comix cookies or credentials to a hosted service and does not bypass Cloudflare checks. If provider image requests are blocked or the provider list cannot be verified as complete, it reports an incomplete comparison instead of claiming a best-quality winner.

The image metrics have synthetic coverage but are not yet calibrated against manually matched live pages. Until that validation is complete, reports with multiple eligible releases deliberately show no quality winner. A sole verified official release can still be identified by the selection policy, clearly labeled as a policy choice.

## Run locally

Requires Node.js 22 or later. Python 3 is needed only to regenerate the Android extension ZIP.

```powershell
npm ci
npm start
```

Open `http://localhost:8787` to import a report. The website serves files from `public/`; it does not perform a fresh Comix lookup itself.

## Install the Chromium extension

1. Open `chrome://extensions` (or the equivalent in Chromium).
2. Enable Developer mode and choose **Load unpacked**.
3. Select the `extension/` directory.
4. On a Comix title page, set the provider filter to **All groups**, filter the chapter list to one chapter and choose **Compare releases**. From a reader page, choose **Compare this chapter**; the extension opens the matching title page to verify all groups.
5. In the comparison tab choose **Find releases and image hosts**, review the discovered HTTPS hostnames, then tap **Allow listed image hosts and compare**. The extension asks for optional access only to those exact origins and sends no cookies with image requests. Declining still permits provider discovery, but image measurements may be unavailable.
6. Download the JSON evidence report. Import it on the static site, including on a phone.

Android: download the extension bundle from the hosted viewer, extract it on the device, open Vivaldi's Extensions manager, enable Developer mode and choose **Load unpacked**. Open the extracted extension folder. Vivaldi documents Android extension support and manual unpacked loading, but notes that compatibility varies. The comparison UI is responsive; the workflow still requires verification on a connected device. Chrome for Android is not supported. See [Vivaldi's Android extension instructions](https://help.vivaldi.com/android/android-tools/extensions-on-android/).

`shared/ranking.js` is the canonical ranking policy. `npm run package:extension` syncs it into the static PWA and the self-contained extension bundle, then regenerates the Android ZIP. After changing the ranking policy or extension files, run this command and commit the generated copies and archive with the source.

## Deploy the same static site to both free targets

Both configurations publish only `public/`:

- **Vercel Hobby**: import this repository; `vercel.json` selects the Other preset, skips build and dependency installation, and serves `public/` directly. Do not enable paid add-ons. Hobby quotas apply.
- **Render Free**: create a Blueprint from `render.yaml`. It creates a static site from `public/`, not a compute web service. Render's static sites avoid web-service sleep behavior, but included usage limits still apply.

No deployment has been made yet because no provider CLI/account authentication is configured in this workspace. Check each dashboard before deploying to confirm there are no paid services or add-ons.

## Verification

Run `npm test` for synthetic comparison and policy fixtures. Evidence and the active checklist are in `evidence/` and `tasks/todo.md`. Synthetic fixtures do not prove a live Chapter 33 winner; that requires readable, correctly matched live pages.
