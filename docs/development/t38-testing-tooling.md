# T38.5 testing-tooling evaluation and bounded adoption

Current status and later maintenance are in the [T38 acceptance guide](t38-acceptance.md).
[PR84 final acceptance](https://github.com/Ljrr3045/rielia/pull/84#issuecomment-7443252325)
governs its bounded testing scope; dated local/pending snapshots below are preserved.

The coordinator released this test-only batch after the isolated pilot. It adds
exact fast-check **4.11.0** and pure-rand **8.4.2** only to the existing isolated
unit-tool graph, four contract properties, and three previously deferred assertion
repairs. Production schemas, application behavior, CI, providers, source selection,
floors and historical pre-unit baselines remain unchanged. The coordinator has adopted exact current-baseline provenance; local gates are
complete. [Draft PR84](https://github.com/Ljrr3045/rielia/pull/84) publishes the
complete batch; current-head CI/native review and acceptance remain coordinator gates.

[PR83's final decision](https://github.com/Ljrr3045/rielia/pull/83#issuecomment-7441442232)
accepts exactly F10–F12 at reviewed `40da823e`, merged `e6412e78`, with identical tree
and both CI runs26/26. Together with the earlier bounded decisions, all18 F01–F12
form templates are accepted. This supersedes dated pending labels only for those
forms; full T38 and the existing product/native/provider/persistence/authority/
provenance and user-omitted Cancel/Leave debts remain OPEN.

## Decisions and evidence

| Candidate | Bounded result | Maintained decision |
| --- | --- | --- |
| React Testing Library16.3.3 | Real maintained RHF control/hooks:2/2; intentional wrong validation assertion fails; TS6 and101-owner nyc attribution pass; one effective React/DOM identity | Deferred: existing safeguarded DOM helper already owns act, cleanup, resources and role queries; small demonstrated convenience does not justify singleton/provenance migration |
| fast-check4.11.0 | Four independent-oracle properties, seed381205,80 runs/property; falsified Unicode property shrinks and replays | Adopted in this local test batch; exact current provenance accepted by coordinator |
| Playwright1.65.1 / axe-playwright4.14.0 / axe-core4.14.1 | Corrected-selector follow-up aggregate1/1; EN1440×1000 and ES390×844 validation, keyboard focus and400→edit→201 recovery; six real scans0 violations/0 incomplete, two controlled unnamed-button defects detected | Compatibility proven for this fixture; maintained graph/CI adoption deferred; optional later separate browser graph/explicit command |

The original sealed pilot preserves both failed browser aggregates, the excluded
Node26 build, sandbox DNS/resource-wrapper failures and the RTL resolver/config
setup failures. The first browser fixture expected Discard after400; the product
offers Dismiss notice. Its corrected intended case passed, but an archived spec
made that aggregate fail. The separately authorized follow-up uses an absolute
one-case selector, the proven Node24 build/cache/graph and distinct output paths;
it passes without reinstall/rebuild or changing original sealed evidence.

The browser fixture reuses the maintained complete app, member fixture and process
lifecycle. It makes24 finite upstream requests/four trimmed writes, with a100-request
ceiling,4096-byte bodies,5s request/header/action limits and no external requests.
Chromium Headless Shell159.0.8154.6/revision1255 runs on Darwin arm64, one worker,
retries0; its official installer also fetches FFmpeg1013. All owned contexts/servers
are closed. Default axe scans exclude no rule or element; injected defects exist
only in disposable browser DOM. Emulated mobile/keyboard/axe supplement physical
device, touch, manual AT, backend/security and persistence evidence.

Exact pins: Node24.22.1/pnpm12.15.0/TS6.0.3, Next16.4.6, React/DOM19.3.1 and types
19.3.0; existing DOM Testing Library10.4.2/jsdom31.0.0/nyc18.0.0/tsx4.23.15 remain.
RTL's22-package graph, property's2-package graph and browser's5-package graph stay
outside runtime closure. Strict peers, no automatic peers, age1440/strict age,
verify-before-run:error, concurrency1 and lifecycle/override policy are preserved.
No candidate age exception, production transport, MSW, Pino or OTel SDK is adopted.

All seven pilot packages match official tarball SHA-512 and261 installed source
files; isolated candidate audits report no advisories. MIT/ISC/Apache-2.0 and
MPL-2.0 notices are retained, without selecting a repository license. The newly
resolved maintained unit lock adds only fast-check/pure-rand edges and keeps all
prior packages/pins. Its current audit exits1 with **one low/seven moderate,
zero high/critical**, all on retained glob/minimatch/fast-xml-parser paths; prior
receipts' six-moderate snapshot is historical, not current audit-clean evidence.

Single observations: candidate installs6.371/1.323/7.018s; Chromium/helper10.783s;
pinned fixture build8.811s/938MB peak child RSS (warm cache, no speed comparison);
RTL3.053s/580MB; property0.152s/78MB; corrected browser follow-up4.282s/381MB.
Logical installed sizes are14.1MB RTL/1.6MB property/22.6MB browser tools,219.1MB
browser cache and207.6MB task build. These are neither transfer/archive sizes nor
production/CI benchmarks. Caches/node_modules/build outputs are not archived.

## Maintained properties and reproduction

[The four properties](../../packages/contracts/test/input-properties.test.mjs)
load fast-check with `createRequire` from the isolated tools package and import
relative built contracts. Existing `pnpm unit:contracts` / `pnpm unit:coverage`
discovery includes the one added file; there is no new runner or runtime edge.
Independent expectations cover UTF-16/raw/trim/control boundaries (including
200/201 units,100/101 emoji and lone surrogate), omission/undefined/null/strict
keys, safe positive numbers and loose-response additive keys/scalar kinds.
Existing examples remain; there is no DB/load fuzz campaign or weakened schema.

Every property uses `{ seed:381205, numRuns:80 }`. `fc.assert` retains native
failure output including seed, path and shrunk counterexample; use that seed/path
with the same property and locked graph for deterministic reproduction. For the
intentionally false pilot property below, expect a nonzero exit and101 emoji;
keep this example out of the passing canonical suite:

```js
const property = fc.property(fc.integer({ min: 1, max: 200 }), (count) =>
  createProjectInputSchema.safeParse({ name: '😀'.repeat(count), key: 'AB' }).success,
);
fc.assert(property, { seed: 381205, path: '3:1', numRuns: 80 });
```

The original discovery fails after4 cases/1 shrink; exact replay fails after1
case/0 further shrinks. Focus a maintained case using Node's `--test-name-pattern`
against its existing file after building contracts and installing unit tools.

## Three owned assertion repairs

- [PR75 discussion4728106561](https://github.com/Ljrr3045/rielia/pull/75#discussion_r4728106561): remove only `b.server.version===1`, a fixture constant. Actual canonical `t2`/refreshed entity and captured-version/public-command checks remain. The earlier dispatch's “compiler-fixture” label was mistaken: the separate generated compiler-metadata witness is unrelated and unchanged.
- [PR79 discussion4804808622](https://github.com/Ljrr3045/rielia/pull/79#discussion_r4804808622): synchronize default fs mocks with named builtin exports, include `readdirSync`, and restore/resync in `finally`. The disposable premature `progressFiles` mutation passes the legacy assertion but fails the repaired assertion at actual filesystem work; a separate readdir probe reaches named `readdirSync`. Production progress/files/budgets/selection stay unchanged.
- [PR79 discussion4804808630](https://github.com/Ljrr3045/rielia/pull/79#discussion_r4804808630): replace the vacuous packaged substring check with a real path-bearing extra field under512bytes. Parsing rejects it, the parent reports invalid, failure validation/packaging reject it before publication, and unchanged valid scalar evidence passes before/after. No malformed evidence is published.

## Validation and adoption boundary

Affected contract examples/properties and54 web cases pass. The repaired
filesystem/path-bearing cases pass, with expected mutation failures preserved;
the initial disposable mutation import-rewrite syntax failures are setup errata,
not intended RED witnesses. The final full check passes; its format prefix preceded a missing Buffer import
correction, while final lint/type/build stages and the separate affected final
format/lint check cover that correction. No repeated full aggregate is claimed.
The official infrastructure suite passes56/56 in8.065s using the genuine accepted
PR83 merge-run47541429728 artifact15942436308 as its explicitly labeled report
fixture: all17 downloaded payloads match protected accepted manifests/summaries.
That run verifies the changed infrastructure tests; it does not assert new
candidate-test provenance against an unadopted baseline. The canonical measure
then clears and replaces the reference reports.

All208 maintained production inputs and provider/config/runtime/compiler/floors
stay fixed. Four historical pre-unit files remain byte-exact. The coordinator independently adopts only four current
baselines: toolsLock identity plus the added contract-test entry and edited web
test hash. All numerical counts/floors remain unchanged. Historical manifests
remain untouched; exact provenance adoption is not full T38 or PR acceptance.

T38.5 diagnostics still require a separate coordinator release. T38.6 Node20 action
metadata, strict age/verify-error negative proofs and other retained toolchain/
provenance debts remain separate. Existing real PG/security/runtime and hosted CI
requirements remain; unchanged local PG/Docker and product/native reruns are not
repeated for this test-only batch. Remote publication/review/CI and wider acceptance remain gated.

## Exact coordinator adoption and final local gates

`pnpm check` passes in133.355s with native Git (including24 real hook/trace cases),
286-package/no-Express backend closure, required integrations/types/build/Next HTTP
and smoke. Existing Prisma upgrade notices are not acted on. The earlier focused
lint failure was a missing explicit Buffer import; the final check/affected check
pass after correction. An attempted prose formatter command rejects ineligible
Markdown before writing; no formatting-policy expansion or bulk prose sweep occurs.

The first canonical measurement exits1 at inherited web loopback tests with
sandbox `listen EPERM`; its partial API report/status/failure and scratch identity
remain preserved. The same frozen inputs complete under the already authorized
loopback profile: **1,593 tests /208 inputs** (API384/web1107/contracts83/prototype19),
**99.285s**, no failures/skips. Digest:
`5e0a05d60a190aa080f4b5673a65146e52572dc93abc08bc6d729391fd0a2c03`.
There is one completed all-scope measure, with the sandbox-failed attempt separate.

All848 current exact-ratio AND absolute-uncovered comparisons and16 current floors
pass. All four scopes' totals/per-file summaries, source maps and covered masks
match accepted PR83. Raw positive-only counters differ in103 slots/five contracts
owners and66 slots/eight web owners; the added property executions explain an
expected source of contract hit increases, while exact counter-level causes and
web scheduling effects remain UNVERIFIED. API/prototype raw values are exact.
JSON counters and LCOV executable-file totals reconcile; no equality-forcing replay.

The historical audit preserves four pre-unit files byte-for-byte, including their
original counts/floors. Historical owner names project onto416 comparable PR83
current-source before/after contexts, all passing. Four contexts for the already
retired `workspace-admin.tsx` remain historical-only; this does not newly omit a
source or reinterpret old-source denominators as current-source measurements.

| Root-adopted current baseline | Bytes | SHA-256 | Permitted manifest delta |
| --- | ---: | --- | --- |
| API |33092|`d205a120cc30d683e32bee26f7564ec02bbcb3b8d232c7945c81d5611e30b261`| toolsLock only |
| Contracts |16562|`e8a90909301e0b3dc2f9828858be241985ae2d801b174567a3f91f7ad149d60b`| toolsLock; test entries10→11, one added file/four cases |
| Web |54544|`5cea4c1b6234fd66d5f2ad95cfcbde938f84b2d17f9b1cb979951bd73ef4c470`| toolsLock; only the edited assertion-file hash |
| Prototype |9181|`3edd690c5d370d26fddbdde710e2cc76a73182bdba53447f8ecfa9e56b26c67d`| toolsLock only |

All adopted numerical counts and floors equal their protected accepted values;
no metric ratchet or reduction is proposed. toolsLock moves to
`4234c32d80843094fc926a954b06575182139393ed4f656b3ff8b7ce1c2b2099`.
API24/web46/prototype2 test-manifest entry counts stay fixed; contracts10→11 is
exactly the new intended canonical file. Compiler-metadata fixture bytes stay exact.

The ignored local maintained packet binds382 final source/test/config/graph inputs
and514 emitted application build files before/after measure. A separately labeled
post-measure complete2572-file build inventory adds standalone dependency copies;
no earlier full dependency-copy snapshot is invented. Build ID:
`aT0FjRTsbFqGGt1rSNpbH`. Original130-file pilot seal remains exact. The four current baselines now equal the exact coordinator-adopted proposals;
the four historical files remain byte-exact. Subsequent current-head CI/native
review and coordinator PR acceptance remain required.


Root independently verifies all848 current AND **840 original accepted-PR80**
ratio/uncovered comparisons at `49a0d107076af6c59e2c6c853391257cde3d0c7c`, plus16
floors, without rerunning tests. Those840 original comparisons are separate from
416 historical owner-name projections and the four already-retired contexts.
Root adopts exactly the four listed current proposals with zero metric/floor or
historical changes; the sealed proposal and original failed evidence remain intact.

The one released normal `pnpm unit:coverage -- --built` passes **1,593/208** in
**98.141s**, with the measure's exact digest. All17 normal reports match the accepted
measure byte-for-byte: counters/maps/masks/manifests/summaries/normalized LCOV are
exact, with no positive-hit variation to qualify in this replay. No build/install,
second measure, browser, audit, full check, infrastructure or PG/Docker repeat.

One `pnpm unit:artifacts` command passes in **0.091s** with **17 local payloads /
3,602,522 bytes**, each matching normal output exactly; largest2,057,018bytes,
within2MiB/file and10MiB total. Allowlist/schema/path/source-map/size sanitation
passes; no upload. All382 maintained source/test/config/graph inputs (including
root-adopted baselines) and2572 completed build files remain frozen. Owned task
servers/contexts are settled. Native pre-commit and commit-msg hooks govern the
coherent local commit; the supplemental packet binds their outcomes and exact
head/tree. Root retains remote publication, Draft/Ready, Kilo, merge and acceptance.
