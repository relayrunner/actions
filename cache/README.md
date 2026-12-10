# RelayRunner cache

Keeps directories between jobs. It knows where the common tools keep their caches, so most workflows only name the tools:

```yaml
jobs:
  relay:
    uses: relayrunner/actions/.github/workflows/relay.yml@v1

  test:
    needs: relay
    runs-on: ${{ needs.relay.outputs.runner }}
    steps:
      - uses: actions/checkout@v4
      - uses: relayrunner/actions/cache@cache-v0.1
        with:
          cache: npm, docker
      - run: npm ci && npm test
```

Put it before the steps that fill the cache. It restores now and saves in its post step, after the job's other steps.

## Inputs

| Input | Description |
| --- | --- |
| `cache` | Tools whose caches to keep, comma- or line-separated: `npm`, `pnpm`, `yarn`, `go`, `cargo`, `pip`, `uv`, `docker`. `docker` keeps Docker's whole data dir (images, layers and the BuildKit cache), so `docker build` and `docker buildx build` both start warm. |
| `path` | More directories to keep, one per line. `~` is your home directory. |
| `key` | Names the cache. Jobs that use the same key share it. Most workflows leave the default; give jobs that cache different things different keys. |

Output `backend` says where the cache came from: `modal-volume`, `blacksmith` or `actions-cache`.

## Where it keeps the cache

- **Modal (RelayRunner sandboxes in your own Modal account).** One archive per path, unpacked in parallel before the job and packed again after it, only when it changed. RelayRunner decides who may write, outside the sandbox, and mounts everything else read-only:
  - Push, schedule and manual runs on the **default branch** save the repo's cache, which every job starts from.
  - The same kinds of run on **another branch** save that branch's own cache, on a separate Volume. The branch restores from its own cache first and from the repo's when it has none, so it stays warm without ever changing what the default branch restores.
  - **Pull requests and forks** read the caches but never save.

  A saving job deletes archives that no saving job has used for 7 days, including deleted branches' caches. A broken or slow archive (90 s to restore, 120 s to save) only costs that job its cache.
- **Blacksmith.** Jobs that may save get one sticky disk per key, with each path bound into it, and `docker` uses Blacksmith's own Docker builder (so only `docker buildx build` and `docker/build-push-action` are cached there). Other jobs use actions/cache.
- **Anywhere else** (GitHub-hosted, other runner clouds, your machines): actions/cache with the same paths. `docker` isn't cached there; use a BuildKit cache backend.

To cache Docker builds there too, turn on BuildKit's GitHub Actions cache only when this action falls back to actions/cache. Its `backend` output says which cache it used:

```yaml
- id: cache
  uses: relayrunner/actions/cache@cache-v0.1
  with:
    cache: npm, docker
- uses: docker/build-push-action@v6
  with:
    cache-from: ${{ steps.cache.outputs.backend == 'actions-cache' && 'type=gha' || '' }}
    cache-to: ${{ steps.cache.outputs.backend == 'actions-cache' && 'type=gha,mode=max' || '' }}
```

## Versions

Follow `cache-v0.1`, which moves to each 0.1.x release. While the version starts with 0, a new minor (`cache-v0.2`) may change inputs. The version lives in `VERSION`; the Release workflow tags it.
