# Comix Chapter Quality Finder

This project has two pieces:

- A Chromium extension that reads the filtered Comix chapter rows, opens each release in a background tab, and samples image evidence in the browser.
- A static mobile-friendly site that opens a JSON comparison report exported by the extension. Report parsing happens on the device; it is not uploaded.

The report viewer is an installable PWA with offline access to its static UI. Offline install/report review does not provide fresh Comix lookup. For live Android lookup, use the Chromium extension in Vivaldi for Android; the mobile browser and extension path still needs device verification.

Comix requests and image decoding stay in the browser. The project does not send Comix cookies or credentials to a hosted service and does not bypass Cloudflare checks. If provider image requests are blocked or the provider list cannot be verified as complete, it reports an incomplete comparison instead of claiming a best-quality winner.

The image metrics have synthetic coverage but are not yet calibrated against manually matched live pages. Until that validation is complete, reports with multiple eligible releases deliberately show no quality winner. A sole verified official release can still be identified by the selection policy, clearly labeled as a policy choice.

## On-demand processing

Panelcheck 0.7 uses Vercel by default when you compare. Chrome locates the readers, fetches up to five approved samples per release and posts each image (up to 4 MiB) to /api/sample. This function uses Sharp to decode and calculate detail measurements in memory. The request contains image bytes, without chapter URLs or Comix cookies. The extension compares the returned measurements locally. Clear **Analyze samples on Vercel** before comparing for local processing. Render hosts the static viewer and ZIP only.

Closing the popup cancels client requests. Already accepted work can finish. There is no keepalive or reserved GPU. Network, site verification and permission delays affect elapsed time. The public endpoint checks request origin and limits image sizes. Origin checks alone cannot enforce a per-user quota.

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
4. Open a Comix title or reader page, click the Panelcheck toolbar icon, enter or confirm the chapter number and choose **Compare releases**. Keep the popup open until the comparison finishes.
5. In the comparison tab choose **Find releases and image hosts**, review the discovered HTTPS hostnames, then tap **Allow listed image hosts and compare**. The extension asks for optional access only to those exact origins and sends no cookies with image requests. Declining still permits provider discovery, but image measurements may be unavailable.
6. Download the JSON evidence report. Import it on the static site, including on a phone.

Android: download the extension bundle from the hosted viewer, extract it on the device, enable **Desktop Site** in Vivaldi, then open **Extensions → Manage Extensions**, enable **Developer Mode**, and choose **Load unpacked**. Select the extracted folder containing manifest.json. For a device connected and authorized over ADB, you can transfer the existing bundle with `adb push public/comix-quality-finder-extension.zip /sdcard/Download/` and extract it in the phone's Files app. Vivaldi documents Android extension support and manual unpacked loading, but notes that compatibility varies. The comparison UI is responsive; the workflow still requires verification on a connected device. Chrome for Android is not supported. See [Vivaldi's Android extension instructions](https://help.vivaldi.com/android/android-tools/extensions-on-android/).

`shared/ranking.js` is the canonical ranking policy. `npm run package:extension` syncs it into the static PWA and the self-contained extension bundle, then regenerates the Android ZIP. After changing the ranking policy or extension files, run this command and commit the generated copies and archive with the source.

## Deploy the same static site to both free targets

Both configurations publish only `public/`:

- **Vercel Hobby**: open [New Project](https://vercel.com/new/import), connect GitHub if prompted, and import `Lin-2352/comix-chapter-quality-finder` from `main`. Grant Vercel access to this repository if requested. `vercel.json` selects the Other preset, installs production dependencies for the image function, and serves `public/` directly. Confirm the project is on Hobby and review any optional paid features before deploying.
- **Render Free**: open the [Render Dashboard](https://dashboard.render.com/), connect GitHub and grant Render's GitHub App access to this repository, then choose **New > Blueprint** and select `main`. Review `render.yaml` before applying: it defines one static site publishing `public/`, no database or compute web service, and skips dependency installation. Confirm the service plan is Free before deploying.

After each deployment, record its HTTPS URL, then check `/`, `/manifest.webmanifest`, `/sw.js`, `/icon-192.png`, `/icon-512.png`, and `/comix-quality-finder-extension.zip` from a second browser with the local server stopped. Import a report to confirm local-only handling. Review each provider's usage and billing pages; free plans have limits and are not an unlimited-uptime guarantee. Render static sites do not sleep like its free compute web services.

No deployment has been made yet because no provider CLI/account authentication is configured in this workspace. Check each dashboard before deploying to confirm there are no paid services or add-ons.

## Verification

Run `npm test` for synthetic comparison and policy fixtures. Evidence and the active checklist are in `evidence/` and `tasks/todo.md`. Synthetic fixtures do not prove a live Chapter 33 winner; that requires readable, correctly matched live pages.
