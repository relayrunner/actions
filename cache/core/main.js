// Before the job's next steps: make the cached directories appear at their paths.
const fs = require("node:fs");
const L = require("./lib.js");

async function main() {
  const started = Date.now();
  const key = L.input("key") || "default";
  const paths = L.resolvePaths();
  if (!paths.length) throw new Error("list at least one directory in `path`, or a tool in `cache`");
  const modal = L.modal();
  L.saveState("paths", paths);
  L.saveState("key", key);

  if (!modal && L.onBlacksmith() && L.trusted()) {
    // Blacksmith: one sticky disk per key, mounted by the composite's next step at `root`; the link
    // step binds each path into it. Docker goes to Blacksmith's own builder instead.
    const root = `${require("node:os").homedir()}/.relayrunner-cache/${L.slug(key)}`;
    const linked = paths.filter((p) => p !== L.DOCKER);
    const diskKey = `rr-${key}-${process.env.RUNNER_OS}-${process.env.RUNNER_ARCH}`;
    L.log(`Blacksmith: sticky disk ${diskKey} at ${root} for ${linked.length} path(s)${linked.length < paths.length ? ", docker via setup-docker-builder" : ""}`);
    L.setOutput("backend", "blacksmith");
    L.setOutput("disk-key", diskKey);
    L.setOutput("root", root);
    L.setOutput("paths", linked.join("\n"));
    L.setOutput("docker", String(linked.length < paths.length));
    L.saveState("backend", "blacksmith");
    return;
  }

  if (!modal) {
    if (L.onBlacksmith()) L.log("Blacksmith, but this job isn't trusted to save: using actions/cache, so the sticky disk stays clean");
    // Not on a RelayRunner Modal sandbox: the composite action's next step runs actions/cache.
    const fallback = paths.filter((p) => p !== L.DOCKER);
    L.log(`no RelayRunner cache here; using actions/cache for ${fallback.length} path(s)`);
    if (fallback.length < paths.length) L.log("docker: not cached off RelayRunner (use a BuildKit cache backend there)");
    L.setOutput("backend", "actions-cache");
    L.setOutput("paths", fallback.join("\n"));
    L.saveState("backend", "actions-cache");
    return;
  }

  // Each path restores from the branch's own cache when it has one, else from the repo's.
  const sourceOf = (p) => {
    const own = modal.branch && L.archiveOf(modal.branch, key, p);
    return own && fs.existsSync(own) ? own : L.archiveOf(modal.dir, key, p);
  };
  // Docker only needs stopping when there's a Docker archive to restore into its dir.
  const docker =
    paths.includes(L.DOCKER) && fs.existsSync(sourceOf(L.DOCKER)) && L.stopDocker();
  if (modal.sweep) {
    // Saves cut off mid-write leave temp files; a saving job clears any older than a day. Archives
    // no saving job has restored or saved for a while go too, with their emptied folders. A branch
    // job tidies every branch's cache, so a deleted branch's cache doesn't stay forever.
    const stale = L.trySh(`find '${modal.sweep}' -name '*.tmp' -mmin +1440 -print -delete | wc -l`);
    if (stale && stale !== "0") L.log(`removed ${stale} leftover temp file(s)`);
    const expired = L.trySh(
      `find '${modal.sweep}' -name '*.tar.zst' -mtime +${L.EXPIRE_DAYS} -print -delete | wc -l`,
    );
    L.trySh(`find '${modal.sweep}' -mindepth 1 -type d -empty -delete`);
    if (expired && expired !== "0")
      L.log(`removed ${expired} archive(s) unused for ${L.EXPIRE_DAYS} days`);
  }
  // Each path restores on its own, all at once. Any failure (a broken archive, a slow Volume)
  // leaves that path empty, as on a cold run: the job goes on and the next saving job saves anew.
  const broken = [];
  await Promise.all(
    paths.map(async (p) => {
      const t = Date.now();
      const archive = sourceOf(p);
      // Whether this job may write where the archive is: then it marks it used, or removes it broken.
      const mine = !!modal.own && archive.startsWith(`${modal.own}/`);
      L.sh(`mkdir -p '${p}'`);
      if (!fs.existsSync(archive)) return L.log(`${p}: cold`);
      const clear = `find '${p}' -mindepth 1 -maxdepth 1 -exec rm -rf {} +`;
      try {
        // Docker's data dir starts out with what the image's dockerd wrote; the archive replaces it.
        if (p === L.DOCKER) L.sh(clear);
        await L.shAsync(`tar ${L.TAR_KEEP} -I 'zstd -T0' -xf '${archive}' -C '${p}'`, L.RESTORE_LIMIT_S);
        // A saving job marks the archive as used, so it doesn't expire while it's still restored.
        if (mine) L.trySh(`touch -c '${archive}'`);
        const where = modal.branch ? (mine ? " from this branch's cache" : " from the repo's cache") : "";
        L.log(`${p}: warm (unpacked ${L.trySh(`du -sh '${archive}' | cut -f1`)}${where} in ${L.elapsed(t)}s)`);
      } catch (error) {
        L.trySh(clear);
        broken.push(p);
        // A saving job removes a broken archive of its own now and saves this path afresh after the
        // job, even when the job leaves it unchanged (an empty npm cache stays empty).
        if (mine) L.trySh(`rm -f '${archive}'`);
        console.log(`::warning::RelayRunner cache: ${p} not restored (${error.message}); this job runs without it`);
      }
    }),
  );
  // What's there now, so the save can tell whether anything changed.
  L.saveState("broken", broken);
  L.saveState("fingerprints", Object.fromEntries(paths.map((p) => [p, L.fingerprint(p, "before")])));
  if (docker) {
    const t = Date.now();
    L.startDocker();
    L.log(`docker: restarted on the cache in ${L.elapsed(t)}s (driver ${L.trySh("docker info -f '{{.Driver}}'")})`);
  }

  L.saveState("backend", "modal-volume");
  L.setOutput("backend", "modal-volume");
  L.log(
    `ready in ${L.elapsed(started)}s (${
      modal.save ? "this job saves" : modal.branch ? "this job saves its branch's cache" : "read-only: this job won't save"
    })`,
  );
}

main().catch((error) => {
  console.log(`::error::${error.message}`);
  process.exitCode = 1;
});
