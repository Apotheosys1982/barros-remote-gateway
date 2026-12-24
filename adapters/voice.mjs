// Restricted adapter. Only reviewed VoiceForge project material in this install.
import { bridge } from "voice/mobile/bridge.ts";
const project = { id: "voiceforge", enabled: true, name: "VoiceForge" };
const deny = () => {
  throw Error("Unavailable");
};
const grant = { scope: "discuss", projects: ["voiceforge"] };
const studio = {
  task: () => null,
  room: () => ({ messages: [], thread: null }),
  projects: [project],
  act: deny,
  log: deny,
};
const dispatch = bridge(studio, true);
export const seed = () => ({});
export async function available() {
  return (await dispatch({ op: "list" }, grant)).projects.length === 1;
}
export async function run(state, ctx, op, args) {
  if (
    !ctx.scopes.includes("studio.read") ||
    (ctx.records !== "all" && !ctx.records.includes("voiceforge"))
  )
    return deny();
  const p = await dispatch({ op: "read", id: "voiceforge" }, grant);
  if (op === "projects")
    return { name: p.name, scope: p.scope, revision: p.version };
  if (
    op !== "ask" ||
    !ctx.scopes.includes("studio.ask") ||
    typeof args.text !== "string" ||
    args.text.length > 400
  )
    return deny();
  const r = await dispatch(
    {
      op: "ask",
      id: "voiceforge",
      mode: "local",
      version: p.version,
      text: args.text,
    },
    grant,
  );
  return {
    text: r.text,
    provenance: ["VoiceForge Discovery"],
    revision: p.version,
  };
}
