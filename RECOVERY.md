## Recover the Surface edition v0.1.0-rc.5

Check out tag `v0.1.0-rc.5` in a separate clone of [the repository](https://github.com/Apotheosys1982/barros-remote-gateway). Compare the tracked file hashes with the release inventory before following the installation guide. The release delta bundle needs public parent `58fcf9dcdbf47ba0c52ff44958ad9f081f0d1acb`. Verify with `git bundle verify` inside a clone containing the parent. Keep previous releases and personal state separate. Private workspace navigation remains disabled. The sandbox does not grant operational access.

# Verify, upgrade and recover

## Source reconstruction

In an empty directory containing the downloaded release attachments, compare SHA256SUMS with a trusted reference. A checksum delivered with its archive alone cannot authenticate the publisher.

```sh
shasum -a 256 -c SHA256SUMS
git clone gateway.bundle recovered
cd recovered
git fsck --full
git checkout v0.1.0-rc.2
sh tools/install.sh
npm run browser
node test/document.mjs
node tools/verify-release.mjs demo
```

An npm cache or dependency access is required. Compare same-platform tree hashes in [the receipt](BLACKBOX.md). Font rendering may vary by platform. Source recovery never restores private accounts or business data.

## Controlled maintenance

1. Quiesce traffic, inspect pending decisions and stop the host. Preserve the previous executable directory. Run `node tools/manage.mjs verify` then `node tools/manage.mjs snapshot /absolute/new/private-backup`. Limit backup permissions to the installation owner. Snapshots include sensitive records, configuration, credential public keys and private software. They omit the pairing ticket, invitations and live service lock. Keep the backup encrypted and outside Git.
2. Build the candidate in a separate directory. Check installation schema 1 and application contract 1. Test a copy offline with synthetic data. Never expose two copies under the same identity. Run package verification against the stopped home from the new code. Reuse the original home for the controlled start. Verify event history, enrollment, access denial and a known record before resuming work.
3. For one application reprovision from reviewed source and compare its digest with the approved build. On failure stop and run `node tools/provision.mjs rollback claimsforge` or use voiceforge. Verify, restart and compare the latest receipt. A prior package must be present and schema-compatible. The digest detects alteration after approval. It does not validate an untrusted build.
4. For a gateway rollback use the prior verified code and the latest compatible state. Preserve the current data separately before any restore. If schema is incompatible, reconcile accepted transactions and credential revocations before restoring a backup. Do not blindly re-enable old credentials. No automatic migration across incompatible schemas.
5. Lost owner access requires trusted local identity verification. Stop the service and run `node tools/manage.mjs recover` to retire existing owner credentials and generate a replacement ticket. Confirm the approved peer and re-enroll. Never use recovery as routine login.
6. To uninstall, stop the job, use `node tools/macos.mjs remove-login` if installed, verify its Serve route disappeared and preserve encrypted data before removing only the executable directory. Leave other routes untouched.

Public navigation is disabled in source. Do not restore older public artifacts or deployment pins during recovery. Do not roll authentication back to passkey-only mode on a reachable host. Isolate the previous version for recovery or keep this build and roll back compatible application data separately. Snapshots exclude AccessKey.txt. Revoke lost credentials and rotate compromised keys after any restore.
