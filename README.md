# RelayRunner GitHub Actions

Reusable workflows for [RelayRunner](https://github.com/relayrunner/relayrunner). RelayRunner sends each GitHub Actions job to the first runner in your workspace's runner order that can take it, such as one of your own machines when one is online and free, a hosted provider like Blacksmith or Depot, or GitHub's hosted runners.

## Relay a job to a runner

Add a `relay` job that says what your job needs, then point the job at its output:

```yaml
jobs:
  relay:
    uses: relayrunner/actions/.github/workflows/relay.yml@v1
    with:
      os: linux   # linux, macos or windows
      cpus: 4     # at least 4 CPUs

  test:
    needs: relay
    runs-on: ${{ needs.relay.outputs.runner }}
    steps:
      - uses: actions/checkout@v4
      - run: npm test
```

The relay job doesn't use a runner or bill any minutes. RelayRunner answers it directly with a runner label, trying the runners in your workspace's runner order. Each hosted provider gets its smallest runner that fits the job, and a machine fits when it has the OS and enough cores. If none of them fits, the relay job fails with the reason and `test` doesn't start.

### What the job needs

| Input | Description |
| --- | --- |
| `os` | `linux`, `macos` or `windows`. Defaults to `linux`. |
| `arch` | `x64` or `arm64`. Leave it out for the OS's usual one on hosted runners (x64 for Linux and Windows, Apple silicon for macOS). Your machines then fit whatever their arch. |
| `cpus` | The fewest CPUs the job needs. Leave it out to use the size you pick for the job on the dashboard's Router page. |

Every provider in your runner order can take a job that sets any of these. A provider with no runner that fits, such as one with no macOS runners, is skipped, and the Activity page says why.

### Which router config

| Input | Description |
| --- | --- |
| `router` | The name of a router config your workspace keeps, such as `lite`. The job walks that config's runner order instead of its repository's or the workspace's. Leave it out for the usual order. |

Router configs let some jobs follow different rules without listing labels by hand, such as keeping low-value checks on free steps only:

```yaml
jobs:
  relay-lint:
    uses: relayrunner/actions/.github/workflows/relay.yml@v1
    with:
      router: lite
```

If the workspace has no config by that name, the relay fails with the reason rather than walk another order. Create router configs on the dashboard's Router page. An entry of `jobs` can set its own `router`; otherwise it uses the relay's.

### Exact labels

To use a specific label, give the provider's input below. With `os`, `arch` or `cpus` set, that provider uses your label as written and the others are still sized for the job. Without them, only the providers you name can take the job, and a provider you leave out is never used, even if it's in your runner order.

| Input | Description |
| --- | --- |
| `machine` | Comma-separated labels a machine in your workspace must have, all of them. Every machine has `self-hosted`, so `machine: self-hosted` accepts any machine; narrow it with labels such as `macOS, ARM64`. Leave it out (or empty) if the job shouldn't run on your machines. |
| `github` | The GitHub-hosted runner label to use, such as `ubuntu-latest` or `macos-latest`. Leave it out if the job shouldn't run on GitHub-hosted runners. |
| `blacksmith` | The [Blacksmith](https://www.blacksmith.sh) runner label to use, such as `blacksmith-2vcpu-ubuntu-2404`. It must start with `blacksmith-`. Leave it out if the job shouldn't run on Blacksmith. |
| `depot` | The [Depot](https://depot.dev) runner label to use, such as `depot-ubuntu-24.04`. It must start with `depot-`. |
| `namespace` | The [Namespace](https://namespace.so) runner label to use, such as `namespace-profile-default`. It must start with `namespace-profile-` or `nscloud-`. |
| `warpbuild` | The [WarpBuild](https://www.warpbuild.com) runner label to use, such as `warp-ubuntu-latest-x64-2x`. It must start with `warp-`. |
| `ubicloud` | The [Ubicloud](https://www.ubicloud.com) runner label to use, such as `ubicloud-standard-2`. It must be `ubicloud` or start with `ubicloud-`. |
| `boat` | The [Boat](https://docs.boat.dev/ci) runner label to use, such as `boat` or `boat-large`. It must be `boat` or start with `boat-`. Boat runs Linux x64 only and skips public repositories. |
| `starsling` | The [StarSling](https://docs.starsling.dev) runner label to use, such as `starsling-ubuntu-24.04-2`. It must start with `starsling-`. StarSling runs organizations' repositories only. |
| `monkci` | The [Monk CI](https://monkci.com/docs) runner label to use, such as `monkci-ubuntu-24.04-2`. It must start with `monkci-`. Monk CI runs organizations' repositories only. |
| `runloft` | The [Runloft](https://runloft.dev/docs/) runner label to use, such as `runloft-ubuntu-24.04`. It must start with `runloft-`. |
| `latchkey` | The [Latchkey](https://latchkey.dev/documentation) runner label to use, such as `latchkey-small`. It must start with `latchkey-`. Latchkey runs organizations' repositories only. |
| `berrybox` | The [BerryBox](https://docs.berrybox.io) runner label to use, such as `berrybox-2vcpu-ubuntu-2404`. It must start with `berrybox-`. BerryBox runs organizations' private repositories only. |
| `celesto` | The [Celesto](https://celesto.ai/docs/ci) runner label to use, such as `celesto-standard`. It must be `celesto` or start with `celesto-`. |
| `instabox` | The [InstaBox](https://instabox.sh/docs/use-cases/ci) runner label to use, such as `instabox-medium`. It must start with `instabox-`. |
| `lizard` | The [Lizard](https://lizard.build/ci) runner label to use, such as `lizard-medium-ubuntu-2404`. It must start with `lizard-`. Lizard runs organizations' repositories only. |
| `groundbox` | The [Groundbox](https://groundbox.dev/docs/ci) runner label to use, such as `groundbox-4vcpu`. It must be `groundbox` or start with `groundbox-`. |
| `checklane` | The [Checklane](https://checklane.sh/docs) runner label to use, such as `checklane-4vcpu`. It must be `checklane` or start with `checklane-`. |
| `avrea` | The [Avrea](https://docs.avrea.com/runners/) runner label to use, such as `avrea-ubuntu-24.04-4-vcpu`. It must start with `avrea-`. |
| `luxor` | The [Luxor](https://luxor.ai/docs/runners/sizes) runner label to use, such as `luxor-ubuntu-medium-4c-8g`. It must start with `luxor-` (or the older `tenki-`). |
| `flamewill` | The [FlameWill](https://flamewill.com/docs/) runner label to use, such as `flamewill-4vcpu-16gb-ubuntu-2404`. It must start with `flamewill-`. FlameWill runs Linux Arm only, for organizations' repositories. |
| `homemade` | The [Homemade](https://docs.homemade.dev/ci-runners) runner label to use, such as `homemade-small`. It must start with `homemade-`. Homemade runs organizations' repositories only. |
| `jog` | The [Jog](https://usejog.com/docs/runners/) runner label to use, such as `jog-4vcpu` or `jog-max`. It must be `jog` or start with `jog-`. RelayRunner skips Jog for public repositories. |
| `heaven` | The [Heaven](https://heaven.dev/docs/github-actions-runners) runner label to use, such as `heaven-medium`: `heaven-small` is 2 vCPU, `heaven-medium` 4 and `heaven-large` 8. It must start with `heaven-`. |
| `tuist` | The [Tuist](https://tuist.dev/en/docs/guides/features/runners/ci-providers/github-actions) runner label to use: a profile's name with the `tuist-` prefix, such as `tuist-macos` or `tuist-linux`. It must start with `tuist-`. Tuist runs organizations' repositories only. |
| `beam` | The [Beam](https://docs.beam.cloud/v2/vm/github-runners) runner label to use, such as `beam-4vcpu-ubuntu-2404` (2, 4, 8, 16 or 32 vCPU). It must start with `beam-`. |
| `bead` | The [bead](https://docs.bead.run/use-cases/ci-cd) runner label to use, such as `bead` or `bead-large`. It must be `bead` or start with `bead-`. RelayRunner skips bead for public repositories. |
| `quietrobot` | The [Quiet Robot](https://www.quietrobot.ai/docs/sandboxes/github-runners) runner label to use, such as `quietrobot-4cpu`, `quietrobot-performance-4cpu` or `quietrobot-ultra`. It must be `quietrobot` or start with `quietrobot-`. |
| `zipline` | The [Zipline](https://zipline.fast/docs/sizes) runner label to use, such as `zipline-4vcpu` (2, 4, 8, 16, 24, 28, 32, 48 or 64 vCPU). It must be `zipline` or start with `zipline-`. Zipline runs organizations' repositories only. |
| `house` | The [House](https://docs.house.dev/ci) runner label to use: `house-small`, `house`, `house-large` or `house-xlarge` (2, 4, 8 or 16 vCPU). It must be `house`, or start with `house-` or `house/`. RelayRunner skips House for public repositories. |
| `runs-on` | The [RunsOn](https://runs-on.com) runner label to use, as one label, such as `runs-on=${{ github.run_id }}/runner=2cpu-linux-x64`. |

```yaml
  relay:
    uses: relayrunner/actions/.github/workflows/relay.yml@v1
    with:
      machine: macOS, ARM64
      github: macos-latest
```

```yaml
  relay:
    uses: relayrunner/actions/.github/workflows/relay.yml@v1
    with:
      machine: self-hosted
      blacksmith: blacksmith-4vcpu-ubuntu-2404
      github: ubuntu-latest
```

### When the relay fails

By default a failed relay job fails the run. Set `continue-on-error: true` to keep the run green when the relay fails but the job after it can still run elsewhere:

```yaml
  relay:
    uses: relayrunner/actions/.github/workflows/relay.yml@v1
    with:
      machine: self-hosted
      continue-on-error: true

  test:
    needs: relay
    if: ${{ !cancelled() }}
    runs-on: ${{ needs.relay.outputs.runner || 'ubuntu-latest' }}
```

### Outputs

| Output | Description |
| --- | --- |
| `runner` | The label to put in the next job's `runs-on`. |

### Requirements

- The [RelayRunner GitHub App](https://github.com/apps/relayrunner) is installed on the repository's owner and connected to a RelayRunner workspace.
- The repository's owner is an organization or a personal account. For an organization, RelayRunner registers the runner that answers the relay job in the organization's Default runner group, so that group must allow the repository. A personal account has no runner groups, so its runner registers on the repository itself.
- If your organization limits which actions and reusable workflows can run, allow `relayrunner/actions/*`.

### Good to know

- **One relay routes one job.** A machine's label can only be claimed by one job. If two jobs, or the legs of a matrix, share one relay's output, only the first runs and the rest stay queued. Give each job its own relay:

  ```yaml
  jobs:
    relay-build:
      uses: relayrunner/actions/.github/workflows/relay.yml@v1
      with:
        machine: self-hosted
        github: ubuntu-latest
    relay-test:
      uses: relayrunner/actions/.github/workflows/relay.yml@v1
      with:
        machine: self-hosted
        github: ubuntu-latest
    build:
      needs: relay-build
      runs-on: ${{ needs.relay-build.outputs.runner }}
      # ...
    test:
      needs: relay-test
      runs-on: ${{ needs.relay-test.outputs.runner }}
      # ...
  ```

- **Public repositories never run on your machines.** RelayRunner skips machines for a public repository's jobs, so give them a `github` label. In an organization, their relay job only runs if the Default runner group allows public repositories. Public repositories on a personal account need no setting.
- **Hosted providers need their own GitHub App.** RelayRunner only hands the job a label, so the provider's GitHub App (Blacksmith, Depot, Namespace, WarpBuild, Ubicloud, Boat, RunsOn, StarSling, Monk CI, Runloft, Latchkey, BerryBox, Celesto, InstaBox, Lizard, Groundbox, Checklane, Avrea, Luxor, FlameWill, Homemade, Jog, Heaven, Tuist, Beam, bead, Quiet Robot, Zipline or House) must be installed on the repository's owner. RelayRunner can't see a provider's capacity, so its step always takes a job with one of its labels, public repositories included. The exceptions: Boat, BerryBox, Jog, bead and House refuse public repositories (Jog refuses outsiders' runs and doesn't hand them back), so RelayRunner skips them for those, and StarSling, Monk CI, Latchkey, BerryBox, Lizard, FlameWill, Homemade, Tuist and Zipline only run organizations' repositories, so RelayRunner skips them for personal accounts.
- **The relay waits for RelayRunner.** If the App isn't installed, or RelayRunner can't be reached, the relay job stays queued until GitHub gives up on it, after 24 hours.
- **The relay appears as `relay / RelayRunner`** in your workflow run.

## Run a check without a runner

Some checks don't need a machine of yours at all. Put the check in its own job on `runs-on: relayrunner`, and RelayRunner answers it directly: the job passes or fails in seconds, with no runner and no billed minutes.

```yaml
on:
  pull_request:
    types: [opened, edited, synchronize, reopened]

jobs:
  pr-title:
    runs-on: relayrunner
    steps:
      - uses: relayrunner/actions/checks/pr-title@v1
```

| Check | What it does | Inputs |
| --- | --- | --- |
| `checks/pr-title` | Fails unless the pull request title is a [Conventional Commit](https://www.conventionalcommits.org/), such as `feat(api): add a check`. | `types`: comma-separated types the title may use. Defaults to `feat, fix, docs, style, refactor, perf, test, build, ci, chore, revert`. |
| `checks/lint` | Runs linters on the commit (the pull request's head on `pull_request` events) and fails if any reports an error. Each tool also gets a `Lint / <tool>` check run with its problems as annotations. | `tools` (required): comma-separated linters, any of `oxlint`, `oxfmt`, `ruff`, `actionlint`, `zizmor`, `shellcheck` and `typos`. `paths`: comma-separated globs, such as `apps/**`; only problems in matching files count. |

### Lint on demand

`checks/lint` doesn't read the pull request, so it runs on any event. A `workflow_dispatch` workflow gives you a **Run workflow** button in the Actions tab that lints the branch you pick:

```yaml
on: workflow_dispatch

jobs:
  lint:
    runs-on: relayrunner
    steps:
      - uses: relayrunner/actions/checks/lint@v1
        with:
          tools: oxlint, oxfmt, actionlint
```

RelayRunner lints the commit in its own sandbox, with no internet access, and posts the check runs through the RelayRunner Checks GitHub App, so install that App on the repository as well. The job uses only its own inputs and ignores any lint list in `relayrunner.yml`. Lint is in preview: RelayRunner runs it only for organizations it has enabled, and fails the job with the reason otherwise.

- **Every step must be a check.** RelayRunner runs the job itself only when all of its steps are RelayRunner checks with plain (not `${{ }}`) inputs. Otherwise the job fails and says why, so move other steps to their own job.
- **It works on any runner.** Each check is also an ordinary action, so the same job runs on `ubuntu-latest` or your own runner if you point it there. There, `checks/lint` checks out the commit, installs the tools with `npx` and `pipx`, and reports problems as annotations on the job instead of check runs.
- **Keep the job name stable** if you make it a required check. The check appears under the job's name, as any job does.

## Versions

Use `@v1` to get fixes and new features without breaking changes, or pin a release tag or commit SHA. See [releases](https://github.com/relayrunner/actions/releases).

## Keep caches between jobs

[`relayrunner/actions/cache`](cache/README.md) keeps your tools' caches and any directories you name between jobs, on whichever runner the job lands on:

```yaml
      - uses: relayrunner/actions/cache@cache-v0.1
        with:
          cache: npm, docker
```
