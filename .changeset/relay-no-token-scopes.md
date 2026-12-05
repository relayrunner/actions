---
"@relayrunner/actions": patch
---

The `relay` job in `relay.yml` sets `permissions: {}` and `cache-mode: none`, so its GITHUB_TOKEN has no scopes and the job has no cache access. RelayRunner's gateway answers the relay job and never needed either.
