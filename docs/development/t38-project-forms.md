# T38.4b project form ownership trial

## 2026-11-28 terminal access-denial wording

Delivery: [Draft PR77](https://github.com/Ljrr3045/rielia/pull/77); round 1 corrective
local gates complete, with publication and new-head CI/review pending.

The Astra ES/EN terminal-cleared messages remain unchanged. SOL removes only the
unavailable discard action from the terminal-forbidden status panel; its draft
has already been erased. Confirmed-save dismissal and valid retained-draft actions
remain. Clearing, permissions, controller behavior, other markup, roles, styles
and layout are unchanged.

| Round 1 finding | Evidence and final scoped disposition |
| --- | --- |
| [S1: unavailable terminal discard](https://github.com/Ljrr3045/rielia/pull/77#discussion_r4729639291) | Reproduced in both existing EN/ES terminal cases and corrected only in the `project-recovery.tsx` action selection. Nonterminal retained-draft discard remains available. |
| [S2: denial notice after recovery](https://github.com/Ljrr3045/rielia/pull/77#discussion_r4729639296) | Root classifies the reported public Refresh flow as a false positive: outcome is already null and the notice absent before the fix in both read-only/editable recovery cases. Existing hard retirement handles it; the controller is unchanged. This is scoped evidence, not universal lifecycle proof. Root owns thread resolution. |

The first direct-tsx attempt failed before assertions because it selected classic
JSX; it remains setup evidence only. A coordinator-authorized ignored automatic-
JSX config then reached the baseline assertions: both cases failed solely on S1,
while S2 already matched. After the S1 fix, six focused recovery cases pass,
including retained memory and confirmed-save/read 403 or 503 behavior. All 491
original assertions and 45 test declarations, titles and order remain; seven
assertions were added without test growth. No new retention policy was introduced.

The single corrective `pnpm check` passes. The subsequent diagnostic measure
completes 1,395 tests across 204 inputs and passes all 832 offline comparisons and
16 original floors, without changing counts, denominators or zero masks. Its 12
map-position changes reflect only the removed action. The 34 positive-hit-only
differences in four files against the prior normal report remain qualified;
their individual causes are unverified. Earlier failed/setup/diagnostic packets
retain their original provenance.

Root adopted only the exact **52,250-byte** web baseline, SHA-256
`52f2790255fe0c4994eb91e0ddb39d69772d4c6511cd16ec6cf721e5ad8effc3`,
with one production and one test hash replaced from `4915fe7…`. Every metric row,
denominator, original floor and other manifest field is exact; seven other
baselines remain unchanged.

ONE authorized normal `pnpm unit:coverage -- --built` replay passes **1,395 tests /
204 inputs**, all **832** protected ratio/uncovered comparisons and **16 floors**:
API 384/62, web 913/97, contracts 79/29 and prototype 19/16. Digest:
`0721f8957b6537089ae0096322f92295e703abaa1538aaa4aa0e007bda7d9ab4`.
All **17 normal outputs are byte-identical to the accepted measure**, including
JSON/LCOV, with no positive-hit difference in this pair. Historical variability
is not thereby resolved. Fresh official infrastructure passes **20/20**; one
sanitized local packaging passes **17 payloads / 3,402,907 bytes**, largest
1,888,921 bytes, within the existing 2 MiB/file and 10 MiB total bounds. Every
payload equals its normal report; **no upload**. The successful standard/build is
reused with exact source/test binding, without another focused suite or build.

Current combined web TAP is **204,492 bytes**, leaving **308 bytes** under the
unchanged 204,800-byte cap. The measure's 303-byte and prior head's 321-byte margins
remain dated observations. No cap/reporter/timeout/concurrency/name workaround;
TAP capacity and timing remain open risks.

Reviewed head `5b773fa` retains its historical CI attempt 1 outer timeout and
same-head attempt 2 success, with the individual cause unverified. Its native
round 1 was COMMENTED, not APPROVED, with no critical findings or warnings and two
suggestions. Those results do not validate the new uncommitted correction.
Publication, current-head CI/Kilo, thread resolution, merge and acceptance remain
root gates.

Traceability: T38.4a/4b; bounded T06/T07/T10/T35, P01/P02/P04/P33,
US01/US02/US08/US12, UX01/UX03/UX05/UX07/UX09 and UXR01/UXR02. Other 17 templates
are pilot exclusions, not final T38.4b exclusions. Full T38/T38.5/T38.6, native/
device/AT/mobile/keyboard/wrapping/announcements/persistence/provider/staging and
user-omitted cross-document Cancel/Leave draft-loss debts remain open. Simulated
DOM is not native or persistence evidence.

Delivery: [PR76](https://github.com/Ljrr3045/rielia/pull/76) is back in Draft at published
head `bcf90acb60f1d8280089f0d807fa40b320a80a1c`. Kilo round 1 completed with zero
critical findings, one warning and one suggestion. Both findings are valid and
included in the unpublished corrective batch below; their threads remain open.

Status: **root adopted the exact corrective web baseline; bounded local
validation is complete with an explicit positive-hit qualification**. One normal
replay passes1,395 tests/204 inputs and all832 current comparisons/16 floors.
Official infrastructure20/20 and local17-file packaging pass, without upload.
Production/tests/build remain frozen. Current-head publication, CI, native Kilo
resolution/review, exact-merge checks and coordinator acceptance remain pending.
Full F04/T38 remains OPEN; earlier failures/unapproved snapshots stay preserved.
The coordinator released this trial after [PR75 project/task Query acceptance](https://github.com/Ljrr3045/rielia/pull/75),
reviewed `e24c1a404b129034809e4c24b51512e38b1a9647`, merged
`03e00aa9beaeccc3778a3ef4e0923ba1d6e63ddb`; that decision supersedes dated pending
labels in historical receipts. Sprint and workspace Query acceptance remains intact.

## Corrective adoption and complete local validation

Root adopted ONLY the exact **52,250-byte** corrective web baseline, SHA
`09283a7923bdc459c1944f6d2564444da597ffabae0f121c016a7230bdd5ff7d`.
Previous adopted `ab92781…` bytes are archived; seven other baselines and all
original floors remain exact. Historical unapproved proposals are not relabelled.
Numerical adoption accepts neither this source/PR nor full F04/T38.

The ONE normal `pnpm unit:coverage -- --built` replay passes **1,395 tests /204
inputs**, web913/97, digest
`82fe4610a8718e5da9780cbc7104b3ed604491b693736bf624fcebe154474053`.
All832 exact ratio/absolute-uncovered contexts,16floors,current five-owner cohort,
independent effects and provenance match the adopted measure. Fifteen of17
reports match raw bytes. Web `coverage-final.json` and `lcov.info` differ only in
**41 positive hit slots across five sources**; source maps/positions, hashes,
zero/nonzero masks, summaries, manifests and positive-normalized LCOV are exact.
Their cause remains UNVERIFIED; no identical-byte claim or repeat run. The
normal comparator and all guards remain enforced.

The prior infrastructure20/20 is preserved for its original inputs. A fresh ONE
official infrastructure run passes **20/20** because that suite reads the changed
web baseline/report inputs; this fills an actual binding gap, not freshness.
All42 captured infrastructure inputs remain exact before/after. ONE standard
local packaging passes: **17 files /3,402,913 bytes**, largest1,888,927 bytes,
within2MiB/file and10MiB total; allowlist/path/regular-file/private-data/sanitization
controls pass. Every packaged file equals its normal report. Fifteen raw payloads
equal measure; the two qualified web payloads retain the positive-hit difference.
**No upload**, external job or real platform operation.

All205 production hashes,16 source/test bindings, exact eight baselines and29
protected paths are frozen. Build `WYSrZVo_H4H1yjtDpw41f` and its qualified costs
are reused; no implementation/test edit, rebuild, measure, diagnostic, install,
full-check/PG/Docker prefix or extra worker ran in this release. W1/S1 are locally
corrected and their public witnesses are bound, including current masked
close/discard, stale callback rejection, retained exact recovery, canonical
origin target and implicit-opener focus return. Native threads remain unresolved
until the coordinator reviews/resolves them. Earlier149/913/failure/829/title-proof
snapshots keep their exact source qualifications.

The coordinator owns committing/publication, current-head CI/Kilo, native finding
resolution, exact-merge validation and acceptance. The316-byte projected TAP
margin, raw-hit variability, other17 forms, separate Astra403 copy,
native/mobile/touch/persistence/device/AT/paired BEFORE, user-omitted
cross-document Cancel/Leave, provider and all T38.5/T38.6/prior debts remain OPEN.
Local focus evidence and numerical adoption do not close those requirements.

## Implicit opener parity and passing proposal

Root released one test-only enhancement after independently confirming the three
protected ratio misses. Existing **Busy discard** now focuses a real connected,
enabled opener, calls `openProjectSettings()` without an explicit opener, then
moves focus to the live surface. The held POST and pending discard retain the
exact immutable draft, form, raw values, field state and active surface. After the
actual rejected400, focus is again confirmed away from the opener; current allowed
discard clears form/draft/raw and the actual lifecycle/frame queues return focus
to that specific remembered opener, with one POST total. No private helper, forged
owner/controller state or already-focused coincidence establishes the assertion.
This is public-hook/JSDOM evidence, not native keyboard/device/AT acceptance.

The focused case passes1/1; affected formatting/lint pass. Only this callback body
and its scenario comment change. Parsed-syntax scope proof retains every original
statement in order and all other syntax, titles, case count, fixtures/options and
ordering. This is an **intentional assertion enhancement**, not another title-only
AST-equivalence claim. The prior149-case run and913-case diagnostic/reference keep
their source qualifications and historical title proof. No production, dependency,
owner, helper, runner, provider, baseline, test-count or reporter change; no new
build or instrumented diagnostic. All205 production hashes stay exact and build
`WYSrZVo_H4H1yjtDpw41f`/cost evidence is reused.

The ONE newly authorized canonical measure passes **1,395 tests /204 inputs**,
web913/97, after69.105s; digest
`82fe4610a8718e5da9780cbc7104b3ed604491b693736bf624fcebe154474053`.
All **832/832** exact ratio-and-uncovered comparisons, **16 floors**, all204
maintained inputs, current five-owner cohort and separate effects pass. The
implicit opener assignment at line366/statement122 and branch75[0] each records
one hit, following the actual behavioural witness. The three formerly missed
content-form metrics now pass:

| Metric     | Current adopted | Proposed | Old/new uncovered |
| ---------- | --------------- | -------- | ----------------- |
| Lines      | 283/310         | 283/309  | 27 /26            |
| Statements | 329/377         | 329/376  | 48 /47            |
| Branches   | 375/424         | 374/422  | 49 /48            |

No denominator changed from the prior829 proposal. The current five-owner cohort
passes L1196/1240,S1344/1435,F220/226,B1592/1720, uncovered44/91/6/128; effects stay
independently exact. All17 reports exist,3,402,913 bytes; twelve nonweb reports and
status match the previous complete reference byte-for-byte. The **unapproved**
web proposal is **52,250 bytes**, SHA
`09283a7923bdc459c1944f6d2564444da597ffabae0f121c016a7230bdd5ff7d`.
The adopted same-sized `ab92781…` baseline and all seven others remain exact.
Only the expected five released production and two test provenance hashes differ
from the adopted baseline; no config/provider/selection change.

Root owns exact baseline adoption and the next normal replay release; neither
occurred here. No automatic repeat or additional infrastructure/artifact check,
upload, publication, review or acceptance. The prior log failure and829 proposal
remain preserved, unadopted and source-qualified. The316-byte projected TAP margin
remains unresolved T38.5 capacity debt; guards/order/concurrency/timeouts stay exact.
Both native findings remain unresolved until coordinator review. Other17 forms,
separate Astra403 copy, native/device/AT/persistence/paired BEFORE/user-omitted and
all T38.5/T38.6/prior debts remain OPEN; this comparison pass is not full F04/T38
acceptance.

## Preserved-mirror diagnosis and final canonical measure

One private diagnostic reused the original failed instrumented mirror, loader,
absolute nyc argv, all 33 selected test files in order and existing concurrency1 /
test-timeout5000. Only the nyc config path and its raw/report destinations moved;
no compilation or instrumentation repeated. The diagnostic retained a110000ms
stage deadline, process-group cleanup and a finite2MiB combined capture cap.
Original488 scratch files/counters and243 maintained input hashes stayed exact.
The original actual child environment had not been serialized; the unchanged
pipeline whitelist/literals and preserved launcher PATH were reconstructed with
that provenance limitation explicit. This was **not a byte-identical canonical
invocation or canonical success**.

It exited0 with **913/913 web tests**, **207,792 stdout bytes / zero stderr**.
Existing nonstandard TAP comments account for678 bytes; ordinary passing TAP
alone is207,114 bytes, above the unchanged204,800-byte canonical bound. The22 new
W1/S1 case titles alone would save1,158 bytes, insufficient for the2,992-byte
combined excess. Only PR76-added F04 display titles in the two existing tests
were compacted:32 static call sites /64 rendered scenarios, with omitted original
scenario descriptions beside each call. Parsed TypeScript syntax is identical
apart from those title literal tokens and comments; every template expression,
callback, assertion, fixture, option, timeout, order and case count is retained.
Other titles are unchanged and the64 replacements are unique. Expected reduction
is3,308 bytes, leaving **only316 bytes projected headroom** against this observed
run. No output suppression or guard/reporter/runner change. General TAP capacity
remains T38.5 debt; exact final canonical TAP byte size was not retained.

Affected formatting/lint and the post-format syntax proof pass. All205 production
hashes stayed exact, so build `WYSrZVo_H4H1yjtDpw41f` and its cost evidence were
reused without rebuilding. ONE final local canonical measure exits0 after68.865s:
**1,395 tests /204 inputs**, web913/97; digest
`fcd6151783f176d270d1fa588d5c7da2a1059fbbf814e9063ab46156deac6343`.
API384/62, contracts79/29 and prototype19/16 retain exact accepted counts and
baseline proposal bytes. All17 reports exist (3,402,913 bytes); twelve nonweb
reports and status match the adopted-source reference byte-for-byte. Four web
reports differ as expected. No normal replay, infrastructure/artifact check or
upload ran in this phase.

All **current832** protected ratio-and-uncovered contexts and16 floors are
compared, including every204 maintained input and both added owners. Covered-file
counts and all16 floors hold. Three exact ratios in
`use-project-content-forms.ts` remain below the current adopted baseline:

| Metric     | Adopted | Proposed | Uncovered, unchanged |
| ---------- | ------- | -------- | -------------------- |
| Lines      | 283/310 | 282/309  | 27                   |
| Statements | 329/377 | 328/376  | 48                   |
| Branches   | 375/424 | 373/422  | 49                   |

These covered denominator reductions still fail the immutable per-file ratio
rule. **829/832 pass; the proposal is NOT ADOPTABLE**. The current five-owner
cohort passes L1195/1240, S1343/1435, F220/226, B1591/1720, with unchanged
uncovered45/92/6/129; effects remain independently exact. Those aggregate results
do not replace the three file comparisons. Historical824/initial old-three to
new-five evidence remains preserved separately.

The diagnostic web proposal is **52,250 bytes**, SHA
`03d3e776f9c8c075801f5a0bfff54ce5144999822932e94d8829c4b8eb5c4b40`,
explicitly unapproved. It does not replace the same-sized adopted `ab92781…`
baseline. All eight checked-in baselines and29 protected paths remain exact.
Web provenance changes are exactly five released production hashes and the two
existing test hashes; provider/config/selection and nonweb provenance are exact.
The original failed scratch/raw counters, first partial reports and sealed
corrective packet are preserved. No further source/test correction or measure
ran after this comparison. Root owns the next numerical correction gate,
adoption, publication and review; both native findings remain unresolved until
its review. All previously named exclusions and debts remain OPEN.

## PR76 round 1 corrective batch — canonical validation incomplete

[W1](https://github.com/Ljrr3045/rielia/pull/76#discussion_r4728960473) identified
that a current close/discard callback compared the masked public draft (`null`)
with the retained private command. Actual Save → rejected 400 → held manual or
focus verification reproduced twelve Cancel/X/Escape failures and four explicit
discard failures, including ordinary 500 read errors. A frozen, fieldless
controller receipt now identifies the current command independently of display
masking. Each render captures it; command replacement/rebase, editor retirement,
registration replacement, session replacement and expiry invalidate earlier
callbacks. Optional exact command and selected-context checks remain synchronous.
The receipt contains no raw values, command body, DTO or new write authority.
Discard acknowledges the controller's existing pending exclusion before the
content hook clears its modal or focus state. Unknown-command body/key/version,
RHF raw/default/dirty/touched/errors and explicit reviewed rebase remain owned as
before; verification cannot POST, rotate keys or reset fields.

[S1](https://github.com/Ljrr3045/rielia/pull/76#discussion_r4728960478) restores the
existing off-context metadata-edit target using the editor's project ID and the
currently authorized canonical project/list name, with the existing ID fallback
and `targetProject` string. No name enters editor metadata and no wire command is
fabricated. Matched-denied metadata keeps a null target. Create, command, move and
policy labels, copy, layout and styles retain their existing behavior. Two origin
label cases and three denied/masked/terminal-403/replacement cases preserve raw
Return with zero POST and private-memory retirement.

All **149 affected form/recovery/navigation cases pass**, including the 22 new
regressions and retained same-generation Save1/Save2, pre-render selection,
unknown recovery, rebase, erasure and navigation witnesses. Affected lint and web
types pass. Build `WYSrZVo_H4H1yjtDpw41f` passed once after settled source. Against
the preserved pre-adoption build, `/projects` is 1,217,550 raw / 348,907 gzip9
bytes, a **46,938 / 15,841** increase, within the existing 150/50 KiB budgets.
All thirteen `/workspaces` chunks retain exact paths, sizes and hashes; shared
chunks also remain exact. The published Efx build remains archived. No native
speed, memory or accessibility benefit is inferred from build costs.

The one `pnpm unit:coverage -- --built --measure` exited 1 at `web:tests`:
**Bounded process log exceeded** (unchanged 204,800-byte limit). API passed 384/384
and its 252 ratio/uncovered contexts and four floors match. Web is partial;
contracts/prototype were not reached. Of the **current 832** protected contexts,
**580 remain UNVERIFIED**, along with twelve floors and the current five-owner
cohort/outside-effects comparison. The rejected web output was not retained by
the existing logger, so ordinary TAP growth versus failing-test output remains
UNVERIFIED. No runner, reporter, limit, source inclusion, baseline or policy was
changed. All eight baseline hashes remain exact, including adopted web
52,250 bytes / `ab92781f473973e955e400fc42097f28571fffac6219a695b8982fb0d7b18f99`.
Historical 824-context and old-three/new-five migration evidence remains intact;
both added owners are now protected current inputs.

The private failed-run scratch and complete source/build/test evidence are
preserved for coordinator review. Further diagnosis, measurement or adoption
requires a new release; no automatic repeat ran. Prior CI/review/artifact evidence
belongs to its published source. Other seventeen templates, separate Astra 403
copy reconciliation, native/mobile/touch/device/AT/persistence/paired BEFORE,
user-omitted cross-document Cancel/Leave and all T38.5/T38.6/prior debts remain
open. No full product/T38 acceptance is implied.

## Prior published authoritative callback correction

Root review found that `command !== draft` compared against a captured render:
Save1 callbacks could dismiss Save2's rejection inside the SAME editor generation,
epoch, version and target. Four create/edit regressions reproduced that and
populated old openers acting after selected project changed. A subsequent actual
pre-render selection-transition witness also reproduced the old render-ref window.
Both command identity and optional expected workspace/project selection now read
the synchronous controller through `projectCommandCurrent`; no parallel mutable
command/selection/field store remains. Cold and populated opens use it, intentional
Return omits the selection constraint and other command families keep their rules.

The public-port witness proves controller identity changes before a retained hook
projection updates. Old resume/open/Return/close/discard callbacks cannot replace
current command/ref/recovery, clear outcome/opener/form, change raw/default/dirty/
touched/error state, navigate, POST or rotate keys. Current Return, later explicit
Save, stale-owner rejection and exact unknown retry remain valid. Four new cases
include pre/post-render selection transitions; focused12 and relevant legacy/DOM8,
lint/types/format/integrity pass. Failed RED4/transition RED2, corrected fixture
expectation and caught/fixed optional-port type mismatch remain preserved.

Initial guard build `Bvm7ChBat0Usgi4U20AKZ` is historical. The later selection fix
could not reuse it; root explicitly released replacement build
`EfxEQtbYkqfnCraHRQnlW` and one canonical run. Those completed without repeating the
unchanged focused checks or first-batch/full/backend/infrastructure prefix. The
previous1,369/204 passing packet/candidate remains valid only for its nraAC source;
no numerical decision was silently carried to the new implementation.

## Scope and dependency

F04 is one existing template with project create/edit modes. RHF7.92.0 is the
only new web dependency; no resolver, direct web Zod, optional validator peers,
new runner, backend, transport, Query owner or sprint policy is adopted. The lock
adds only its direct importer edge, package and existing React/type peer snapshot.
RHF has no non-peer runtime dependencies. Node24.22.1/pnpm12.15.0, React19.3.1,
Next16.4.6, TypeScript6.0.3 and existing dependency policies remain unchanged.

The isolated compatibility fixture produced a strict Next/TS6 build and a final
clean nine-case DOM run. Earlier failed DNS/bootstrap-lock and focus/wrapper
attempts remain historical evidence, not successful runs. Primary npm metadata,
SRI/tarball comparisons and qualified costs were retained separately; compatibility
is not application authorization, persistence or accessibility acceptance.

Traceability: T38.4b/A38.4; preserve bounded T06/T07/T10/T35, P01/P02/P04/P33,
US01/US02/US08/US12, UX01/UX03/UX05/UX07/UX09 and existing UXR01/UXR02 composition.
No original product ticket or universal device/accessibility conformity is accepted.

## Owners and lifetime

- `use-project-form-owner.ts` hoists one RHF owner above the conditional modal.
  Values, dirty/touched state and field errors live there alone; rendered fields
  are derived. The previous `projectValue` state and component `localError` stores
  are removed. No reactive values/DTO-reset binding is used.
- `use-project-content-forms.ts` retains modal/target orchestration, task/capture
  owners and existing focus return. F04 edits use guarded RHF ports; they no longer
  stage field copies into the controller on every keystroke.
- `project-editor-intent.ts` owns one identity-checked registration and immutable
  fieldless metadata: target/kind/version, original epoch/expiry and generation.
  Intent begins on the first field change or an accepted Save, including untouched
  Save, and survives text reversion. No raw
  values, DTOs, RHF state or fabricated command is stored in that metadata.
- `project-task-controller.ts` combines the intent with existing draft/navigation/
  refresh and new-action guards, independently of the existing sprint blocker.
  Query remains the sole canonical DTO owner. Same-workspace task browsing and
  explicit Return/Discard keep their existing semantics.
- Only deliberate valid Save snapshots raw fields into the existing wire command.
  Staging explicitly acknowledges the matching target/lifetime before command
  refs and submission advance. A rejected snapshot cannot submit an incumbent.
  Captured versions do not follow background canonical N+1 records. Project-command
  resume requires the current submitted command and its matching live RHF editor;
  wire snapshots never initialize or restore editable/default fields. Fresh create
  uses empty defaults, fresh edit uses the current authorized DTO, and retained
  open/resume preserves RHF state unchanged.
- Pending/unknown edits are blocked using current controller state, including
  callbacks retained before a render. Unknown retry uses the original immutable
  body/key/versions. Confirmed success remains distinct from a failed later read.
- Explicit reviewed rebase returns accepted metadata; only then may the captured
  version advance. Raw values, dirty/touched/errors are retained, with no reset,
  POST or new key on review. Editing invalidates an outstanding review receipt.

Ordinary same-session verification/read errors preserve private raw memory while
projection and writes remain masked or disabled. Cancel/Escape closes the modal
without discarding an eligible draft. Terminal401/403, logout, actual original
expiry, replacement/access loss, explicit discard/context retirement, confirmed
success and owner cleanup explicitly clear RHF values **and defaults/errors/**
**dirty/touched**, metadata and recovery references. Retained callbacks check the
current original lifetime, editor identity and a token renewed by begin/retirement.
Cold callbacks also check their captured browsing context; returning to `null` never
renews an old opener. Rejected callbacks cannot change outcome/opener/navigation.
Queued Return continuations and resume requests belong to that captured owner, so
expiry/replacement/terminal responses cannot re-arm a successor. Old reads/events
cannot revive retired memory.
Unmount alone is insufficient: the real library probe retained values through
previously captured public RHF methods. Production modules receive guarded field
ports, not long-lived RHF methods. Existing controller expiry scheduling is reused.

## Presentation and validation preserved

Trimmed-empty name, then create-key validation, existing messages, uppercase key
editing, raw description, immutable edit key/visibility, DOM-disabled controls,
classes and layout are retained. Invalid submit previously set local error without
moving focus: the trial keeps focus on the submit control and disables automatic
RHF error focus. Existing dialog trap/open/return and explicit conflict-review
focus remain. A focus redesign is separate work.

Terminal403 still erases memory. Shared `feedback.deniedDraftBody` incorrectly
suggests retained memory in terminal branches; that copy correction remains a
separate Astra assignment, preserving distinct nonterminal retained-draft wording.
No string/style/composition redesign is included here.

## Local evidence and pending gates

The clean base capture preserved source/lock/baseline hashes and one contracts/web
build. A fixed real-hook schedule records raw edit → Cancel → Return → Save,
command/read counts and captured-version serialization; real component invalid
submission preserves button focus. Initial direct test invocation lacked the web
JSX configuration; the corrected affected invocation passed, with failure retained.
No established local app listener was available for native BEFORE evidence; no new
PG/Docker fixture or browser platform was started.

The original complete affected suite passed219 tests and the final15 original F04
cases passed, including unmount-reference retirement. The standard chain completed
through its native-Node import-extension correction and continuation; project
logic passed258 and all previously unrun stages passed. Its sandbox loopback
failure remains preserved. The first launcher-injected CI=1 attempt was rejected
pre-provider by the unchanged maintenance guard. A later released clean local
measure passed1,346/204 but was **NOT ADOPTABLE**:812/824 comparisons passed and
all four cohort metrics missed. Those packets and their original source/build
remain preserved; neither their success nor their failure was overwritten.

The first corrective batch reproduced five material failures: empty-render discard,
old cold openers in the same/replacement session, untouched Save/reviewed rebase
version mismatch and queued Return after expiry. Its functional fixes passed231
and project logic258; build `CWXllRHfYpjX8WDgWliFh` and canonical1,358/204, digest
`f747fa40ef6590ab4b72523bebaa6a98d033d5aa0ac637c4a54e5330a3547ae3`,
remain preserved as **NOT ADOPTABLE** historical evidence:819/824 comparisons passed,
with five misses and cohort uncovered branches153 →166. No exception was granted.

The previous completion trace confirmed project commands are constructed only by
explicit `submitProjectForm`; the content/RHF owner stays mounted when the modal
closes, and full controller retirement also retires recovery. No supported
production lifecycle needs command-to-RHF hydration. That fallback is removed;
resume requires the current immutable command plus matching live generation/epoch/
expiry/target/version metadata. Old real submitted commands cannot recreate erased
fields or alter a successor's opener. Fresh create/edit initializes only empty
values/current authorized DTOs; retained current original actions preserve raw,
default, dirty/touched/errors, captured version, original expiry and generation.
The private Return setter now accepts only booleans, matching all production calls.

That completion phase added eleven cases exercising current create/settings openers before Save and after
rejected Save; successful authoritative Return for an actual create command;
protected cross-kind/cross-target open rejection; stale real descriptors/commands
through the public stage port after discard/reopen and accepted rebase; missing-
owner staging; and cold create/captured task-lifecycle callbacks after a project
successor. The unknown-command witness also rejects direct public staging while
preserving its actual incumbent recovery/ref/raw state and exact retry body/key.
The RED runs preserved erased-wire resurrection and stale-wire opener mutation;
the one new DOM expectation failure exposed an existing affordance: Settings is
disabled while a submitted draft exists. Its current handler is exercised through
the public content port after rejection; no disabled-control bypass or native
click claim is made. Actual clicks cover Settings before Save and Create in both
states. All11 new cases and affected exact-retry witness pass; affected lint/types/
format pass. No repeated full check or unchanged backend/infrastructure prefix.

One replacement web build passes, **`EfxEQtbYkqfnCraHRQnlW`**;205 production hashes
and16 source/test/dependency rows remain frozen. Exactly one released genuine LOCAL
`pnpm unit:coverage -- --built --measure` passes **1,373 tests /204 inputs**
(API384/62, web891/97, contracts79/29, prototype19/16), digest
`5e57340ef190d62c1bf5a58d750b712e8f02d77652d1ef3d78ad4989505d404f`.
All4 statuses complete; parent/exact child CI/GITHUB_ACTIONS/GITHUB_RUN_ID are absent
without stripping real CI. All17 canonical reports are preserved,3,399,488bytes.
Measure exit0 alone is not normal-gate/adoption evidence.

**Comparable numerical evidence:**824/824 original raw comparisons pass BOTH exact
ratio and absolute uncovered debt, as do16/16 original floors. No old input is
omitted, both new owners remain included, and covered web files rise79 →81. The
fixed old3/new5 cohort passes all4 independently:

| Metric | Accepted old3 | Current new5 | Uncovered |
| --- | --- | --- | --- |
| Lines |1017/1070|1184/1229|53 →45|
| Statements |1126/1226|1333/1425|100 →92|
| Functions |175/187|217/223|12 →6|
| Branches |1301/1454|1589/1718|153 →129|

Outside interaction-effects independently passes all4 (L180/196 S211/234 F38/41
B163/187), not absorbed into that cohort. RHF owner is L57/59 S61/67 F13/13 B51/57;
metadata L21/21 S24/24 F9/9 B19/19. Current content is L283/310 S329/377 F44/50
B375/424; controller L799/815 S895/933 F139/139 B1110/1178. Web global totals are
L4972/6029 S5527/6862 F1231/1654 B6200/8062. The original raw comparisons and all
retained mapped coverage debt stay explicit; no denominator escape or100% claim.

Root-approved exact web-only numerical adoption: **52,250bytes**, SHA
`ab92781f473973e955e400fc42097f28571fffac6219a695b8982fb0d7b18f99`,
with all original floors retained. Root copied only those exact bytes after
independent source/cohort/provenance review; this worker did not regenerate or
write a baseline. The sealed proposal STATUS remains its original approval=false
historical record. Previous web baseline51,302bytes/SHA
`851ddd3935e4dd1b7a21326a510aa2a945c6a741d7f97c4fc601b8e6f74eef34`
is preserved; seven other baselines stay exact. API/contracts/prototype candidate bytes/counts/
canonical provenance match accepted baselines exactly; full historical raw counter/
map/LCOV equality to root's acceptance archive was not independently checked.
Web provenance changes only10 source paths (8 changed/2 new) and4 existing test/
harness paths. Source inclusion, provider/compiler/runtime/pnpm/tool/runner policies
and all8 numerical baselines remain exact outside the declared F04 source/test
changes. No source/F04/PR acceptance or publication follows from numerical adoption; the
coordinator owns those gates. No extra measure/build or app check was run.

Final evidence-only release reuses build `EfxEQtbYkqfnCraHRQnlW` and the frozen205
production/16 source-test rows. ONE normal `pnpm unit:coverage -- --built` passes
**1,373/204**, same digest above, all4 statuses complete. Every one of17 outputs is
byte-for-byte identical to the accepted measure. ONE official
`pnpm test:unit-infrastructure` passes **20/20**, executed for this F04 delivery.
ONE `pnpm unit:artifacts` performs local packaging only: **17 files/3,399,488bytes**,
all exact to measure/replay, all4 complete, strict allowlist and sanitization pass.
Largest file1,886,184bytes stays below2MiB; total stays below10MiB. No upload,
external artifact job, rebuild, installation, source/test fix or unaffected/full
application prefix was run. Earlier actual failures and source-bound first builds
remain preserved. Final diff has23 maintained paths: prior21 plus adopted web
baseline and the [unit-guide adoption entry](unit-coverage.md).

Paired cost definition: distinct HTML script and client-reference chunk union per
route; raw and per-file gzip9 totals with shared intersection. Projects is the
trial route; workspaces is the unrelated control. BEFORE build
`2UJXb1wHiywog6X-DEC2v`: projects1,170,612raw/333,066gzip9 bytes;
workspaces844,062/253,270; shared760,850/232,581. The provisional budget is one
package/no non-peer edges, RHF payload<2MiB, projects growth<=150KiB raw/50KiB gzip9
and no unexplained RHF payload in workspaces. This is no performance benefit claim.
Original AFTER `jAHjcw_L7qa9FH7VcLQqe`, corrective AFTER
`CWXllRHfYpjX8WDgWliFh`, completion `nraACePzMRtaIsILAQXbP` and first guard
`Bvm7ChBat0Usgi4U20AKZ` remain preserved with their true source qualifications.
Current replacement AFTER `EfxEQtbYkqfnCraHRQnlW`: projects1,217,235raw/348,799gzip9,
**+46,623raw/+15,733gzip9**, within the unchanged budget. All13 workspace chunks and
shared payload remain byte-identical to BEFORE. RHF remains one package,
235files/1,676,510logical bytes, zero non-peer runtime edges; no dependency operation
occurred. Original paired schedule retains raw Cancel/Return, captured version1 and
one POST/three project reads; pre-submit stage calls change from1 to0 by design.
Native/render timing stays unpaired. Replacement build16.534s and measure65.846s
are diagnostics, not speed/RSS benefit claims. Prior native audit limits remain
0high/critical,1low/7moderate with empty detailed advisory payload despite summary;
exact RHF direct response empty. No new audit or security acceptance is inferred.

Two new source files redistribute the F04 form/error lifetime and metadata guard
responsibilities from the existing content hook/form/controller. For numerical
review, map those existing owners plus both new owners as one explicit cohort;
retain each old responsibility, all-source inclusion and protected absolute debt.
A cohort proposal never authorizes automatic baseline redistribution or weakened
per-file/global floors. Root alone can adopt exact comparable baseline bytes.

## Remaining inventory and debt

All18 templates remain accounted in the [inventory](t38-boundary-inventory.md).
Only F04 is migrated by this local trial; the other17 templates in F01–F03/F05–F12
are first-trial exclusions, **not final T38.4b exclusions or acceptance**. F09's one
actual form is child-task capture; its parent picker is separate non-form controls.

T38.5 selected testing/diagnostics and PR75's fixture-constant nit, T38.6
consolidation/strict-age and verify-error CI negative-policy proof, all previous
schema/tooling/dependency/native/product debts and full T38 acceptance remain
separate. User-omitted cross-document Cancel/Leave remains UNVERIFIED with possible
draft loss; the local beforeunload/navigation witnesses do not close that debt.
