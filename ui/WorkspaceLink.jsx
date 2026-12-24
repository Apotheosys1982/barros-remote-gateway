import React from "react";
import { LockKeyhole } from "lucide-react";

// Public builds deliberately have no access destination. Old bookmark
// fragments are discarded without parsing their values or contacting a host.
if (
  typeof window !== "undefined" &&
  DEMO &&
  location.hash.startsWith("#workspace=")
)
  history.replaceState(null, "", location.pathname);

export default function WorkspaceLink() {
  return (
    <section className="workspace-link" aria-label="Private access">
      <div>
        <p>
          Private access from this sandbox is temporarily disabled. Your work
          stays in this tab.
        </p>
      </div>
      <button
        type="button"
        disabled
        aria-disabled="true"
        title="Temporarily disabled"
        aria-describedby="workspace-status"
      >
        <LockKeyhole aria-hidden="true" />
        Access Private Workspace{" "}
        <small id="workspace-status">Temporarily disabled</small>
      </button>
    </section>
  );
}
