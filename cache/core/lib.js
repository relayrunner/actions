// Shared by main.js and post.js. No dependencies: inputs come from INPUT_* variables, state and
// outputs go through the files GitHub names in GITHUB_STATE and GITHUB_OUTPUT.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execSync } = require("node:child_process");

const DOCKER = "/var/lib/docker";

const input = (name) => (process.env[`INPUT_${name.toUpperCase()}`] || "").trim();
const log = (message) => console.log(`[relayrunner cache] ${message}`);
const sh = (command) => execSync(command, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const trySh = (command) => {
  try {
    return sh(command);
  } catch {
    return "";
  }
};
const elapsed = (start) => ((Date.now() - start) / 1000).toFixed(1);

function appendFile(variable, line) {
  if (process.env[variable]) fs.appendFileSync(process.env[variable], `${line}\n`);
}
function setOutput(name, value) {
  const delimiter = `rr_${Math.random().toString(36).slice(2)}`;
  appendFile("GITHUB_OUTPUT", `${name}<<${delimiter}\n${value}\n${delimiter}`);
}
const saveState = (name, value) => appendFile("GITHUB_STATE", `${name}=${JSON.stringify(value)}`);
const getState = (name) => JSON.parse(process.env[`STATE_${name}`] || "null");

const home = os.homedir();
const expand = (p) => path.resolve(p.replace(/^~(?=$|\/)/, home));

// Where each tool keeps its cache, asking the tool when it's installed.
const MODES = {
  npm: () => [trySh("npm config get cache") || `${home}/.npm`],
  pnpm: () => [trySh("pnpm store path --silent") || `${home}/.local/share/pnpm/store`],
  yarn: () => [trySh("yarn cache dir") || `${home}/.cache/yarn`],
  go: () => [trySh("go env GOMODCACHE") || `${home}/go/pkg/mod`, trySh("go env GOCACHE") || `${home}/.cache/go-build`],
  cargo: () => [`${home}/.cargo/registry`, `${home}/.cargo/git`],
  pip: () => [trySh("pip cache dir") || `${home}/.cache/pip`],
  uv: () => [trySh("uv cache dir") || process.env.UV_CACHE_DIR || `${home}/.cache/uv`],
  docker: () => [DOCKER],
};

function resolvePaths() {
  const paths = input("path")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map(expand);
  for (const mode of input("cache").split(/[\s,]+/).filter(Boolean)) {
    if (!MODES[mode]) throw new Error(`unknown cache mode "${mode}" (try ${Object.keys(MODES).join(", ")})`);
    paths.push(...MODES[mode]().map(expand));
  }
  return [...new Set(paths)];
}

// A path as a directory name: /root/.npm -> root.npm-<hash>
function slug(p) {
  const hash = require("node:crypto").createHash("sha256").update(p).digest("hex").slice(0, 8);
  return `${p.replace(/^\//, "").replace(/[^A-Za-z0-9._-]+/g, ".").slice(-40)}-${hash}`;
}

// Where this job runs, for jobs RelayRunner didn't start. Blacksmith's signal is a guess until an
// env dump on one of its runners confirms it.
function onBlacksmith(env = process.env) {
  return (
    Object.keys(env).some((name) => name.startsWith("BLACKSMITH_")) ||
    /^blacksmith/i.test(env.RUNNER_NAME || "")
  );
}

// Whether this job may save, off RelayRunner's sandboxes: a push, schedule or manual run on the
// default branch, from the repo itself.
function trusted(env = process.env) {
  if (!["push", "schedule", "workflow_dispatch"].includes(env.GITHUB_EVENT_NAME)) return false;
  let defaultBranch = "";
  try {
    defaultBranch = JSON.parse(fs.readFileSync(env.GITHUB_EVENT_PATH, "utf8")).repository?.default_branch || "";
  } catch {}
  return defaultBranch !== "" && env.GITHUB_REF === `refs/heads/${defaultBranch}`;
}

// Where RelayRunner's Modal launcher mounts the repo's cache Volume in volume mode.
const VOLUME_MOUNT = "/relayrunner-cache";

function writable(dir) {
  const probe = `${dir}/.rr-write-${process.pid}`;
  try {
    fs.writeFileSync(probe, "");
    fs.unlinkSync(probe);
    return true;
  } catch {
    return false;
  }
}

// How this RelayRunner Modal sandbox caches, or null off one. Volume mode: the launcher mounted the
// repo's Volume, writable only when this job may save the repo's cache (the default branch); nothing
// outside the sandbox takes part. A job on another branch of the repo may get the repo's branch
// caches Volume too, writable, and keeps its branch's own cache in a folder there.
//   dir      the repo's cache, which every job restores from
//   save     this job writes the repo's cache back
//   branch   this job's branch folder, which it restores from first and writes back; or null
//   own      where this job writes back (dir, branch or null), and `sweep`, what it tidies up
function modal(env = process.env) {
  const dir = env.RELAYRUNNER_CACHE_DIR || VOLUME_MOUNT;
  if (!(env.RELAYRUNNER_CACHE_MODE === "volume" || fs.existsSync(dir))) return null;
  if (!fs.existsSync(dir)) return null;
  const save = writable(dir);
  const branches = env.RELAYRUNNER_CACHE_BRANCHES_DIR;
  const branch =
    !save && branches && env.RELAYRUNNER_CACHE_BRANCH && fs.existsSync(branches) && writable(branches)
      ? `${branches}/${slug(env.RELAYRUNNER_CACHE_BRANCH)}`
      : null;
  return {
    mode: "volume",
    dir,
    save,
    branch,
    own: save ? dir : branch,
    sweep: save ? dir : branch ? branches : null,
  };
}

// tar for a cached directory. Docker's overlay2 data needs its whiteouts (device files), owners and
// xattrs kept exactly.
const TAR_KEEP = "--numeric-owner --xattrs --xattrs-include='*' --acls";

// Volume mode's archive for a path, and the fingerprint saved beside it.
const archiveOf = (dir, key, p) => `${dir}/${slug(key)}/${slug(p)}.tar.zst`;
const RESTORE_LIMIT_S = 90;
// Archives that no trusted job restored or saved for this long are deleted by the next trusted job.
const EXPIRE_DAYS = 7;
const SAVE_LIMIT_S = 120;

// Runs a shell command without blocking, so several can run at once. Rejects past limitSeconds.
function shAsync(command, limitSeconds) {
  return new Promise((resolve, reject) => {
    require("node:child_process").exec(
      command,
      { shell: "/bin/bash", timeout: limitSeconds * 1000, killSignal: "SIGKILL", maxBuffer: 1 << 24 },
      (error, stdout, stderr) => {
        if (!error) return resolve(stdout.trim());
        const why = error.killed ? `took over ${limitSeconds}s` : (stderr || error.message).trim().split("\n").pop();
        reject(new Error(why));
      },
    );
  });
}

// What a directory holds, by file names and sizes (not times: npm install rewrites node_modules'
// timestamps without changing anything). Equal fingerprints mean the save can be skipped. The list
// is kept in /tmp under `tag`, so a change can name what changed. npm's own log files don't count.
function fingerprint(p, tag) {
  const list = `/tmp/rr-fp-${slug(p)}-${tag}.txt`;
  trySh(`cd '${p}' 2>/dev/null && find . -xdev \\( -type f -o -type l \\) -not -path './_logs/*' -not -name '_update-notifier-last-checked' -printf '%P %s\\n' | LC_ALL=C sort > '${list}'`);
  return trySh(`sha256sum < '${list}' | cut -c1-32`);
}
// A few lines that differ between two fingerprint lists, for the log.
function fingerprintDiff(p, a, b) {
  return trySh(`diff /tmp/rr-fp-${slug(p)}-${a}.txt /tmp/rr-fp-${slug(p)}-${b}.txt | grep '^[<>]' | head -3`).split("\n").filter(Boolean);
}

// Ignores zombies: a killed dockerd whose parent never reaps it still shows up in pgrep.
function dockerRunning() {
  return trySh("ps -C dockerd -o stat= | grep -v '^Z'") !== "";
}
// Stops dockerd: "kill" is instant (and safe for its data dir); "term" lets it shut down cleanly,
// which can take 10s or more in a Modal VM. RELAYRUNNER_DOCKER_STOP picks.
function stopDocker() {
  if (!dockerRunning()) return false;
  const stopping = Date.now();
  trySh("ids=$(docker ps -q); [ -n \"$ids\" ] && docker kill $ids");
  if ((process.env.RELAYRUNNER_DOCKER_STOP || "kill") === "term") {
    const t = Date.now();
    trySh("pkill -x dockerd");
    for (let i = 0; i < 300 && dockerRunning(); i++) sh("sleep 0.1");
    log(`docker: SIGTERM stop took ${elapsed(t)}s${dockerRunning() ? ", still running, killing it" : ""}`);
  }
  trySh("pkill -9 -x dockerd; pkill -9 -x containerd; pkill -9 -f containerd-shim");
  for (let i = 0; i < 50 && dockerRunning(); i++) sh("sleep 0.1");
  trySh("sync");
  log(`docker: stopped in ${elapsed(stopping)}s`);
  return true;
}
function startDocker() {
  // A killed dockerd leaves its pid files behind, and a new one refuses to start over them.
  trySh("rm -f /var/run/docker.pid /var/run/docker/containerd/containerd.pid /run/containerd/containerd.pid");
  try {
    startDockerd();
  } catch (error) {
    log(`docker didn't start: ${trySh("grep -iE 'level=(error|fatal)' /tmp/dockerd.log | tail -5")}`);
    throw error;
  }
}
function startDockerd() {
  if (fs.existsSync("/opt/relayrunner/dockerd.sh")) sh("/opt/relayrunner/dockerd.sh start");
  else {
    execSync("nohup dockerd >/tmp/dockerd.log 2>&1 &", { stdio: "ignore", shell: "/bin/bash" });
    sh("for i in $(seq 1 200); do docker info >/dev/null 2>&1 && exit 0; sleep 0.1; done; exit 1");
  }
}

// Processes with a working directory or an open file under dir (not this one).
function holders(dir) {
  const found = [];
  for (const pid of fs.readdirSync("/proc").filter((name) => /^\d+$/.test(name))) {
    if (Number(pid) === process.pid) continue;
    const links = [];
    try {
      links.push(fs.readlinkSync(`/proc/${pid}/cwd`));
      for (const fd of fs.readdirSync(`/proc/${pid}/fd`)) links.push(fs.readlinkSync(`/proc/${pid}/fd/${fd}`));
    } catch {
      continue;
    }
    if (links.some((link) => link === dir || link.startsWith(`${dir}/`))) {
      let name = "";
      try {
        name = fs.readFileSync(`/proc/${pid}/comm`, "utf8").trim();
      } catch {}
      found.push({ pid: Number(pid), name });
    }
  }
  return found;
}

module.exports = {
  holders, DOCKER, input, log, sh, trySh, elapsed, setOutput, saveState, getState, resolvePaths, slug,
  modal, TAR_KEEP, archiveOf, shAsync, fingerprint, fingerprintDiff, RESTORE_LIMIT_S, SAVE_LIMIT_S,
  EXPIRE_DAYS, onBlacksmith, trusted, stopDocker, startDocker, dockerRunning,
};
