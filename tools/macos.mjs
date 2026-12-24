import { execFileSync as run } from "node:child_process";
import { join, resolve } from "node:path";
import { homedir } from "node:os";
import fs from "node:fs";
import { check, home, read, file } from "../server/store.mjs";
const label = "com.barros.RemoteGateway",
  domain = "gui/" + process.getuid();
const command = process.argv[2];
check(process.platform === "darwin");
process.umask(0o077);
const call = (...args) => run("/bin/launchctl", args, { stdio: "ignore" });
if (command === "stop") call("bootout", domain + "/" + label);
else if (command === "remove-login") {
  const persistent = join(homedir(), "Library/LaunchAgents", label + ".plist");
  if (fs.existsSync(persistent)) fs.unlinkSync(persistent);
} else {
  check(command === "start" || command === "install-login");
  check(read(file).schema === 1 && fs.existsSync(resolve("dist/index.html")));
  const path = join(
    command === "start" ? home : join(homedir(), "Library/LaunchAgents"),
    label + ".plist",
  );
  fs.mkdirSync(resolve(path, ".."), { recursive: true });
  run("/usr/bin/plutil", ["-convert", "xml1", "-o", path, "-"], {
    input: JSON.stringify({
      Label: label,
      ProgramArguments: [process.execPath, resolve("tools/host.mjs")],
      WorkingDirectory: process.cwd(),
      EnvironmentVariables: { GATEWAY_HOME: home, TAILSCALE_BE_CLI: "1" },
      RunAtLoad: true,
      ThrottleInterval: 30,
      StandardOutPath: join(home, "service.log"),
      StandardErrorPath: join(home, "startup.log"),
    }),
  });
  call("bootstrap", domain, path);
}
