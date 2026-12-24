# Threat model and residual risks

| Scenario | Control | Remaining qualification |
|---|---|---|
| Unapproved device or public request | Restricted Serve route, admitted identity and address, bound credential | Audit device ownership, peer changes and network rules |
| Stolen device or session | User verification, expiry, revocation and peer binding | Unlocked devices, stolen live browser state and synced passkeys require incident response |
| Cross-origin or cross-installation replay | Exact host and origin, private in-memory tokens, isolated state | Do not share hostnames or duplicate installation identity |
| Misassigned permission | Server scope, record filters and precommit recheck | Administrative trust, review of granted scopes, no dual control for host admins |
| Hostile adapter or package | Fixed local provisioner, reviewed sources, strict manifest and content pin | Same-account workers are process separation only. Require OS sandboxing and signed distribution before untrusted adapters |
| Direct backend | No application TCP endpoint. Loopback forwarded headers trust the local host | A compromised host can read records. Require a dedicated customer-controlled account |
| Untrusted files and OCR errors | Local page and size limits, no document scripts, bounded text fields, manual review | Malformed and compressed images can stress memory. No universal document understanding or source authentication |
| Stale or duplicated changes | Serialized worker, revision comparisons, operation IDs and action receipts | Verify ambiguous outcomes before retry. No multi-host consensus |
| Sensitive logs | Action, actor, object key, time and status only in application audit | Local logs and snapshots need rotation, access controls and external integrity protection |
| Power loss and failed upgrades | Flushed writes, atomic rename, independent backups and previous pins | No crash-consistent multi-file database, signed upgrade service or automatic disaster recovery |

The gateway and client do not run arbitrary host commands or accept destinations from documents. Stop pilot use if isolation assumptions change.

## Impersonation and key custody

A convincing call or video can pressure an administrator to reset access. Require verification through an existing independent channel, record the decision and deliver credentials privately. Device compromise, co-located credentials, synchronized vaults, stolen sessions, coerced operators and a compromised host remain risks. A destination digest can be guessed from a known address. It authorizes no operations. Never enter a key into the public site.
