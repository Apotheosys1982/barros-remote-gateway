import {
  read,
  file,
  write,
  check,
  home,
  enroll,
  secret,
  digest,
  init,
  audit,
  exclusive,
} from "../server/store.mjs";
import { provider, ts } from "../server/network.mjs";
import { verify } from "../server/catalog.mjs";
import fs from "node:fs";
import { join } from "node:path";
process.umask(0o077);
const [action, arg, port] = process.argv.slice(2);
function ticket(code, url) {
  const p = join(home, "Pairing.txt");
  fs.writeFileSync(
    p,
    url + "\n\nOne-time invitation (10 min)\n" + code + "\n",
    { mode: 0o600 },
  );
  console.log("Open Pairing.txt in your private installation folder.");
}
if (action === "init") {
  const cfg = provider(arg || "local", Number(port || 47321));
  if (cfg.name === "tailscale") check(cfg.peers.length === 1);
  ticket(init(cfg), cfg.origin);
} else {
  exclusive();
  const s = read(file);
  if (action === "issue-key") {
    const device = s.devices.find((d) => d.id === arg && !d.retired);
    check(device);
    const key = secret();
    fs.writeFileSync(join(home, "AccessKey.txt"), key + "\n", {
      flag: "wx",
      mode: 0o600,
    });
    device.accessHash = digest(key);
    console.log("Deliver AccessKey.txt privately and remove it after storage.");
  } else if (action === "recover" || action === "pair") {
    const user = s.users.find((u) => u.role === "owner");
    if (action === "pair") check(!s.devices.some((d) => d.user === user.id));
    for (const d of s.devices) if (d.user === user.id) d.retired = true;
    ticket(enroll(s, user.id), s.provider.origin);
  } else if (action === "peer") {
    check(s.provider.name === "tailscale");
    const status = ts("status");
    const p = Object.values(status.Peer || {}).find(
      (p) => p.ID === arg && !p.Expired && p.Online,
    );
    check(p && status.User[p.UserID]?.LoginName);
    s.provider.peers = s.provider.peers.filter((v) => v.node !== arg);
    s.provider.peers.push({
      login: status.User[p.UserID].LoginName,
      ips: p.TailscaleIPs,
      node: p.ID,
    });
  } else if (action === "unpeer") {
    check(s.provider.name === "tailscale");
    s.provider.peers = s.provider.peers.filter((x) => x.node !== arg);
  } else if (action === "verify") {
    for (const a of s.apps) verify(a);
    console.log("Verified", s.apps.length, "registered packages");
  } else if (action === "snapshot") {
    check(arg && !fs.existsSync(arg));
    fs.cpSync(home, arg, {
      recursive: true,
      filter: (p) =>
        ![
          "AccessKey.txt",
          "events.jsonl.tmp",
          "service.lock",
          "Pairing.txt",
        ].includes(p.split("/").at(-1)),
    });
    const snap = read(join(arg, "installation.json"));
    snap.invites = [];
    write(join(arg, "installation.json"), snap);
  } else throw Error("init, pair, recover, peer, unpeer, verify or snapshot");
  write(file, s);
  audit(action);
}
