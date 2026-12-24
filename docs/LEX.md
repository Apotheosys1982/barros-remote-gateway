# Optional Lex 4i workstation · rc.3

Use a reviewed [Lex release](https://github.com/Apotheosys1982/lex-4i) with authorized, digest-checked dependencies. Build the private bundle with LEX set to the absolute Lex source directory. Public builds always exclude this extension. The registration shim imports the Lex-owned adapter. A workstation build without LEX shows installation guidance.

Run on a stopped, backed-up test installation. Keep the existing provider and device policy.

```sh
export LEX=/absolute/path/to/lex-4i
npm run build
node tools/manage.mjs snapshot /protected/new-snapshot
node tools/provision.mjs lex "$LEX"
node tools/manage.mjs verify
```

Start the gateway as usual. As the owner create a synthetic matter. Use its access ID in the employee record list. Assign legal.read for review and legal.write for intake and notes. Legal users receive both by default. Curators also receive legal.manage to create matters with all-record access and legal.export to retrieve originals. Reserve all-record access for trusted operators. Grant administrators can assign privileged rights. Restricted documents additionally require their UUID or all-record access. Each commit requires live permissions. Changes to grants end sessions.

The only larger transport is POST /intake for authenticated legal.write users and the lex4i ingest operation. JSON is bounded to 1.7M characters with a 1 MiB decoded original. No arbitrary destination or executable. The client supplies an untrusted transcript with the original. Canonical hashes, conflict checks, draft separation and investigative reads belong to Lex. Review uploads as untrusted even when recognized. The customer host stores plain files under its operating system protections. Require encrypted storage. Limit testing to synthetic records pending independent security review.

For rollback remove the optional registration with tools/provision.mjs remove lex4i, retain the protected data and restore the prior verified distribution and snapshot before returning to rc.2. Never merge active installations. ClaimsForge and the bounded VoiceForge bridge remain separate workers.

See [fresh EIL receipt](lex-qualification.json). For a replay export LEX, LEX_SCAN and LEX_EXPECT alongside CLAIMS, VOICE and EIL. Generate these synthetic inputs with Lex tools/challenge.py. Test identities and credentials are ephemeral. Mobile and production acceptance remain open.
