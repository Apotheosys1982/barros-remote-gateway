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

ClaimsForge order intake uses a single active EDI review and global revision. Changing the target can invalidate another review. Case records have individual revisions. Document intake uses a separate, shared revision. An import requires reviewed=true and bounded rows. A review references an existing document ID. Check compares customer, SKU, quantity and price in cents. Only a match or a corrected entry can be approved. Customer and order ID duplicates are held. This is reconciliation against user-reviewed fields, with no independent supplier authentication. Operations use UUIDs for replay detection. On 409 re-read and compare. After a lost acknowledgment inspect the latest receipt before retrying. Reuse the operation identifier only for the same intent. Approval records a simulated result.

Clients refresh the registry, poll active lists and reconcile on reconnect. UI state and unsubmitted drafts are local. A prior snapshot does not confer ongoing authorization. Timeouts can leave the outcome uncertain. Read again before issuing another write.

## Provider version 1

Network providers bind one validated HTTPS origin, local port and independently approved peers to a stable peer key. Reject unknown origins, public forwarding and unapproved peers. Localhost is an isolated evaluation mode. New providers must supply equivalent controls and tests.

Evidence carries authority, record, revision, at, provenance, access, freshness, boundary and checks. A caller supplies an authenticated read and domain validator. Investigator adapters must check permission before and after retrieval and use a declared source map. The coordinator fixture permits selection of an approved field and defers conflicting evidence. No model has a write capability. No general host agent is deployed.
