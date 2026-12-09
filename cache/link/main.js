// Binds each path into the sticky disk mounted at root, so one disk holds every path of a key.
const fs = require("node:fs");
const { execSync } = require("node:child_process");
const { slug } = require("../core/lib.js");

const input = (name) => (process.env[`INPUT_${name.toUpperCase()}`] || "").trim();
const sh = (command) => execSync(command, { stdio: "inherit", shell: "/bin/bash" });

const started = Date.now();
const root = input("root");
const paths = input("paths").split("\n").map((p) => p.trim()).filter(Boolean);
const user = `${process.getuid()}:${process.getgid()}`;
sh(`sudo chown ${user} '${root}'`);
const warm = fs.readdirSync(root).filter((name) => name !== "lost+found").length > 0;
for (const p of paths) {
  const source = `${root}/${slug(p)}`;
  fs.mkdirSync(source, { recursive: true });
  sh(`sudo mkdir -p '${p}' && sudo chown ${user} '${p}' && sudo mount --bind '${source}' '${p}'`);
}
fs.appendFileSync(process.env.GITHUB_STATE, `bound=${JSON.stringify(paths)}\n`);
console.log(`[relayrunner cache] Blacksmith: ${warm ? "warm" : "cold"} disk, bound ${paths.length} path(s) in ${((Date.now() - started) / 1000).toFixed(1)}s`);
