---
"@ui-sdk/core": patch
---

A field's `errors` in `agent.snapshot()` hold the error messages, not the ids of its error parts. A secret field's errors still read `"[redacted]"`.
