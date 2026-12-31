# Filesystem Execution

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

- Each project has one workspace root.
- Resolve every path to its real location (following symlinks and junctions) and confirm it is inside the root.
- Reject absolute paths from models, `..` escapes, and writes to `.git/`, DevFlowAI data and secret files.
- Read before write; compare content hash; write atomically.
- Require a Git repository or snapshot before a run so changes can be reverted. Never discard the user's uncommitted work.
- Limit file size; do not send binaries to models.
