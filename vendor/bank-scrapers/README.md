# Vendored: @sergienko4/israeli-bank-scrapers 10.1.1

A copy of the library's published bundle (`lib/index.mjs`), taken once and **never updated
automatically**. Used by `src/engine/` for the banks it supports; it always runs inside an
isolated worker that may only connect to that bank's own servers (see `src/engine/worker.js`).

- Source: https://www.npmjs.com/package/@sergienko4/israeli-bank-scrapers (v10.1.1)
- Package integrity (npm): sha512-8VUQtEafC+rV8AMcRm1A8Gf5rLttqg7VMsEZk7kMhnGnTAduwHat4k+W1j4VMMu+K9MbnLDgVOV3ZnwHX+7BWQ==
- `index.mjs` sha256: c50c008956cab2e03a3be1c751731def41d47697187ca79bb25d61ca9f1aa361
- Its dependencies are pinned to exact versions in the project's package.json.
- License: PolyForm Noncommercial 1.0.0 (LICENSE) – free for non-commercial use only.

Required Notice: Copyright (c) 2026 Sergienko (https://github.com/sergienko4).

## Review (2026-12-07)
Two passes: mine, then an independent reviewer who tried to break out of the worker.

The library itself:
- Every URL in the code is a bank's own domain; no telemetry, no update checks.
- TLS certificate checks stay on. No `eval`, `new Function`, `vm`, `child_process`, dynamic
  imports; `@babel/parser` only parses a bank page's script text (it is never run).
- Disk: writes only with `FORENSIC_TRACE=true`. Logs: silent unless `LOG_LEVEL`/`PRETTY_LOGS`.
- Dependencies: pino, moment, moment-timezone, parse5, @babel/parser – no install scripts,
  no advisories.

The worker it runs in (src/engine/worker.js + run.js), assuming the library were hostile:
- Node's permission model: it may only READ its own code and libraries – not the app's data,
  keys, browser profiles or /proc; no writing, child processes, threads or native add-ons.
- No secrets in its environment; the login arrives over IPC; killed right after one reply.
- Network: connections and DNS only to that bank's domains; no custom `lookup`, no choosing
  DNS servers, no UDP, http2 or raw bindings; the library can't forge the worker's reply.
- test/sync.test.js ("engine worker") runs a library that tries all of these (and more) and
  checks that nothing reaches local TCP/UDP listeners.

To update: download the new version, diff `lib/index.mjs` against this copy, review the diff,
then replace the file and the hashes above.
