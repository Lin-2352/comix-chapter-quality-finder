# Delivery checklist

Status at plan revision: implementation, live measurements and device validation are pending. Add evidence beside each item as work proceeds.

- [x] Identify the reference chapter. User screenshots 1 and 2 show The Villain Wants to Live, Chapter 33, Tapas selected. Both supplied URLs returned HTTP 200 with matching HTML titles.
- [ ] Reconcile the filtered title list and reader Chapter list for Chapters 33 and 35. Verify all same-language releases, official badges and reader links against the visible chapter list.
- [ ] Verify image decoding separately from the extension and the standalone service.
- [ ] Validate panel matching and image-quality decisions on known degradations and independent examples. Record thresholds, results and ambiguous cases.
- [ ] Test zero, one and multiple official releases, a sharper unofficial release, inaccessible releases, identical artwork, close results and shuffled input.
- [ ] Capture a live comparison with coverage, measurements, selection reason and a manual review of matching panels. Verify the selected release URL.
- [ ] Install the desktop extension cleanly and complete the comparison from a real chapter page.
- [ ] Verify documented local startup and run a fresh comparison on both Vercel Hobby and Render Free with the local service stopped. Request the ADB device when ready for the standalone Android comparison and run it. Confirm parity on the same inputs.
- [ ] Re-run final checks, attach reproducible evidence and list any outstanding failures. Claim delivery only when the requested desktop and mobile workflows pass.

Evidence entry for each item: input and version | command or steps | expected | observed | date and artifact path.
