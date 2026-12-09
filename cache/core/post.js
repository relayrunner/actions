// After the job's steps: save what changed, when this job may save.
const L = require("./lib.js");

async function post() {
  const backend = L.getState("backend");
  // actions/cache and Blacksmith's stickydisk save in their own post steps.
  if (!backend || backend === "actions-cache" || backend === "blacksmith") return;
  const started = Date.now();
  const modal = L.modal();
  if (!modal?.own) {
    L.log("not saved: pull requests and forks read the cache but don't save it");
    return;
  }
  const paths = L.getState("paths");
  const key = L.getState("key");
  const before = L.getState("fingerprints") || {};
  // Docker has to stop before its dir can be read for a fingerprint or packed.
  if (paths.includes(L.DOCKER)) L.stopDocker();
  const broken = L.getState("broken") || [];
  const changed = paths.filter(
    (p) => broken.includes(p) || !before[p] || L.fingerprint(p, "after") !== before[p],
  );
  for (const p of changed) {
    const lines = before[p] ? L.fingerprintDiff(p, "before", "after") : [];
    if (lines.length) L.log(`${p} changed, e.g. ${lines.join(" | ")}`);
  }
  if (!changed.length) {
    L.log(`unchanged, nothing to save (checked in ${L.elapsed(started)}s)`);
    return;
  }
  L.log(`changed: ${changed.length} of ${paths.length} (checked in ${L.elapsed(started)}s)`);
  // Anything still mounted below a cached path (Docker's overlay mounts after it was killed), or a
  // leftover process holding files there (Docker's helpers, a dev server), would change it mid-pack.
  for (const root of changed) {
    const below = L.trySh(`awk '{print $2}' /proc/mounts | grep -E '^${root}/' | sort -r`);
    if (below) {
      L.log(`${root}: unmounting ${below.split("\n").length} mount(s) below it`);
      L.trySh(`echo '${below}' | xargs -r -n1 umount -l`);
    }
    const busy = L.holders(root);
    if (busy.length) {
      L.log(`${root}: stopping ${busy.map((b) => `${b.name}(${b.pid})`).join(", ")}`);
      for (const b of busy) L.trySh(`kill -9 ${b.pid}`);
    }
  }
  L.trySh("sync");

  let saved = 0;
  const dir = `${modal.own}/${L.slug(key)}`;
  L.sh(`mkdir -p '${dir}'`);
  await Promise.all(
    changed.map(async (p) => {
      const t = Date.now();
      const archive = L.archiveOf(modal.own, key, p);
      // A temp name, flushed to the Volume, then a rename: a job that restores meanwhile gets the
      // old archive or the new one, never half of one, and a save cut off leaves the old one.
      const pending = `${archive}.${process.pid}.tmp`;
      try {
        await L.shAsync(
          `tar ${L.TAR_KEEP} -I 'zstd -T0 -1' -cf '${pending}' -C '${p}' . && sync '${pending}' && mv -f '${pending}' '${archive}'`,
          L.SAVE_LIMIT_S,
        );
        saved++;
        L.log(`${p}: saved ${L.trySh(`du -sh '${archive}' | cut -f1`)} in ${L.elapsed(t)}s`);
      } catch (error) {
        L.trySh(`rm -f '${pending}'`);
        console.log(`::warning::RelayRunner cache: ${p} not saved (${error.message})`);
      }
    }),
  );
  // The launcher syncs the Volume again after the runner exits.
  L.trySh(`sync -f '${dir}'`);
  L.log(`saved ${saved} of ${changed.length} changed path(s) in ${L.elapsed(started)}s`);
}

post().catch((error) => console.log(`::warning::cache not saved: ${error.message}`));
