# @relayrunner/actions

## 1.13.1

### Patch Changes

- 8a65a7c: The `heaven` input's docs name Heaven's current labels: `heaven-small`, `heaven-medium` and `heaven-large`.

## 1.13.0

### Minor Changes

- 733ad46: Add a House runner input, `house`.

## 1.12.0

### Minor Changes

- c259f2c: Add a zipline runner input.

## 1.11.0

### Minor Changes

- ba62fbb: Add a Quiet Robot runner input, `quietrobot`.

## 1.10.0

### Minor Changes

- 3c3fd64: Add a bead runner input.

## 1.9.0

### Minor Changes

- 398db26: `relay.yml` takes a `beam` input, so RelayRunner can route a job to Beam runners.

## 1.8.0

### Minor Changes

- a6e136b: The relay takes a `continue-on-error` input. Set it to `true` and a failed relay job no longer fails the run. It's off by default.

## 1.7.0

### Minor Changes

- a594c14: The relay takes a `router` input that names one of the workspace's router configs, such as `router: lite`, so the job walks that config's runner order instead of its repository's or the workspace's.

## 1.6.0

### Minor Changes

- 2939c35: `relay.yml` takes a `tuist` input, so RelayRunner can route a job to Tuist runners.

## 1.5.0

### Minor Changes

- 8cfe666: `relay.yml` takes a `heaven` input, so RelayRunner can route a job to Heaven runners.

## 1.4.0

### Minor Changes

- 62c8327: `relay.yml` takes a `jog` input, so RelayRunner can route a job to Jog runners.

## 1.3.0

### Minor Changes

- 59ce46a: `relay.yml` takes a `jobs` input that routes several jobs from one relay, and a `runners` output with each job's label. List each job with `auto` or the inputs its own relay would take, add `count` for a matrix job's legs, and read a job's label with `fromJSON(needs.relay.outputs.runners).<job>`. Machines don't take jobs routed this way.

## 1.2.1

### Patch Changes

- aadb3a3: The `relay` job in `relay.yml` sets `permissions: {}` and `cache-mode: none`, so its GITHUB_TOKEN has no scopes and the job has no cache access. RelayRunner's gateway answers the relay job and never needed either.

## 1.2.0

### Minor Changes

- b8d102a: `relay.yml` takes `avrea`, `luxor`, `flamewill` and `homemade` inputs, so RelayRunner can route a job to Avrea, Luxor, FlameWill and Homemade runners.

## 1.1.0

### Minor Changes

- 7c2eed9: `relay.yml` takes a `checklane` input, so RelayRunner can route a job to Checklane runners.

## 1.0.0

### Major Changes

- e3bf509: First stable release. Use `relay.yml@v1` to get fixes and new features without breaking changes; the `v1` tag now moves with each 1.x release.

### Minor Changes

- 2b4f4ed: `relay.yml` takes a `boat` input, so RelayRunner can route a job to Boat.
- 2865dd4: `relay.yml` takes a `groundbox` input, so RelayRunner can route a job to Groundbox runners.
- e080181: `relay.yml` takes `depot`, `namespace`, `warpbuild`, `ubicloud` and `runs-on` inputs, so RelayRunner can route a job to those providers. Adds the `checks/lint` action.
- 0756b37: `relay.yml` takes a `lizard` input, so RelayRunner can route a job to Lizard runners.
- 9a6cf39: `relay.yml` takes `starsling`, `monkci`, `runloft`, `latchkey`, `berrybox`, `celesto` and `instabox` inputs, so RelayRunner can route a job to those runner clouds.
- e9e8c4e: `relay.yml` takes `os`, `arch` and `cpus` inputs, so a job can say what it needs and RelayRunner sizes a runner from every provider in the workspace's runner order.

## 1.0.0-beta.10

### Minor Changes

- e9e8c4e: `relay.yml` takes `os`, `arch` and `cpus` inputs, so a job can say what it needs and RelayRunner sizes a runner from every provider in the workspace's runner order.

## 1.0.0-beta.9

### Minor Changes

- 2865dd4: `relay.yml` takes a `groundbox` input, so RelayRunner can route a job to Groundbox runners.

## 1.0.0-beta.8

### Minor Changes

- 0756b37: `relay.yml` takes a `lizard` input, so RelayRunner can route a job to Lizard runners.

## 1.0.0-beta.7

### Minor Changes

- 9a6cf39: `relay.yml` takes `starsling`, `monkci`, `runloft`, `latchkey`, `berrybox`, `celesto` and `instabox` inputs, so RelayRunner can route a job to those runner clouds.

## 1.0.0-beta.6

### Minor Changes

- 2b4f4ed: `relay.yml` takes a `boat` input, so RelayRunner can route a job to Boat.

## 1.0.0-beta.5

### Minor Changes

- e080181: `relay.yml` takes `depot`, `namespace`, `warpbuild`, `ubicloud` and `runs-on` inputs, so RelayRunner can route a job to those providers. Adds the `checks/lint` action.
