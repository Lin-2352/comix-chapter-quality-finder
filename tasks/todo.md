# Delivery checklist

Status at plan revision: implementation, live measurements and device validation are pending. Add evidence beside each item as work proceeds.

- [x] Identify the reference chapter. User screenshots 1 and 2 show The Villain Wants to Live, Chapter 33, Tapas selected. Both supplied URLs returned HTTP 200 with matching HTML titles.
- [x] Reconcile title filter and reader Chapter list for Chapters 33 and 35. Browser evidence confirms seven Chapter 33 IDs and six Chapter 35 groups match supplied screenshots. Evidence in evidence/chapter-33.json and chapter-35.json.
- [ ] Verify live image decoding. 21 page samples per release were captured in an interactive Chrome session. Fresh server-side access now hits Cloudflare and must report incomplete rather than claim image access.
- [ ] Validate panel matching on synthetic blur, JPEG damage, upscaling, sharpened upscale, different page splits, exact pixel ties and order independence. Seven synthetic test suites pass. Live crop matching found blank-margin matches. Do not claim winner.
- [x] Test policy cases for zero, one and multiple officials, partial inputs, unknown badges, close results, identical pixels and shuffled order. npm test: seven suites pass.
- [ ] Live comparison remains inconclusive. The logged capture records 21 page samples per provider. evidence/official-crops.jpg shows the current matcher paired blank margins. Repair matching before claiming winner.
- [ ] Extension button tested in an unpacked temporary Chrome profile. Local discovery trigger works. Server comparison still hits Cloudflare. Context-menu reader discovery is unresolved.
- [ ] Deploy and verify Vercel Hobby and Render Free. No provider CLI authentication is configured. Android ADB currently lists no device. Request device later as user specified.
- [ ] Re-run final checks, attach reproducible evidence and list any outstanding failures. Claim delivery only when the requested desktop and mobile workflows pass.

Evidence entry for each item: input and version | command or steps | expected | observed | date and artifact path.
