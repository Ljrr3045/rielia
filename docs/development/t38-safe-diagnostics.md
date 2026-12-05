# T38.5 safe diagnostics: evaluated and deferred

The coordinator accepted the bounded evaluation and released **maintained deferral**
after preserving the sealed packet. Pino10.4.0 is compatible with pinned
Node24.22.1, pnpm12.15.0, TypeScript6.0.3 and the supported Nest12.3.2 NodeAdapter
fixture. The useful gap remains named: request completion category, status and
bounded duration correlated with the existing server-owned response request ID.
A deployable bounded local destination, access, retention and lifecycle policy
was not selected or proven in this scope. The additional runtime ownership/cost
is not justified now. No Pino dependency, logging feature or configuration flag
is adopted; fixed startup/queue/CLI diagnostics and the existing request-ID owner
remain unchanged. See the [current T38 inventory](t38-acceptance.md).

## Evidence and its limits

The isolated proof reuses byte-identical `application.ts` and identity configuration
inputs, transpiled with TS6, at the real `configureApplication/createHttpAdapter`
seam. A labeled non-product controller and synthetic identity DI token/handler
exercise the real Better Auth Node bridge without a database. The reused frozen
framework graph is historical and source-qualified; it does not establish current
full/deployed API, worker or migration closure, authorization or persistence.

A finite54-request serial run covers200/403/404/400/500, parser rejection, raw auth
before parsers, origin/no-store behavior, forwarding-header spoof rejection,
response-ID reuse, unmatched/encoded paths and client abort. Forced finish/close
races emit at most once and remove their listeners. Default-disabled diagnostics
produce zero records. Primitive allowlist projection precedes redaction; cyclic,
raw-error, accessor, custom-serialization, extra-field and correlation/route-spoof
fixtures cannot disclose their synthetic inputs through safe output. The denylist-only
negative witness redacts a header but leaks an alternate body key/default error
serialization. No raw fixture payload or request/context object belongs in logs.

Safe output has only request ID, fixed operation/category, status, monotonic
bounded duration, finite outcome and fixed numeric severity metadata. No principal,
user/email/entity/workspace/project/member IDs, headers, raw URL/query/parameters,
credentials, content, idempotency keys, error messages/stacks/causes or SQL.
No separate operation ID or domain integration is invented. Principal correlation
still needs an explicit access/retention decision; technical logs are separate
from permissioned product audit history.

The custom in-memory sink demonstrates512-byte line/8192-byte total bounds,
finite drop/throw behavior and a pilot-owned25ms flush deadline. Its false-return
backpressure and arbitrary EventEmitter-without-error-listener probes expose
limitations of that **minimal facade**. They are not universal Pino defects and
do not prove supported Pino/SonicBoom destinations cannot handle errors or
backpressure. A production destination and operational policy need their own
selection and evidence. All owned servers, listeners, sockets and timers were
closed; the post-cleanup resource witness contains only process pipes.

Observed warm/local cost:13 packages,410 files,1,201,624 logical installed bytes,
3.487s install,0.082s frozen verification. Seven records total932 bytes, maximum136
bytes/line. The54-request fixture took101.52ms internally/0.417s wrapper time,
RSS delta16,351,232 bytes and heap delta−1,915,800 bytes (GC affected), with
127,936KiB process maximum RSS. These include fixture lifecycle/fault modes;
there is no incremental-overhead, general benchmark or scalability claim.

Exact lock/registry SHA512, installed file SHA256,12 MIT and one ISC notices are
preserved; full13-version npm advisory snapshot at2026-12-05T18:47:02.736Z is empty,
not a security guarantee or full-app audit. ESM import, CJS require and strict
TS6 NodeNext/no-skipLibCheck probes pass. Pino declares no engine/peer requirement;
that absence itself is not support evidence. Primary
[versioned API](https://github.com/pinojs/pino/blob/v10.4.0/docs/api.md) and
[redaction/source](https://github.com/pinojs/pino/blob/v10.4.0/docs/redaction.md)
were inspected with the installed release.

Earlier failures remain preserved: sandbox DNS/install deadline, a dangling
reused Zod link, loopback EPERM, invalid JSON from an empty level formatter,
a client/server abort-event synchronization mistake, and an insufficient first
relative-path source inventory. Corrections do not erase those attempts.
No PG/Docker, additional browser run, production install, coverage/baseline change,
telemetry SDK/exporter/collector/SaaS, credentials or deployment was included.
Existing OTel API1.10.0 does not imply active traces.

## Preserved packet and future ownership

Root independently verified and externally archived99 evidence files/484,897 bytes,
101 regular archive entries and the131,133-byte packet. Archive SHA256:
`68a95b5e80f6a6b8ce3c967d87085e70c2c8dbd25dbe082b30eb15e90eb0aca6`;
manifest SHA256:
`ce22b4bd309c684c27ffee3dcb56fb969906997a3ec7897e8fbe37cbd11e0c2a`.
The original packet records branch `feat/t38-safe-diagnostics` at base
`8a2339df72df9afa8f1e3e021f5d1e1112998f14`; the later tooling batch's branch
rename does not rewrite those identities. Dependencies/caches are not archived.

T15/T24 retain future operational destination/access/retention/lifecycle work.
T04 readiness and diagnostic worker, T06/T11 command correlation and atomic
activity/outbox, T17 isolation/quota signals, T19 durable worker and T20 remote
MCP/OAuth keep their owners; this evaluation completes none of those tickets.
Revisit only when an actual investigation need justifies the destination and
maintenance cost. A later release must keep one cohesive API logger owner,
explicit field/route allowlists, existing request-ID ownership, default-disabled
local behavior and no nonlocal sink. It must prove supported destination errors,
buffering, drop/flush/shutdown and affected HTTP/security/deployed-closure gates.
[PR84's testing acceptance](https://github.com/Ljrr3045/rielia/pull/84#issuecomment-7443252325)
is separate; full T38 acceptance remains the coordinator's final decision.
