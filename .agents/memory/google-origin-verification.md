---
name: Google origin verification
description: Avoid misdiagnosing Google OAuth origin errors from internal preview screenshots.
---

Verify direct Google sign-in at the actual HTTPS preview origin before concluding that its authorized origins are wrong.

**Why:** The application screenshot tool loads the internal localhost proxy. Google Identity Services checks the browser's origin, so this can generate an origin-not-allowed error unrelated to the public preview configuration.

**How to apply:** A screenshot can confirm that the sign-in screen renders, but use a browser on the actual preview origin to diagnose Google client/origin failures. Do not advise authorizing internal screenshot addresses merely to make automated screenshots pass.
