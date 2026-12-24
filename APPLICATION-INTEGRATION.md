# Register an application

[Lex 4i registration, scopes and recovery](docs/LEX.md) · contract 1 accepts numeric release candidates.

Only the trusted host operator provisions code. The web administrator can enable or stop approved packages. The [manifest validator](server/catalog.mjs) accepts contract 1, application ID, display name, numeric release, fixed IPC endpoint, ping health, organization.json storage, snapshot recovery and a mapping of operation names to scope and write flag. The installer binds a digest to each release. No remote destination or command field is accepted.

With the gateway stopped, in an authorized checkout with its dependencies installed, set CLAIMS and VOICE to the respective absolute roots.

```sh
node tools/provision.mjs claims "$CLAIMS"
node tools/provision.mjs voice "$VOICE"
node tools/manage.mjs verify
```

Either package may stand alone. Provisioning copies only approved local material into private storage. Never distribute that storage. Restart and check Applications. ClaimsForge exposes original synthetic orders and claims, plus Documents for real local OCR and reviewed intake. VoiceForge exposes one approved project, list and local answers through the existing bridge. Its full desktop and mobile service remains separate. No conversation migration, audio, dictation or privileged execution is included here.

For a new adapter implement the worker interface in [the contract](CONTRACT.md), register the fixed build entry, add scoped UI actions, test denial and independent startup, and document storage migration. Treat adapters as trusted code.

## Future consumers

A ClaimsForge extension can add separately authorized reconciliation operations. A Lex 4i adapter could expose read-scoped document evidence. An institutional Fieldnote provider could serve authorized catalog revisions, policies and schedules and separately permissioned student records. Preserve standalone mode and public providers. Require explicit offline caching rights, expiry, purge and access review before holding private evidence. No Fieldnote integration was activated. CapabilityForge can inventory [scope.json](docs/scope.json) without acquiring runtime privileges.

Use ClaimsForge 0.5.0 or a verified compatible revision providing 05_Packages/Access/claims.mjs. Earlier pilot sources lack this entry point. Reprovision the worker and private frontend together. DocumentReader and OrderReview must match the locked vendor archives. Keep each journal in the application. The sandbox provides no route to transfer its records.
