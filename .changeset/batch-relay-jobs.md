---
"@relayrunner/actions": minor
---

`relay.yml` takes a `jobs` input that routes several jobs from one relay, and a `runners` output with each job's label. List each job with `auto` or the inputs its own relay would take, add `count` for a matrix job's legs, and read a job's label with `fromJSON(needs.relay.outputs.runners).<job>`. Machines don't take jobs routed this way.
