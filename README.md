# BARROS Remote Gateway

[![Remote Gateway v0.1.0-rc.5](docs/surface/release.svg)](https://github.com/Apotheosys1982/barros-remote-gateway/releases/tag/v0.1.0-rc.5) · [**Open the live workspace**](https://barros-remote-gateway.netlify.app/) · [Mobile view](docs/surface/mobile.webp) · [Verification](docs/surface/BLACKBOX.json)

Review application availability, then open the document sandbox. Surface controls distinguish the demonstration from private operations.

![Remote Gateway public view](docs/surface/desktop.webp)

Private workspace navigation remains disabled. The sandbox does not grant operational access.

[Private Lex 4i integration](docs/LEX.md) · [Public evidence workstation](https://barros-lex-4i.netlify.app/)

<a href="https://barros-remote-gateway.netlify.app/"><img alt="Start here" src="docs/badges/start.svg"></a> <a href="ARCHITECTURE.md"><img alt="Read architecture" src="docs/badges/design.svg"></a> <a href="RECOVERY.md"><img alt="Verify recovery" src="docs/badges/restore.svg"></a>

[**Open the document sandbox**](https://barros-remote-gateway.netlify.app/) · [Release v0.1.0-rc.5](https://github.com/Apotheosys1982/barros-remote-gateway/releases/tag/v0.1.0-rc.5) · [Changes](CHANGELOG.md) · [Verification](BLACKBOX.md)

One customer-controlled computer can serve applications to multiple authorized people. Each person has their own session. The application service commits shared records, validates changes and rejects stale writes.

## Private access

**Access Private Workspace** is temporarily disabled on public sites. Use the private entry point supplied by your administrator. [Private sign-in](ACCESS.md).

ClaimsForge 0.5.0 owns intake and reconciliation. [Review the workflow checks](docs/acceptance.json) and [release boundaries](BLACKBOX.md).

## Try the sandbox

Choose **Open sandbox**. Use the [two-page scan](samples/example.pdf) or a redacted purchase order. See the original page alongside the recognized text. Compare source and proposed values, then confirm your review. Try changing the proposed quantity from 24 to 240 before adding. Check the order, resolve the difference and approve. Switch to Reviewer to inspect the same result without write controls.

![Scanned page and recognized text](docs/proof.png)

| | Public sandbox | Private installation |
|---|---|---|
| Document reader | In-browser English OCR on rendered pages | Same local reader |
| Identity | Switch sample roles | Peer admission and verified passkeys |
| Records | In-memory tab, reload resets | Reviewed fields in a shared application service |
| Connections | Static assets, no gateway client | Same-origin authenticated operations |
| ERP | Simulated | Simulated in this candidate |

Use test data only. Up to 20 pages and 15 MB per PDF or image. CSV and JSON are capped at 64 KB per file. Up to 10 orders per sandbox or private import, one product per order. Field suggestions use printed labels. Review the source by hand. This release has no live ERP connector.

## Run a clean evaluation

On macOS with Node 22.18+ and Chrome installed, use a fresh checkout.

```sh
sh tools/install.sh
npm run browser
node test/document.mjs
node tools/manage.mjs init local
npm start
```

Open the local address in the private pairing file described in [Installation](INSTALLATION.md). The gateway starts with zero applications. The public build is fully reproducible from this repository. Connecting the real adapters requires the separately authorized application checkouts. No model or hosted inference account required.

![Administration overview with synthetic records](docs/overview.png)

[Administration](ADMINISTRATION.md) · [Application integration](APPLICATION-INTEGRATION.md) · [Contract](CONTRACT.md) · [Threat model](THREAT-MODEL.md) · [Security](SECURITY.md) · [Ledger](LEDGER.md) · [Third parties](NOTICE.md) · [License](LICENSE)

Release candidate for evaluation. Physical phone acceptance, full VoiceForge migration, cold boot and production security review remain open.

## Public presentation

[Open Remote Gateway](https://barros-remote-gateway.netlify.app/) · [Install identity and release notes](presentation/RELEASE.md)

[![Public preview for Remote Gateway](presentation/files/barros-card-2845e471f4.jpg)](https://barros-remote-gateway.netlify.app/)
