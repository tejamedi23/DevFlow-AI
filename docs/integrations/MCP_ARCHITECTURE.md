# MCP Architecture

> **Status:** Planned design. Nothing here is implemented.
> **Last reviewed:** 2026-12-10

The current specification revision is reported as **2026-07-28**, which made the protocol stateless and removed the `initialize` handshake. Older tutorials describe the previous behaviour. Confirm that the chosen SDK supports it.

- **Server management:** user-configured allowlist; no auto-install; pin versions; per-server enable switch.
- **Transport:** stdio for local servers; Streamable HTTP for remote ones. HTTP+SSE is deprecated. Remote servers need explicit approval because data leaves the machine.
- **Discovery:** `server/discover` and `tools/list`; negotiate version with older servers.
- **Input validation:** validate arguments against the tool's schema before sending.
- **Execution:** only through the [tool gateway](TOOL_EXECUTION.md), with timeout and output size limit.
- **Permissions:** per tool; default is ask. A server's own claim that a tool is read-only is not trusted.
- **Errors:** separate transport, protocol and tool errors; record all.

Tool descriptions and results may contain prompt injection. Treat them as data. A stdio server is a local process with your user's rights, so enabling one is equivalent to running software.

Reference: [specification](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http).
