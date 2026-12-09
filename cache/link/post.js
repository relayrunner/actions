// Unbinds the paths before stickydisk's own post step unmounts and commits the disk.
const { execSync } = require("node:child_process");
const paths = JSON.parse(process.env.STATE_bound || "[]");
for (const p of paths) {
  try {
    execSync(`sudo umount -l '${p}'`, { stdio: "inherit" });
  } catch {}
}
console.log(`[relayrunner cache] Blacksmith: unbound ${paths.length} path(s); stickydisk commits the disk next`);
