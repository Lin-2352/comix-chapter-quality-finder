# Comix Chapter Quality Finder

A Chromium extension adds Compare releases to Comix title filters and the reader Chapter list. The mobile website uses the same flow.

## Local run
Requires Node.js 24+. Run npm ci, then npm start. Open http://localhost:8787.

## Extension install
Load the extension directory from chrome://extensions with Developer mode enabled. Set the comparison website in extension options when deployed.

## Hosted services
Vercel Hobby: connect the repo and deploy with vercel.json. Use no paid add-ons.
Render Free: create a service using render.yaml. It sleeps after inactivity and has temporary local storage.

## Evidence
Evidence is in evidence/. Run npm test for synthetic image and ranking fixtures.
Chapter 33 comparison remains inconclusive. Initial matched crops paired blank margins. This cannot support a quality winner.
Comix may challenge server-side browser requests with Cloudflare. The service does not bypass these challenges. A hosted comparison must confirm actual image access before scoring. The extension may use the reader images already loaded in the user browser, subject to Comix page access and browser security constraints.
