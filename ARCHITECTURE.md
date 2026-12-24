# From one trusted operator to a shared installation

```text
Presentation       employee or admin browser • individual tab, selection and draft
Intelligence       local OCR • optional evidence coordinator • proposals only
                                 ↓ reviewed fields or named queries
Access             private HTTPS → network peer → passkey → grant → IPC
                                   ├─ audit and revocation
Data               ├─ ClaimsForge worker → versioned orders, claims and receipts
                   └─ VoiceForge worker → approved local project evidence
```

The gateway authorizes access to named operations. Each worker owns its application state. Client authority never follows from network admission. A single trusted UI renders data for both applications. Applications cannot register scripts or URLs. Worker processes have separate data directories and minimal environments but share a host OS account.

## Implementation lineage

| Foundation | Decision | Location |
|---|---|---|
| VoiceForge mobile listener | Retained separate loopback listener and private Serve exposure. Original route remains independent. | server/network.mjs, tools/host.mjs |
| VoiceForge passkeys | Generalized with the same SimpleWebAuthn library family, fresh installation, no copied credentials | server/auth.mjs |
| Local discussion | Reuse the original mobile bridge at provisioning time with restricted project and local ask operations | adapters/voice.mjs |
| Single operator | Replaced with individually scoped accounts, credential bindings and sessions | server/store.mjs, server/start.mjs |
| ClaimsForge | Bundle original order and case workflows locally. Keep the order ledger shared. Move current UI selection to the tab. | adapters/claims.mjs |
| Document intake | New OCR, document reconciliation and receipt stream, separate from the original synthetic EDI fixtures | ui/read-document.js, shared/orders.js, adapters/intake.js |
| Service recovery | New IPC workers, manifest and digest pins, health checks and bounded retries | server/catalog.mjs, server/services.mjs |
| Knowledge providers | Read-only browser and investigator contracts, with a real browser executive exercised on a fixture | adapters/evidence.mjs |

The gateway has no dependency on installed products, the Codex SDK or a language model. Role presets, enrollment defaults and trusted UI views are tailored to the first two applications. Adding another family currently requires reviewed host provisioning and presentation code.

## Deployment split

Vite selects the client at build time. The private build uses ui/private.js and serves through the host. The public build uses ui/demo.js. Only demo/ goes to Netlify. Both draw document logic from one source. The sandbox uses fictional roles, example data, a scripted VoiceForge preview and ephemeral decisions. Original scans remain in browser memory. Sharing a reviewed record in private mode submits fields, never the page images or raw recognized text. See [contract](CONTRACT.md).
