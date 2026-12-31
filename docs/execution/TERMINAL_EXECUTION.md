# Terminal Execution

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

- Run an executable with an argument array, not a shell string.
- Match the allowlist on executable **and** arguments.
- Fixed working directory, minimal environment (no inherited secrets), timeout, process-tree kill, output cap.
- No elevation, no interactive prompts, no background daemons.

**Implemented** in `backend/src/tools/gateway.ts` and `policy.ts`. On Windows, `npm`/`npx` cannot be started without a shell and are unsupported for now; use `node`-based test commands.

**Important:** these controls do not sandbox the process. A test script or package install hook can read or write anywhere your user can. Approving "run tests" means running model-written code. A container or OS-level sandbox is an open decision (D-P05) and should be settled before M5.
