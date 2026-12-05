# T38.4b task form ownership

Exactly three existing F05/F06 templates are **ACCEPTED** in
[PR81's final decision](https://github.com/Ljrr3045/rielia/pull/81#issuecomment-7434627141):
reviewed `f8bf8c3ef2137592398958a3a0692a023c3c2336`, merged
`0ae3b02e7d4ee66e665194b6b00ff57a5449cd52`, identical reviewed tree
`42b16d82f2431233df5f1c1f778facf8baf31de4`. Reviewed-head CI47494419381 and
exact-merge CI47496069467 each pass26/26. Native Kilo145597624858 (app2193792)
reports No Issues Found / Merge, with all eight earlier findings resolved in its
incremental review chain. No formal GitHub APPROVED is claimed; author/merge
actor Ljrr3045 used only the configured own-PR ownership exception.

RHF7.92.0 remains the sole field owner for task edit/quick capture in
`projects/task-forms.tsx` and status-column capture in `projects/task-board.tsx`.
The accepted worktree was removed through Orca after preserving evidence.
The dated local/review receipts below retain their original qualifications.
The next bounded [F07–F09 collaboration migration](t38-collaboration-forms.md)
does not accept full T38 or the six remaining F10–F12 templates.

## PR81 round2 empty-list action eligibility

At `5120517`, CI `47486919241` passes 26/26 (validate `145570581880`, app `15368`).
Native Kilo `145574099626` (app `2193792`) completes SUCCESS on December 5 at
06:51:55 UTC, with zero critical/warnings and one suggestion in COMMENTED
review `6201179335`, “Address before merge.” This is completed feedback, not
approval or acceptance. The prior seven threads are resolved. CI artifact `15918862573`
contains 17 reports / 3,510,159 bytes: fifteen raw matches to the released local
packet, two web files with 29 positive-only counter slots across four owners,
exact maps/masks/summaries/manifests/normalized LCOV, cause UNVERIFIED.

[Suggestion4809619458](https://github.com/Ljrr3045/rielia/pull/81#discussion_r4809619458)
identifies an inert Create task action after Board → typed column → empty List.
The quick field required no retained open column and an eligible draft, while
both empty-list actions used only `canCapture`. One shared existing eligibility
predicate now controls the quick field and `TaskList.canCreate`, covering empty
and filtered-empty siblings together. Column raw state, status, ownership,
Return/Discard and command fences stay unchanged. No hook, copy, CSS, design,
dependency, backend, policy or wire changes occur.

Real composition controls reproduce all three retained-column failures before
the fix: empty, filtered-empty and one submitted variant with its distinct draft
predicate. Ordinary empty-list Create already focuses a mounted input. GREEN
passes all four and the complete existing composition suite, **45/45** in 8.206s;
no prior assertion is removed. Return restores exact raw/default/dirty/touched/error
state, original To do column/status/owner, actual focus and the same submitted
command; it sends no command. Discard restores the mounted quick field and usable
empty-list Create. Affected format/lint and web types pass. One final web build
passes in 15.510s, build `GA-vggxS14DI5dqwsBJjj`.

Bounded Orca native evidence uses that build at 1440 × 1000 EN and 390 × 844 ES.
Desktop empty and filtered-empty lists hide Create while retaining recovery;
mobile filtered-empty retains Clear filters without an inert Create. Both Return
actions restore exact raw title, To do column/status and actual focus. Discard
restores a mounted quick field; the restored Create actions focus it. Ordinary
desktop empty-list Create also focuses the mounted input. Mobile touch/coarse
pointer emulation and Tab/Shift+Tab pass; no page overflow is observed. Three
screenshots are inspected. The finite gateway records **zero POSTs**. The task tab,
gateway and Next child are stopped before measurement. These finite APIs and
emulation do not prove persistence, physical devices, AT/WCAG, provider, authority
or provenance conformity; earlier native evidence retains its source limits.

The projects JS union is 1,227,335 raw / 351,669 gzip9 bytes, +12/+8 against the
prior corrected build. Workspaces 887,100/268,232 and shared 800,279/246,334 remain
exact. The existing Node 24.22.1 HTML/client-reference union and gzip9 method is
unchanged; no browser performance benefit is claimed.

Evidence lives only in ignored `apps/web/coverage/t38-task-forms/review-fix-round2`.
The effective SOL xhigh, `auto_review`/`on-request`/`workspace-write`, strict
Node 24.22.1/pnpm 12.15.0 environment with CI/HUSKY unset is recorded. Final
382 source/test/tool inputs and 2,337 build files are bound before the single
canonical built measurement. At that freeze, all eight protected baseline files
remained untouched; the published predecessor was 54,519 bytes, SHA-256
`b1fb9ef108b95a7574d2cda9ba436047a55473c27639d6ad2b91e4784887fc0b`.
ONE canonical `pnpm unit:coverage -- --built --measure` passes **1,513 tests /
208 inputs** in 86.238s: API 384/62, web 1,031/101, contracts 79/29, prototype 19/16;
digest `3ade9a1a83fdd2aa455e4cfd731ee8ea9e257bdcdfb449d332bc0a182524ea0b`.
All **848 published-baseline individual/total ratio AND absolute-uncovered
comparisons**, **840 original predecessor comparisons** and **16 floors** pass.
Inventories, both task owners, zero-unit witnesses, manifests and full report
identities remain protected; no owner/cohort move, omission or waiver occurs.
Root independently verifies all comparisons, 306 manifest bindings (including
the generated compiler witness), frozen inputs/build and the source/test diff,
then adopts only the exact 54,519-byte web candidate, SHA-256
`809d20d00fd8ad9f488d6e5e0c3fb7c73372a5e071d6538b547aa8946742ccf7`.
The `pr81-round2-adoption` archive preserves that decision and exact evidence.
The other seven protected files and all dependency graphs remain exact.

After root's explicit release, ONE normal `pnpm unit:coverage -- --built` passes
**1,513/208** in 85.669s with the same digest and all gates. ONE official
infrastructure run passes **55/55** in 8.029s. ONE local `pnpm unit:artifacts`
package passes allowlist/schema/path/sanitization/2 MiB file/10 MiB total guards:
**17 reports / 3,510,589 bytes**, without upload. All 17 reports match the frozen
measure byte-for-byte, including maps, masks, summaries, manifests and LCOV;
there are no counter variations in this replay and no numerical waiver.
Production, tests, build and graphs remain frozen. Handoff hashes/assets/local
file links and diff checks pass; Markdown remains outside the adopted formatting
rollout. No full check, build/native, PG/Docker, audit or install replay occurs.
Changed-head publication, CI/review, thread disposition and acceptance remain
root-owned; `5120517` CI/Kilo is historical for the resulting corrective commit.

Full T38, eleven F07–F12 templates, named testing/toolchain/dependency/provenance/
provider/product debts, T38.6 Node20 action metadata and user-omitted cross-document
Cancel/Leave remain open. No prior qualified evidence becomes new-head acceptance.

## PR81 round1 corrective batch

Kilo145541289202 completes as a successful job at `e8aa923`, reporting one critical,
four warnings and two suggestions with “Address before merge”; COMMENTED is not
APPROVED. Root independently triaged all seven and returned PR81 to Draft. Only
root controls thread disposition, publication, review and acceptance. The prior
CI47476363471 passes26/26 and its frozen17 reports/3,493,483bytes remain qualified
to that head: fifteen raw matches, two web files with eleven positive-only hit
variations, exact maps/masks/summaries/manifests/normalized LCOV, cause UNVERIFIED.

| Finding | Root cause and correction | Behavior witness |
| --- | --- | --- |
| C1 `4809095947` | Confirmation replaced the draft without arming its staged identity; subsequent Save omitted the acknowledged child version. Explicit reviewed confirmation now stages atomically after publication, advances only version metadata, fences captured draft/warning and retains the acknowledgement for the same closing status. | Actual edit → warning → confirmation succeeds; lost response retries exact body/key/version; changed child set requires fresh confirmation; re-stage retains reviewed versions; changed status drops acknowledgement; reentrant submit/selection/successor and move parity pass. |
| W1 `4809095950` | Masked null projections were treated as pristine. Retirement now requires verified controller authority, no active/submitted/retry intent and RHF pristine state. | Typed and submitted edit → held verification → Close → same-session Return/Discard preserves raw/default/dirty/touched/error state; terminal logout erases it and stale callbacks cannot affect a fresh editor. |
| W2 `4809095954` | Retained column visibility was not selection scoped. Visible capture and Cancel now belong to the selected owner. | Real p/q boards have no phantom destination field/Cancel; stale origin/destination callbacks preserve original raw and submitted command; Return restores original column and focus. |
| W3 `4809095955` | Unpublished pristine registration blocked replacement without recovery. Verified target/layout transitions may retire only proven pristine ownership; destination defaults/status come from its own context. | Empty required-error submit p → q accepts typing/submit with q Done status; pristine edit transition works; a typed origin retains Return. |
| W4 `4809095958` | Capture Return focused a missing ref, including the submitted same-project path. Navigation restores the retained surface/status before queued, fenced focus. | Actual quick → Board → Return and column → List → Return, with and without submitted commands, keep raw state and stage no command; replaced-owner callbacks cannot steal successor focus. |
| S1 `4809095962` | Retained edit resume omitted the existing archived-task condition. Resume now requires `archivedAt === null`. | External archive refresh disables Return; no resumed modal/POST; discard remains available. |
| S2 `4809095963` | Header eligibility omitted active fieldless task intent while handlers rejected it. Existing project-action disabled state now includes that intent; pristine disclosure remains inactive and can retire safely on opening an action. | Actual Settings/Access/Archive disable for retained edit/quick/column intent and recover after discard; all three actions and Create project open from pristine column disclosure. |

The initial146 affected controller/real-hook/ProjectsView composition cases pass.
After the submitted-Return correction, all77 hook/composition cases pass; unchanged
controller evidence remains qualified. Earlier cases/assertions are preserved. The original finding regressions are RED before fixes;
C1's corrected control name reaches the real confirmation and reproduces one POST
instead of two. Additional negative paths are GREEN on the corrected source.
Formatting, affected lint and web types pass; the initial web build passes in19.742s, build `cvT77fKbTNUnC6ldOoiv7`.
A second necessary build for the changed submitted-Return seam passes in15.731s,
build `gPXmsDN0oiOPqTg6GS_qa`; subsequent formatting leaves production bytes exact. No package, lock, runner, backend, visual,
copy, CSS or interaction-contract change occurs.

Before measure1, build `cvT77fKbTNUnC6ldOoiv7` Orca checks pass at1440×1000 EN and390×844 ES with
coarse-pointer/touch emulation: acknowledged close, retained edit Close/Return and
actions recovery; p/q column isolation/Return, both layout Returns, empty-submit
pristine p → q Done typing/submit, keyboard Tab/Shift+Tab and no page overflow.
Exactly three deliberate HTTP POSTs are recorded (initial close, acknowledged close,
q capture); Return sends none. Screenshots are inspected. The native tab stays
`visibilityState=hidden`, so focus does not enter held verification; that claim
belongs to real composition, not native evidence. Finite APIs do not prove real
persistence/device/AT/provider/authority/provenance. Unrelated task-planning and
collaboration sections are unavailable in the fixture; queued-successor races stay
composition-only. Cross-document Cancel/Leave is not retested. Task tabs/servers stop.

Final projects JS union is1,227,323raw/351,661gzip9bytes: +1,710/+481 versus the prior
qualified build. Workspaces887,100/268,232 and shared800,279/246,334 stay exact.
Same Node24.22.1 HTML/client-reference JS union and gzip9 method; no browser
performance benefit is claimed. New evidence lives only in ignored
`apps/web/coverage/t38-task-forms/review-fix`, with exact bindings and MANIFEST;
previous packets and external root archives remain immutable. The numerical gate
is root-only; root replaces only the accepted54,516-byte baseline/SHA `c51eca61…`
with the exact54,519-byte `b1fb9ef1…` candidate. Seven other protected baselines/graphs
and original floors stay exact.

Measure1 passes1,501 tests/208 inputs in86.066s, but only845/848 current
comparisons: content-form statements/branches and task-field-owner absolute
uncovered branches regress. All840 original predecessor comparisons and16 floors
pass. Its complete reports/candidate/bindings remain frozen in `review-fix/measure1`;
no baseline is adopted from that failed comparison. A real-control RED proves the
submitted same-project layout Return defect. One shared Return predicate now
restores layout for both submitted and fieldless capture, with six additional
meaningful cases: both submitted layouts, stale warning refusal, real move controls,
masked pristine project actions and guarded owner replacement/rollback. No threshold
or source-selection change occurs.

The changed-build native smoke covers only the affected submitted Return seam:
1440 EN quick → Board → Return and390 ES column → List → Return restore exact raw
values and actual focus, with two deliberate POSTs and no Return POST. An initial
finite p filtered-total inconsistency is preserved, then corrected to use coherent
project totals/counts across status pages; production is unchanged by that fixture
correction. Prior critical-flow evidence remains source-qualified to unchanged
seams. Both native servers/tabs are stopped before the new measurement.

Measure2 passes1,507/208 in84.632s, with847/848 current comparisons: the content-form
absolute-uncovered branch count is45 versus44. One remaining pristine project-create
replacement witness and a closed-editor warning-confirmation case are added without
changing production/build/native inputs. Both pass; only the composition test changes.
All reports, source/test bindings and changed-input reasons stay preserved.

Final measure3 passes **1,509 tests/208 inputs** in85.143s: API384/62, web1,027/101,
contracts79/29, prototype19/16; digest
`0f4049e99eb73394caf2e339965048483192dce6d5aa3fb06158044f353eff80`.
All **848 current individual/total ratio AND absolute-uncovered comparisons**,
**840 original predecessor comparisons** and **16 original floors** pass. The exact
54,519-byte root-adopted candidate is `review-fix/measure3/web-candidate.json`, SHA-256
`b1fb9ef108b95a7574d2cda9ba436047a55473c27639d6ad2b91e4784887fc0b`.
Root independently adopts these bytes, replacing only the accepted54,516-byte
web baseline/SHA-256
`c51eca61ddc2f91173c17b0d9d07481347ed306e144688425a154d699f9f3aee`.
All eight tracked baseline/graph bytes were exact before root's numerical gate;
only the authorized web baseline changes, with the other seven exact after adoption. No new/moved owner, zero/type-only input,
source omission or aggregate waiver is concealed. Original web floors
L/S/F/B7544/7349/6550/6887 stay unchanged. Root separately verifies848 current,840
original comparisons and16 floors before its exact-byte adoption.

After root adoption/release, ONE normal `pnpm unit:coverage -- --built` passes
**1,509/208** in84.911s with the same digest and all numerical gates. ONE official
infrastructure run passes **55/55** in8.157s. ONE local `pnpm unit:artifacts` package
passes allowlist/schema/path/sanitization/2MiB-file/10MiB-total guards:
**17 reports/3,510,159bytes**, without upload. Fifteen reports are byte-exact to
measure3; web coverage/LCOV have eleven positive-only hit variations across
`use-project-interaction-effects.ts` (10) and `project-task-controller.ts` (1).
Metadata/maps, zero-positive masks, summaries/manifests and normalized LCOV are
exact; cause UNVERIFIED. No numerical gate is waived or report equality fabricated.
Production/tests/build/graphs stay frozen through these released gates.

The final complete unit run includes all154 affected controller/hook/composition
cases; source/test/build/graph bindings, 382 frozen inputs, failed comparisons,
negative witnesses and native limitations are recorded in `review-fix`. This is
corrective implementation/evidence, not thread resolution, formal approval or
acceptance. Changed-head publication/CI/Kilo and every deferred debt remain open.

The following implementation/adoption/native sections preserve the original
`3086f49`/`e8aa923` evidence and do not establish corrected-head acceptance.

## Scope and accepted context

This preserves T06/T07/T08/T10/T35, P01/P02/P04/P05/P08/P33,
US01/US02/US04/US05/US07/US08/US12, UX01/UX02/UX03/UX05/UX07/UX09/UX11 and
UXR01/UXR02/UXR04/UXR06. SOL owns logic, mixed TSX integration and tests;
appearance, copy, CSS, layout, permissions and wire contracts remain unchanged.
No resolver, package, transport, Query/SSE/DTO owner or backend policy is added.

[PR80](https://github.com/Ljrr3045/rielia/pull/80) F01–F03 and its bounded
runner/security corrections are ACCEPTED: reviewed
`9aa7b7ebb9753949525d58bba3b250e8301de7df`, merged
`49a0d107076af6c59e2c6c853391257cde3d0c7c`; final native Kilo145480651660 reports
no new issues after its valid suggestion was resolved. Reviewed-head CI47457719539
and exact-merge CI47459758526 pass26/26. No formal approval is fabricated; dated
pre-acceptance source evidence remains historical. F04 is accepted through PR76/77.

## Ownership and recovery

| Owner | Responsibility |
| --- | --- |
| `use-task-form-owner.ts` | Separate hoisted RHF stores for edit, quick and column capture; raw/default/dirty/touched/error state; guarded field, blur, validation, rebase and retirement ports. |
| `task-form-intent.ts` | Fieldless workspace/project/task/version or capture surface/status identity, generation and original execution lifetime. |
| `project-task-controller.ts` | Intent/lifetime registration, authority/navigation, exact submitted commands, keys, captured versions and pending/unknown/conflict recovery. |
| Content forms, effects and existing components | Explicit intents and ref/event composition; no writable task/capture mirror or command-to-field hydration. |

Only deliberate valid submit stages a command. Fresh edit takes canonical defaults
once; explicit reviewed rebase advances version metadata while keeping local raw
fields/defaults. Trimming, enums, date parsing, assignee rules and transport bodies
are preserved. Temporary same-session verification masks fields; terminal logout,
identity/workspace/project/access/expiry retirement resets values, defaults, errors
and touched state. Epoch, generation, receipt and selection fences deny old field,
reset, submit, rebase and focus callbacks. F04 keeps its independent registration.

The final native smoke reproduced a cross-project capture Return defect with real
controls. During navigation/verification, masked published intent/command state
made layout cleanup treat a retained capture as pristine and erase its RHF store.
The correction allows pristine retirement only for a verified matching selected
owner. Return also restores the original capture surface/column/status from its
fieldless metadata instead of retaining the destination's list view. No callback
fence is loosened and no submitted command supplies editable values.

## Validation and numerical gate

- One original `pnpm check` passes in132.346s. Later bounded focus/ref corrections
  have affected checks and a qualified refreshed build; no aggregate replay occurs.
- The latest two production seams and one composition file change after the first
  adoption. All224 affected form/controller/navigation/recovery regressions pass
  in35.105s. The faithful two-project fixture's14 composition cases pass, and the
  added pristine quick validation/layout lifecycle plus three Return cases pass4/4.
  All prior cases/assertions remain; obsolete command-mirror assertions now observe
  fieldless intent/RHF fields while retaining submitted body/version assertions.
- A faithful-fixture RED restores the original cleanup and demonstrates invalid
  retained ownership; exact fixed bytes are restored afterwards. Current affected
  formatting/lint/types pass. ONE necessary web build passes in17.200s:
  `TwI2tIp2NP3OZWLAr_RqI`.
- Measure5 passes1,477/208 but847/848 current comparisons: the verified pristine
  quick validation → board lifecycle lacked a witness. That real control case
  verifies required-error/touched retirement and clean independent column defaults.
  Only the test changes afterwards; production/build/native evidence stays frozen.
- Final measure6 passes **1,478 tests /208 inputs** in80.680s: API384/62,
  web996/101, contracts79/29, prototype19/16. Count digest:
  `194ccd0dafec9742c02d5da6087650a9bcf83f10c821d3d53e50936a0373cb4b`.
  All **848 current per-file/total ratio AND absolute-uncovered comparisons**,
  **840 original predecessor comparisons** and **16 floors** pass individually.
  No waiver/source omission; the two adopted owners and all type-only zero-unit
  inputs remain protected/reconciled.

Root independently verifies the raw summaries/comparison cohorts and adopts the
54,516-byte measure6 candidate:
`apps/web/coverage/t38-task-forms/measure6/web-candidate.json`, SHA-256
`c51eca61ddc2f91173c17b0d9d07481347ed306e144688425a154d699f9f3aee`.
It replaces the previous54,516-byte root-adopted baseline/SHA-256
`c2fa63e44490d9d8eba01a4f89fb1f4df0e2f9f1e5d6d8f4a397c7098a949085`;
both root adoption archives preserve exact before/after bytes and evidence.
Seven other baselines and all dependency graphs remain exact; floors
L/S/F/B7544/7349/6550/6887 stay unchanged. Only root writes the baseline.

After root adoption, ONE normal `pnpm unit:coverage -- --built` passes1,478/208
in81.662s with the same digest. ONE official infrastructure suite passes55/55 in
8.125s. ONE local artifact package passes exact allowlist/sanitization/2MiB-file/
10MiB-total checks:17files/3,493,483bytes, no upload and exact replay equality.
Fifteen reports equal measure6 bytes; web raw counters/LCOV have29 positive-only
slots across `project-forms.tsx` (2), `use-project-form-owner.ts` (9),
`project-editor-intent.ts` (9) and `project-task-controller.ts` (9).
Maps/metadata, zero/positive masks, summaries, manifests and normalized LCOV are
exact. Cause UNVERIFIED; raw equality is not claimed. No numerical gate is waived.
Historical measures1–5, first adoption/delivery, sandbox failure, native blocker
and the prior receipt snapshot remain preserved separately. Their dated limits
are not replaced by claims about this final source revision.

## Native parity, costs and limits

The final build is smoked before the final measure in Orca's embedded browser:
1440×1000 desktop EN and390×844 mobile ES, including touch-capable viewport
emulation. Actual column submit400 → sidebar/drawer project switch → Return
restores project p, board/todo, the original raw value and actual input focus.
Cancel removes the capture and focuses the todo heading at both widths; no page
overflow is observed. Mobile Tab reaches Create and Shift+Tab returns to the field.
The finite gateway records exactly two deliberate POSTs with trimmed title/todo;
Return sends none. Screenshots are inspected and raw DOM/action evidence retained.

Both projects' assignee/planning/sprint and per-column responses are contract-valid
for this smoke; the earlier limited fixtures/failed attempts remain separate.
No native queued-successor timing is forced through settled CLI actions. Real
composition covers browser Back during held Return, discard/new owner and late
response denial without successor clearing or focus theft. Earlier real-hook and
composition evidence retains validation, pending disablement, original key/body/
version retries, explicit conflict review/rebase, masking/terminal erasure, paging,
late callbacks and confirmed-write/read-refresh-failure distinction.

The final route JS union is1,225,613raw/351,180gzip9bytes for projects:
+262raw/+66gzip9 versus measure4's build, or+8,172raw/+1,960gzip9 versus the
source-qualified accepted PR80 receipt. Workspaces887,100/268,232 and
shared800,279/246,334 remain exact. Method: Node24.22.1 `node:zlib` gzip9 over
HTML/client-reference JS union. No paired browser performance benefit is claimed.

The ignored `apps/web/coverage/t38-task-forms` packets contain exact reports,
candidates, comparisons, frozen bindings and MANIFESTs. SOL xhigh,
`auto_review`/`on-request`/`workspace-write`, Node24.22.1/pnpm12.15.0, strict release
age/verify-before-run/concurrency and CI/HUSKY unset are recorded. The initial
pnpm runtime probe bootstrapped dependencies before strict rebinding; frozen
root/unit/OpenAPI installs and the sandbox failure are qualified in those receipts.
No package/lock/global skill/config/credential change or additional install occurs.
Task-created tabs, Next and finite gateways are stopped before measurement.

Simulated APIs do not prove real persistence, physical devices, AT/WCAG, provider,
authority or provenance conformity. F07–F12's **eleven templates**, full T38,
original product tickets, PR75/PR79 testing debt, lower dependencies, T38.6 Node20
metadata/action pins and native/provider/authority/provenance debts remain OPEN.
Non-form controls are outside the finite form inventory. User-omitted
cross-document Cancel/Leave remains UNVERIFIED draft-loss debt and is not retested.
