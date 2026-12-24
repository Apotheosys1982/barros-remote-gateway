# Gateway contract 1

The private HTTP API requires an admitted peer, exact origin, JSON POST and an in-memory bearer session except during challenge and verification. Use ui/private.js for wire examples. Installation schema 1. There is no arbitrary proxy endpoint.

| POST | Responsibility |
|---|---|
| /challenge, /verify | WebAuthn creation by invitation or sign-in with an enrolled credential |
| /view | Grant-filtered workspace, operations and authorized administrative state |
| /admin | Scoped identity, permission, session and service controls |
| /invoke | Strict envelope {app, op, body}. Actor, installation and grants come from the host |
| /logout | Revoke this session |

Worker contract 1 uses seed(), available(), run(state,ctx,op,body). Context contains installation, user, session, scopes and records. Read handlers must be pure. Mutation handlers act on a serialized clone. The host rechecks authorization before granting commit and before returning. A worker persists by flushed temporary file and rename. This does not guarantee durability across power failure. Audit and record writes are separate.

ClaimsForge 0.5.0 derives EDI revisions and the last review from each document’s receipt history. Each mutation checks the selected document revision and any required evidence snapshot. The shared stream cursor orders receipts. Case records have individual revisions. In Documents the import cursor protects additions. Reviewed edits use the target item's revision. Imported rows require explicit human confirmation. Customer name and ID resolve to one account. Unknown records, unpriced products, contract conflicts and existing orders cannot be approved. Quantity is checked against human-reviewed values. EDI and imported documents retain separate journals. There is no claim of supplier authentication or cross-journal deduplication. Reuse a UUID only for the same intent. On 409 or ambiguous receipt, re-read the target before taking further action. ERP results are simulated.

The private challenge request contains exactly one invitation code (enrollment) or accessKey (returning credential). An authorized peer and a successful key check precede the authentication options. Verification requires the bound credential, user verification and a valid challenge. Registration returns issuedKey once. Neither browser state nor sandbox authorization grants private access. See [access procedures](ACCESS.md).

Clients refresh the registry, poll active lists and reconcile on reconnect. UI state and unsubmitted drafts are local. A prior snapshot does not confer ongoing authorization. Timeouts can leave the outcome uncertain. Read again before issuing another write.

## Provider version 1

Network providers bind one validated HTTPS origin, local port and independently approved peers to a stable peer key. Reject unknown origins, public forwarding and unapproved peers. Localhost is an isolated evaluation mode. New providers must supply equivalent controls and tests.

Evidence carries authority, record, revision, at, provenance, access, freshness, boundary and checks. A caller supplies an authenticated read and domain validator. Investigator adapters must check permission before and after retrieval and use a declared source map. The coordinator fixture permits selection of an approved field and defers conflicting evidence. No model has a write capability. No general host agent is deployed.
