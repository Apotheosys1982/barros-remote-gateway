import React, { useEffect, useState } from "react";
import { ArrowUpRight, KeyRound } from "lucide-react";

// A privately supplied bookmark carries only the destination origin. Never
// accept a redirect from a query, or auto-navigate on mount.
let address = "";
if (DEMO && location.hash.startsWith("#workspace=")) {
  address = new URLSearchParams(location.hash.slice(1)).get("workspace") || "";
  history.replaceState(null, "", location.pathname);
}
async function approved(raw) {
  try {
    const url = new URL(raw.trim());
    const pin = document.querySelector('meta[name="workspace-pin"]')?.content;
    if (
      !pin ||
      url.origin === location.origin ||
      url.protocol !== "https:" ||
      ![url.origin, url.origin + "/"].includes(raw.trim())
    )
      return "";
    const hash = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(url.origin),
    );
    const hex = Array.from(new Uint8Array(hash), (x) =>
      x.toString(16).padStart(2, "0"),
    ).join("");
    return hex === pin ? url.origin + "/" : "";
  } catch {
    return "";
  }
}
export default function WorkspaceLink() {
  const [draft, set] = useState(address),
    [target, allow] = useState(""),
    [open, toggle] = useState(false);
  useEffect(() => {
    let live = true;
    approved(draft).then((value) => {
      if (live) {
        allow(value);
        if (value) address = value;
      }
    });
    return () => {
      live = false;
    };
  }, [draft]);
  const title = "Access Private Workspace";
  const content = (
    <>
      <KeyRound />
      {title}
      <ArrowUpRight />
    </>
  );
  return (
    <section className="workspace-link" aria-label="Private access">
      <div>
        <p>
          Connect to your organization’s private network and sign in with a
          passkey. Upload files again there. Sandbox activity stays in this tab.
        </p>
        {open && !target && (
          <label>
            Private Gateway address
            <input
              aria-label="Private Gateway address"
              type="url"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              value={draft}
              onChange={(e) => set(e.target.value)}
              placeholder="https://…"
            />
            <small role="status">
              {draft
                ? "Address doesn’t match this installation. Check with your administrator."
                : "Use the address or private bookmark from your administrator. Enter no codes or personal information."}
            </small>
          </label>
        )}
        {target && (
          <small>
            If the new tab won’t load, check your private connection or contact
            your administrator.
          </small>
        )}
      </div>
      {target ? (
        <a
          href={target}
          target="_blank"
          rel="noopener noreferrer"
          referrerPolicy="no-referrer"
        >
          {content}
        </a>
      ) : (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => toggle(!open)}
        >
          {content}
        </button>
      )}
    </section>
  );
}
