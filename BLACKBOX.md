## Remote Gateway v0.1.0-rc.5 · Surface verification

[Open the verification record](docs/surface/BLACKBOX.json). Automated regressions, virtual authentication checks, demonstration and document workflow checks. Private workspace navigation remains disabled. The sandbox does not grant operational access.

The earlier records below retain their original scope.

# BLACKBOX · v0.1.0-rc.2 · 24 December 2026

## v0.1.0-rc.4

[Fresh acceptance](docs/qualification.json) covers disabled navigation at 390 and 1440 px, no destination, input or external request, as well as authenticated Lex upload, device withdrawal and both existing adapters. Earlier navigation receipts refer to superseded builds.

## v0.1.0-rc.3

[Fresh EIL receipt](docs/lex-qualification.json). Virtual passkeys and synthetic documents. Two legal reviewers, independent note editors, source checks, real private OCR re-upload, stale rejection and access withdrawal. Nine Gateway unit tests and existing ClaimsForge and VoiceForge bridge checks passed. No physical, production or organization-scale acceptance.

Mac, Node 22.22.3, Chrome virtual authenticators and synthetic data. [Candidate checks](docs/qualification.json) contain implementation digests, test output digests, required markers and open rows. The [release](https://github.com/Apotheosys1982/barros-remote-gateway/releases/tag/v0.1.0-rc.2) carries separate synchronization evidence.

| Requirement | Observed disposition |
|---|---|
| Standalone | 48 ClaimsForge checks. Image-only random order and quantity recognized, blank second page flagged, wrong entry held, corrected and approved locally. Static reader substitute failed on unseen input. |
| Ownership | Matched installed package bytes to owner source and lock integrity. Rejected both wrong owner and copied reader in an isolated tree. No Lex adoption claimed. |
| Private access | 9 Gateway checks. Missing or incorrect access key refused. Login limited to the bound credential and peer. Verified offline rotation, old key denial, reauthentication, session withdrawal and device retirement with virtual credentials. |
| Shared records | Two authenticated editors corrected separate EDI records. Racing edits to one target produced one commit. Separate document checks, same-document conflict, attribution, replay and reconnect exercised. Restart and fixture rollback preserved a receipt. |
| Independent verification | Training registry held a one-cent contract disagreement even when both source and proposed entry agreed. No live ERP, supplier identity check or cross-journal guarantee. |
| Navigation | Isolated browser with a sandbox order opened the private sign-in build via intercepted destination. Root GET, no referrer, opener, sandbox state or credential transfer. Private host separately denied an unauthenticated view. No physical phone trial. |
| Governance | Ledger 1.2.0 passed 69 checks. Discovery returned the functional integrity procedure. No new blinded agent trial. |

Run with reviewed local CLAIMS, VOICE and EIL checkouts via npm run qualify. The reviewer controls test/owner-policy.json and verifies the policy covers the release. The runner cannot detect every disguised copy or a malicious rewrite of both policy and tests. Physical acceptance, cold boot, full VoiceForge workflows, external security assessment and enterprise scale remain open.

---

Historical receipt follows. The original machine receipt remains at [rc.1](https://github.com/Apotheosys1982/barros-remote-gateway/blob/v0.1.0-rc.1/docs/qualification.json).

# BLACKBOX · v0.1.0-rc.1 · 24 December 2026

Implementation checkpoint 776718d. Publication adds documentation and receipts. Mac host, Node 22.22.3, Chrome with virtual WebAuthn authenticators. Synthetic records only. [Gateway run](docs/qualification.txt) · [local raster run](docs/scan.txt) · [machine receipt](https://github.com/Apotheosys1982/barros-remote-gateway/blob/v0.1.0-rc.1/docs/qualification.json).

| Test | Observation |
|---|---|
| Clean checkout | Fresh clone, offline npm ci from cache, both output trees identical, 7/7 Node checks, standalone browser and document runs passed |
| Independent private gateway | Started empty, enrolled three identities in separate contexts. Spent invite, insufficient administration, mismatched peer and expired session rejected |
| ClaimsForge | Started without VoiceForge installed in test state. Inspected, corrected, raced approvals, retrieved shared order and exercised claims step |
| VoiceForge | Provisioned separately. Project listing and local answer passed with the actual bridge. Independent stop and restart preserved ClaimsForge |
| Access changes | Different record selections, scoped read/write denial, permission change, credential retirement, reauthentication, termination and restart passed |
| Transactions | Repeated operation replayed, stale change rejected, 1/2 concurrent approvals committed, credited to authorized actor, reader offline then refreshed 10/10 |
| Document path | Two-page raster PDF with no text layer. Page one yielded PO-4827, quantity 24, USD 12.50. Page two yielded 72618. Test changed proposed quantity to 240 and verified mismatch, correction and USD 300 approval. No ERP call |
| Private intake | Authenticated employee read the scan locally and shared reviewed fields. Owner saw 24 and approved. Restricted reviewer saw no document and could not modify. Employee retrieved approved state |
| Public deployment | Netlify 6b2d8597a1c6719a64ac4c60 passed role change, workflow, reset, CSV, JSON, duplicate routing and OCR with same-origin GET requests only. A second live run read an independently generated JPEG with random order ID and quantity 57. Invalid PDF rejected. No local or session storage match for test marker |
| Operational checks | Verified two registered packages, Serve listener alongside pre-existing route without Funnel, direct unqualified loopback request returned 403. Both service workers reached available. Passkey tests used isolated local state |
| CognitionForge | Browser executive received fixture evidence in dependency order with zero neural calls. Unauthorized sources, stale revision and invalid proposed action rejected. Conflict deferred. Host investigation is a read-only contract fixture |
| Failure recovery | Killed an adapter process. Recovery took 761 ms with receipt intact. Restart passed. Same workflow, synthetic version increment and rollback preserved order, including restart, login and verification at 1,050 / 1,108 ms |

## Measurements

One instrumented lab run. Startup to listener 155–215 ms. Forty authenticated local evidence reads at 4.03 / 5.32 ms p50 / p95 including local client overhead. Quiet CPU sample 0.0 / 0.0 / 0.1 percent, RSS 62,816 / 46,864 / 53,856 KiB for server and two workers. Excludes browser and Tailscale. Roughly 10 MiB per output. Two-page local read 2,358 ms, live 2,850 and 2,813 ms. These are observations on one machine. No throughput, first-touch WAN SLA or battery claim.

Live static JS, CSS, fonts, notices, icons, manifest, scan and share image matched local files. Hosting adds HTML and a toolbar asset. CSP blocked inline script and style attempts. No relaxation made. Tooling warns about the deferred PDF chunk size and ignored framework directives. The automated test is evidence for exercised flows only. The public site is unsuitable for confidential material.

## Render and limitations

[Desktop overview](docs/overview.png) at 1536 × 1024 retained the design reference's green navigation, editorial hierarchy, grouped metrics and activity list. The implementation shows registered counts, version names, role simulation and direct sandbox access. [Page review](docs/proof.png) and [390 × 844 viewport](docs/scan-mobile.png) show the source and transcription side-by-side or stacked. Mobile navigation uses a drawer. Chrome emulation does not establish iPhone or Safari behavior.

No cold reboot, hardware phone, production migration, real ERP, enterprise isolation audit, sustained stress test, Windows or Linux certification. The application update used a metadata fixture, not a different upstream engine. No older gateway release existed for a cross-version migration. Offline build used a populated npm cache. Full VoiceForge conversations, audio and dictation remain on the original service. A registered bridge is not full application parity.
