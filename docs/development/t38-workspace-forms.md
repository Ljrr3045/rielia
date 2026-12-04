# T38.4b workspace form ownership

## Scope and delivery state

The [current security receipt](unit-coverage.md#2026-12-04-pr80-cross-spawn-711--adopted-and-validated)
records CI47441954092 at `2938de6`: standard, 1,425/206 normal coverage, all 52
infrastructure cases, PostgreSQL and Docker pass, then the new cross-spawn high
advisory fails root audit; later tooling audits are skipped. Capacity passes CI,
with its prior runtime cause still UNVERIFIED. The bounded root/unit override and
lock patch to exact 7.1.1 now passes strict frozen installs, registry/tarball/closure
verification and three high-threshold audits. Root retains 1 low/8 moderate and
unit 6 moderate findings; OpenAPI reports none and stays unchanged. Four
metadata-only baseline substitutions are adopted by root; four historical
baselines, app/tests/build and prior evidence remain exact. One released normal
built run passes 1,425/206 and 840 contexts/16 floors in 70.767s; the ephemeral
compiler witness binding is confirmed. One 17-report local package passes without
upload. Relative to prior CI, 11 raw reports match, four manifests change only
toolsLock, and two web reports retain 34 positive-only slots with exact maps/masks/
summaries/normalized LCOV, cause UNVERIFIED. No numerical waiver or complete
changed-head CI/feature acceptance is claimed. Existing
form/template/testing/native/provider and Cancel/Leave debts remain open.

Published as [Draft PR80](https://github.com/Ljrr3045/rielia/pull/80), with
implementation commit `c433269f941228120ac7de02e6694bbe6d771135`. Final-head CI,
native Kilo review and coordinator acceptance remain pending.

PR80's first CI at `94ca050bfde56308cf5f79871b0ed51ec31e6648` passed the
standard check but failed the web NYC child deadline; its web report and
all-scope completion are missing. The bounded investigation below does not
establish a correction or CI acceptance. PR80 remains Draft without Kilo review.
Root subsequently expands this draft with the separately released
[T38.5/T38.6 capacity correction](unit-coverage.md#2026-12-04-pr80-web-capacity--current-deadline-policy);
the F01–F03 app, application tests and frozen build remain unchanged.

The coordinator released F01 create workspace, F02 invite member and F03 register
autonomous agent from accepted PR79 merge `471e80751aa221f3fce33e209db315bed0dc1026`.
This is bounded T38.4b/A38.4 implementation supporting existing T05/T07/T35,
P01/P02/P33/P38 and US01/US02/US03/US24/US25. Existing UXR01/UXR03 and
UX01/UX05/UX07/UX09/UX11 composition and bilingual presentation remain.
Full original tickets and full T38 are not accepted by this batch.

Implementation and measurement are complete. Root adopted only the exact web
numerical candidate on 2026-12-04; this is neither feature nor full T38 acceptance.
Final normal all-scope coverage, infrastructure and local packaging are complete. Root retains publication, Draft/Ready, current-head CI/Kilo,
review threads, merge and acceptance. The worker does not write baseline files.

F04 and RHF 7.92.0 are already accepted through PR76/PR77. The original forms
batch uses the existing package without a resolver, direct web Zod, generated transport,
backend policy, runner or dependency change. Node24.22.1/pnpm12.15.0/React19.3.1/
Next16.4.6/TS6.0.3 and all three installation graphs remain fixed.

## Owners and lifetime

| Responsibility | Owner and contract |
| --- | --- |
| Editable workspace name, recipient/role, agent name/role/custodian | Three RHF stores in [use-workspace-forms.ts](../../apps/web/src/app/workspaces/use-workspace-forms.ts), hoisted above the actual conditional form mounts. RHF alone owns raw values, defaults, dirty/touched fields and field errors. No reactive DTO `values` or per-keystroke command snapshot. |
| Last edited intent and callback boundary | [workspace-form-intent.ts](../../apps/web/src/lib/workspace-form-intent.ts) retains only type/scope and a fieldless receipt. Edits, accepted commands, selection/verification, discard, registration and retirement fence obsolete callbacks. |
| Accepted command and unknown recovery | [workspace-controller.ts](../../apps/web/src/lib/workspace-controller.ts) checks current verified lifetime/context/authority before one immutable capture. Explicit retry preserves the original command/body/target/key; no field reset, read or refetch submits a write. |
| Canonical DTOs | The accepted workspace Query owner remains the sole server-data owner. No form field is rebound to refreshed DTOs. |
| Presentation and non-form actions | Existing forms, ES/EN copy, classes, semantic markup and ARIA remain. Required-field errors use RHF; manual validation retains focus and native email validity keeps browser focus behavior. Chooser, invitation accept/revoke, member/agent management, confirmation focus and link handling keep their owners. A typed fieldless intent projection preserves their existing absent-versus-other-editor reset semantics. |

All three editors can coexist. Editing one changes the last intent without
resetting another mounted editor. A closed native create disclosure retains its
fields. Before verification, selection or the read-error composition remounts the forms,
only the last editor is retained, matching the previous single staged-command
remount contract;
other fields/defaults/errors/dirty/touched state are erased. A scoped retained
intent blocks commands in another workspace and restores only in its original
scope. Lifecycle ports contain metadata and guard methods only; the RHF owner
never retains the full workspace DTO snapshot. No new modal, opening or reset
interaction is introduced.

Temporary failed verification masks private fields and feedback while retaining
the matching editor. Verified same-session recovery restores raw fields and RHF
state before the original captured expiry. Renewal cannot extend that expiry.
Logout, disabled identity, replacement session/account, actual expiry, terminal
401/403, current administrative permission loss, explicit allowed discard,
confirmed success and cleanup erase retained fields/defaults/errors/dirty/touched
and private refs. Pending discard cannot erase a submitted operation. Old field,
submit and discard callbacks cannot act in a replacement intent/context/lifetime.

Names and email are trimmed only at submit; RHF retains raw input for a rejected
operation. Empty required fields, member role and empty custodian defaults, native
email validity and existing public response validation remain. The backend keeps
canonical input/permission policy. Confirmed writes stay confirmed when subsequent
reads fail; those reads cannot recreate a command or key.

## Verification and bounded costs

The [behavioral regressions](../../apps/web/test/unit/workspace-forms.test.mjs)
exercise real RHF, components, hooks, controller, Query and transports against
finite HTTP/browser answers. They cover repeated/pristine and empty submits,
raw/trimmed input, field errors/focus, roles/custodian, pending/unknown exact
retry, cancellation/late confirmation, masking/restore/original expiry,
terminal erasure including defaults, scoped mismatch, stale callbacks, coexistence,
disclosure/unmount, ES/EN, confirmation focus and non-form selection parity.
Existing meaningful workspace suites are preserved. JSDOM is neither native
layout/device/AT nor real persistence/authorization acceptance.

The ignored `apps/web/coverage/t38-workspace-forms/` packet retains command/check
receipts, failures, runtime profile, source/test/graph/baseline hashes, candidate
comparisons and a final manifest. Runtime verification records the fresh frontend
cwd and explicit local frontend-design/impeccable/ui-ux-pro-max SKILL.md paths;
no third-party skill launcher/setup, global config change or helper worker ran.

Strict frozen root/unit/OpenAPI installations use minimum age1440, strict age,
verify-deps error and workspace concurrency1, with CI/HUSKY unset and native Git
ahead of git-ai. The first sandboxed root install failed registry DNS; the
explicitly authorized network install succeeded. An initial focused JSX setup
failure, a stopped fixture run, a real masked-verification defect and corrected
fixture expectations remain preserved, source-qualified failures.

One standard `pnpm check` passed in 134.162s. Later source corrections repeated
only affected focused/lint/type/build evidence; no second aggregate check or
unaffected backend/PG/Docker/audit replay. Root separately released the final
official unit infrastructure check below. The final focused run passes
112 cases, including 30 new form regressions. Final web build/type compilation
passes in 16.250s; its build ID and exact input/static hashes are sealed in the
packet. The final affected web measure passes 943 tests / 99 inputs in 60.641s.
Root applied the exact numerical adoption and released final local checks;
publication/current-head CI/review/acceptance remain coordinator gates.

| Preserved receipt | Actual result and qualification |
| --- | --- |
| First full built measure | 1,421 tests / 206 inputs, 81.621s; 826/832 original ratio-and-uncovered contexts. Six misses remain historical and unaccepted. All 17 reports and the 53,332-byte candidate `7c5230231456c59c7b41b40c48d62e3e76ea894c072bf4de1cba719af7532f9c` are preserved as measure1. |
| Additional public witnesses | Actual WorkspaceView composition, blocked/wrong-kind dispatch and reentrant scope change after capture cover previously unexecuted boundaries. No existing test is removed or reordered. |
| Focus correction | Installed RHF's `setFocus` schedules a timer; controlled invalid submit → discard → newer focus choice reproduces stale focus, red 0/1. The final owner uses neither queued nor immediate error autofocus: it preserves the original manual-validation focus, while native email validity retains browser behavior. The current regression passes. Intermediate autofocus receipts remain source-qualified. |
| Corrective full attempt | 66.291s; API passes 384/62, then the added real-view test fails to load in the Node mirror because Next Link needs its `.js` extension. Original failed scratch, six private logs and partial reports remain. The established real-Next-Link extension seam from existing view tests fixes only the new test; no production resolver/runner change. |
| Affected web measure | 942/99 in 55.200s, preserved before the paging correction. Its missing non-web statuses are intentional. Non-web source/tests/providers/graphs remain unchanged and their successful captured receipts are reusable; no single complete current four-scope run is claimed. |
| Read-error lifetime correction | A real-view failed-members-page witness reproduces non-last create text surviving the error remount, red 0/1. The controller now retains only the last editor before that composition, just as before verification/selection. All 112 affected cases pass afterwards. |

Only the demonstrated corrections invalidate subsequent affected evidence. All
failed/setup/partial receipts remain qualified; no candidate is adopted by local
measurement. Root alone may change the exact web baseline and release the final
normal gated run, infrastructure and packaging. Original retained-cohort ratios
AND absolute uncovered counts, all 16 original floors and every affected/new
owner are compared against accepted PR79's 1,395 tests/204 inputs/17 payloads.
No source omissions, weaker floors, or runner/output/timeout/selection changes.

## Final normal local gates

After root's exact adoption, **one normal `pnpm unit:coverage -- --built`** passes
**1,425 tests / 206 inputs** in **74.292s**, using frozen build
`MhZWFVio3F4u_HxJ83UPW` without rebuild. Real normal status is complete for all
four scopes: API 384/62, web 943/99, contracts 79/29, prototype 19/16. All **840 current
numerical contexts / 16 original floors** pass; the 832 prior comparisons remain
protected. Deterministic count digest:
`e8da1d03b4429a11110ec13568ded33b2c67b38f4117cc1680943511313885ff`.

Fourteen of seventeen normal outputs equal the captured proposal bytes. The
status intentionally differs from the earlier web-only status. Web JSON/LCOV
have **34 strictly positive hit differences across four unrelated project
owners**, with exact maps, zero/nonzero masks, summaries, manifests and all four
positive-normalized LCOV reports. Their cause remains **UNVERIFIED**. No repeat
run attempts to force equality; no raw web byte-equivalence claim.

**One official `pnpm test:unit-infrastructure` passes 46/46** in 8.323s.
**One `pnpm unit:artifacts` passes local sanitized packaging only**: 17 payloads /
**3,431,544 bytes**, largest **1,912,114 bytes**, within existing 2MiB/file and 10MiB
total bounds. Every packaged byte equals the real normal report; all four scopes
are complete. **No upload**. The normal payload set, exact comparisons, command
receipts and preserved earlier failures remain in the ignored packet. Final
source/test/build bindings, seven other baselines and six graphs stay exact.

## PR80 child deadline investigation

CI47432839088 / validate145390456632 passed `pnpm check`. API completed 384/62;
the web reporter completed all 943 tests / 34 selected files with no failed,
cancelled or skipped tests at 105,753ms. Its NYC child reached 110,033ms against
the existing 110,000ms guard and received SIGKILL. Web scope time was
113,849/120,000ms and total time 136,141/480,000ms. This is a child deadline
failure; the time after reporter completion is not yet attributed to reporting
or cleanup. Linux/local CPU cause remains UNVERIFIED. The failed report/status
receipts and earlier successful local normal run retain their distinct status.

The ignored `apps/web/coverage/t38-workspace-forms-ci/` packet records a bounded
30-case profile using the existing source seam and a private copy of the retained
instrumented mirror. Three stale diagnostic emitted modules were refreshed from
unchanged current source; no application rebuild or maintained runner change.
The original fixture passes 30/30 in 2.545s at the source seam, and its
instrumented diagnostic command takes 5.127s with 1,702.736ms summed test time.
The source and instrumented profiles each record 2,397 computed-style calls,
taking approximately 5ms. Existing unmount timer/listener assertions pass;
process-exit resource observations contain pipes and no timer. These bounded
observations do not prove the absence of every lifecycle leak.

An ignored candidate resolves each current label, then retains the visible
role/name check inside its semantic form. All 30 cases pass without changing
their names, bodies, assertions or remount lookup behavior. In the same local
environment it records 1,947 computed-style calls and 1,668.244ms summed test
time (34.492ms, approximately 2%, lower in this pair); its diagnostic command
takes 4.870s. This pair does not demonstrate a material capacity correction or
predict Linux timing. The maintained fixture remains unchanged. Production,
build, runner, all eight baselines and dependency graphs remain frozen; no new
canonical measure, CI retry or publication occurred. Further diagnosis of the
actual CI child capacity remains a coordinator decision, with the existing
deadline and complete test/coverage requirements intact.

The coordinator authorizes one new CI execution on the documentation checkpoint
with production, tests, runner, dependencies, all eight baselines and budgets
unchanged. This tests whether the observed timing repeats; it does not establish
a root cause or accept the failed run. A second timeout requires an explicit
capacity decision instead of further blind retries. Kilo remains deferred until
complete current-head CI passes.

## Current bounded web capacity correction

The later confirmation CI47437709687 at `c1c9fbfd` also passes the standard
check and API384/62. All 943 web cases finish without failure/cancellation/skip
at reporter110,078ms, but the NYC child is killed after its 110,000ms deadline
at 114,185ms; web scope118,190ms is still below the former outer limit. This
second failure stays preserved separately from the first and from successful
local evidence. Finalization, scheduling/cleanup and Linux/CPU cause remain
UNVERIFIED; the ignored query experiment remains unadopted.

Root now ratifies **220s only for the web:tests child** and **240s only for the
parent web scope**. Other children stay 110s and other scopes 120s; the absolute
budget is the fixed selected sum, at most 600s for all four or 240s for web alone.
Startup/build and finalization retain first/last ownership. Ordered selection
identity and phase-specific metadata validation reject forged budget combinations;
progress/events cannot renew time. Five-second individual defaults and explicit
overrides, isolation/concurrency, process-tree cleanup, numerical/output/progress/
artifact bounds and the CI job cap remain. The
[unit receipt](unit-coverage.md#2026-12-04-pr80-web-capacity--current-deadline-policy)
records six new witnesses, retained 46, focused 24/24 and the official 51/52 fixture
dependency omission followed by its isolated 1/1 correction, without a second
aggregate infrastructure replay. The separate ignored
`apps/web/coverage/t38-workspace-forms-budget/` packet preserves all receipts and
frozen app/test/build/graph/baseline bindings. One real normal built run passes
1,425/206 and 840 contexts/16 floors in 72.701s. One local package passes with
17 exact payloads/3,431,544 bytes and no upload. Fifteen prior payloads match bytes;
the two web reports retain exact maps/masks/summaries/manifests/normalized LCOV
with 34 positive-only differences, cause UNVERIFIED. This is a bounded capacity increase,
not a root-cause repair, faster-code claim or full T38 acceptance.

## Exact root numerical adoption

Root adopted the **53,336-byte** web candidate, SHA-256
`2a4999043b891f9a3e1fd5c5011e7d8306f15c35fdfa652552c744b01966fa0c`.
It preserves the original web floors L/S/F/B **7544/7349/6550/6887**; all eight
tracked baselines were untouched at the proposal gate. Root changes only the
web baseline; seven other baselines and six graph inputs remain exact. Every
original
**832/832** ratio AND absolute-uncovered comparison and **16/16** floors passes.
All 43 original web test/helper inputs are hash-exact, with one added test file;
all original tests in the other scopes remain hash-exact. Source inputs grow
204→206 (web 97→99); none is omitted. Covered web files grow 81/97→87/99.

The adoption gate used an **offline captured-report comparison union**, not a
single full run or packaged artifact. Its web measure is 943/99; the successful API 384/62
corrective-prefix receipt and first-full contracts 79/29 + prototype 19/16 receipts
have unchanged source/tests/providers/graphs and all 12 non-web report bytes are
exact to accepted PR79. That scoped status remains preserved unmodified, containing
only `web:complete`. Its source-bound accounting union is 1,425 tests / 206
inputs; the separate real normal run above establishes current all-scope completion.

The extraction cohort maps F01/F02/F03's local state/effects, screen command
bindings and controller editable snapshots into the same three presentations,
one RHF owner and one fieldless intent helper. Immutable commands stay in the
controller. The independent view/feedback/member/hook owners also pass their
original comparisons; cohort improvement does not replace any file comparison.
Exact per-file counts, source/test hashes and the responsibility map are in the
packet's `comparison.json`, `all-contexts.json` and `numerical-proposal.json`.

| Cohort metric | Accepted five owners | Current seven owners | Uncovered before → after |
| --- | ---: | ---: | ---: |
| Lines | 319/494 | 536/562 | 175 →26 |
| Statements | 357/557 | 596/639 | 200 →43 |
| Functions | 63/119 | 128/137 | 56 →9 |
| Branches | 288/488 | 493/582 | 200 →89 |

New RHF owner L45/45,S51/51,F14/14,B31/31; intent helper L21/21,S21/23,F10/10,B5/8.
The helper's two uncovered statements and three branches remain explicit owned
registration-replacement/obsolete-unregister/unregistered-receipt guard debt.
Retained source maps remain exact with zero lost covered counter slots. The 44
unrelated positive-only project counter differences retain UNVERIFIED cause;
no raw-byte equivalence or universal lifecycle proof is claimed for web.

Current build `MhZWFVio3F4u_HxJ83UPW` uses distinct HTML-script/client-reference JS
chunk unions: workspaces 887,100 raw /268,225 gzip9 bytes, projects 1,217,441 /
349,220, shared 800,279 /246,334. This is current-only cost accounting, not a
performance improvement or paired accepted pre-migration comparison. Existing
RHF remains 235 files/1,676,510 logical bytes, zero non-peer runtime dependencies.
No dependency installation or graph change occurred after the strict frozen setup.

The first built native page was checked at 1440×1000 EN and 390×844 ES using
finite browser HTTP answers. All three forms submitted trimmed bodies, retained
raw rejected values, and survived locale/viewport changes; native Enter opens the
create disclosure and operation feedback receives focus. Both observations show
three forms, 16px inputs and no horizontal page overflow. Full screenshots were
inspected. These are after-only predecessor-build receipts, not paired BEFORE,
persistence/security, physical touch/device, virtual-keyboard, screen-reader or
full accessibility acceptance. Intermediate error-autofocus evidence is historical;
the final source restores original manual focus. On the final build, native keyboard Enter
at 390px preserves the create/register
submit-button focus for manual required-field errors; malformed invitation email
uses native field focus and makes zero POSTs. Error text/ARIA and no page overflow
are observed. Owned temporary servers/tabs are settled after each schedule.

## Integration authority and remaining debt

PR79's bounded scope and PR78 integration repair are accepted: reviewed
`2e26eadd5e5af08261a3e3c1f6de293c43b4ac96`, merged
`471e80751aa221f3fce33e209db315bed0dc1026`; reviewed CI47403927074 and exact-merge
CI47409559962 passed 26/26, with all 17 payloads byte-identical. Native
Kilo145297393967 completed round2 with 0 critical/0 warnings/2 suggestions,
not zero issues or formal approval. Both threads were resolved with explicit
root-owned T38.5 testing debt before full T38 acceptance: instrument named
filesystem imports/tree readdir with a meaningful mutation witness; replace or
remove the redundant packaged substring assertion using malformed path-bearing
snapshot rejection. PR75's fixture-constant nit remains T38.5 debt. Original PR78
failed exact-merge attempts and dated pending receipts remain historical.

The finite inventory has 18 templates: accepted F04 plus this F01–F03 batch leave
14 templates temporarily excluded: F05 task2, F06 board1, F07 checklist2,
F08 comments2, F09 relations1, F10 discovery2, F11 sprint2 and F12 planning2.
These exclusions are temporary, not full T38.4b/T38 acceptance.

Remaining work includes T38.5 RTL/property/Playwright+axe evaluation and owned
test improvements; T38.6 strict-age/verify-error negative CI policy and final
inventory/costs; unresolved boundaries/provenance/current-authority debt; real
OAuth/staging/provider/device/AT/real-user acceptance; and user-omitted
cross-document Cancel/Leave, still UNVERIFIED with possible draft loss.
No credentials, deployment, all-app validation or full T38 acceptance is requested.
