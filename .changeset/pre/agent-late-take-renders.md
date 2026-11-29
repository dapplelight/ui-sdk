---
"@ui-sdk/core": patch
---

An agent step after a change its parent takes late, like a controlled dialog that opens after a request, waits for the page to render that change. A step on the page behind the modal it opened now fails as it should.
