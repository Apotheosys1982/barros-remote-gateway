# Private workspace access

## From the public sandbox

Select **Access Private Workspace**. Use the private address from your administrator if asked. A configured bookmark makes this a single click. Connect to the approved network first. If the page is unreachable, check the private connection and host or contact your administrator. Verify the destination address before entering a key. The access key belongs only on the private origin. Sign in there and upload operational documents again. This opens an independent tab. A sandbox role, file, draft or approval grants no access.

The deployment operator sets WORKSPACE_SHA256 to the lowercase SHA-256 hex digest of the canonical HTTPS origin (including a nondefault port, no trailing slash) before npm run build. Generate it locally from the private installation with this command in the repository.

```sh
export WORKSPACE_SHA256="$(node --input-type=module -e 'import {file,read,digest} from "./server/store.mjs"; console.log(digest(new URL(read(file).provider.origin).origin))')"
npm run build
node tools/check-demo.mjs
```

Only demo/ may be published. With no pin the destination stays disabled. A different customer can build with their own installation digest. The operator can privately distribute a bookmark consisting of the sandbox root followed by #workspace= and the percent-encoded origin. The browser removes the fragment on load. It accepts only the matching origin and links only to its root. A digest can be guessed and is neither a secret nor authentication. Keep bookmarks and private destinations outside public artifacts. No public request probes private services. The link suppresses opener and referrer. A failed private navigation is reported by the browser, with troubleshooting guidance in the original tab.

## Enrollment and return

1. Verify the request through an independent, already established channel before adding a peer, issuing an invitation, rotating a key or recovering an owner. Use a trusted in-person check or an established corporate identity process. Do not accept a voice, video, image or caller-provided callback number as sufficient proof. Record the authorization through the organization’s controlled process. This is a human control.
2. From an admitted device choose **Enroll this device**. Check the single-use invitation before creating a passkey. Save the separate random access key when it appears. The screen clears after five minutes. Store the key separately from the passkey and its recovery account. Never send either in chat or put it into a link. The private host stores a digest of the generated key. The application does not store it in browser storage.
3. On return, enter the access key, then **Check access key**. Only after validation does the browser offer **Sign in with passkey**. The host restricts the challenge to that credential, enabled user and peer. The existing attempt limit covers both paths. A successful key check alone issues no session. Sessions expire after ten minutes. A key cannot stop misuse of a stolen live session. The two steps do not certify independent factors.
4. For lost devices revoke the credential and associated access immediately. For a lost key or upgrade from rc.1, after independent identity verification, stop the host and use `node tools/manage.mjs issue-key CREDENTIAL_ID` with the exact enrolled credential ID from the protected host inventory. Deliver the owner-only AccessKey.txt privately. Remove the file after verified custody before issuing another. This invalidates the previous key and retains the passkey. Restart and verify sign-in. Never copy that file into a package or backup. Legacy credentials without a hash cannot sign in until provisioned. For total credential loss follow [trusted owner recovery](RECOVERY.md).
