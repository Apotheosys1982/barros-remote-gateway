# Security posture

Review the [authenticated intake limits and trust boundary](docs/LEX.md) before enabling the optional workstation.

Evaluation candidate. Use synthetic or redacted test data. Have the customer security owner review isolation, retention, network policy and recovery before handling live information. Report concerns privately to the maintainer. Never publish session tokens, pairing files, tailnet details, order content or private adapter bundles.

The server binds loopback. The provider validates origin and peer context. WebAuthn requires user verification. Challenges expire after 90 seconds. Pairing grants and in-memory sessions expire after ten minutes. Active grant, session and device checks apply to operations. Reauthentication replaces the credential's session. The gateway issues no browser-persistent bearer token. Rotation uses re-enrollment and retirement. Device here denotes a credential associated with a network peer. Synced passkeys do not attest physical hardware.

Use a dedicated trusted account, FileVault, locked screens, encrypted backups and least-privilege network policy. The host uses private directories and restricted files, with no separate application-layer encryption. Local processes with the same OS privileges are inside the trust boundary. HTTPS termination requires the configured private provider. Never directly expose the loopback port.

The public sandbox has no identity proof, backend or live submission. Only static builds may be published. Its CSP blocks network connections from application code and allows same-origin assets and worker WebAssembly. Do not add analytics or third-party scripts. Browsers and the hosting platform remain trust dependencies. Use only test files.

[Two-step sign-in](ACCESS.md) binds one generated secret to one credential and peer. WebAuthn requires user verification. The device performs local verification. The server receives a signature. Follow [WebAuthn](https://www.w3.org/TR/webauthn-3/) and [OWASP authentication guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html) when reviewing changes. The key can be phished. Storage independence and recovery checks require operator review.
