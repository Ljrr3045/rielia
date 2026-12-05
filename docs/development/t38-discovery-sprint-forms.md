# T38.4b discovery and sprint form ownership

## Scope and session receipt

This released A38.4 batch covers six existing templates: F10 search and the
create-task project chooser, F11 planning settings and shared create/edit sprint,
and F12 estimate and participation. Acceptance requires RHF as the sole editable
field/default/dirty/touched/error owner, captured versions at open, exact submitted
command/retry snapshots, explicit rebase, and retained navigation/recovery/focus.
Canonical DTOs, submitted query/filters/URL, eligibility and backend policy keep
their existing owners. No styles, copy, layout, dependency, schema, wire, API,
permissions, prototype, source handoff, reporter or threshold change is authorized.

Traceability: T38.4b/A38.4 supports the existing T10 discovery and accepted T11
lifecycle, P09/US06, affected P05/P08/P10/P11 and US05/US12; UXR01/03 and
UX01/03/04/05/06/07/09/11 govern the affected search, sprint, keyboard, localization,
responsive, recovery and navigation behavior. Full T08/T10/US05, real product
acceptance, other T38 stages and universal device/accessibility conformity remain
excluded. The user-omitted cross-document Cancel/Leave case is not retested.

The predecessor [PR82 final bounded acceptance](https://github.com/Ljrr3045/rielia/pull/82#issuecomment-7439265040)
accepts F07–F09 at reviewed `bd6d4d259f5c68695510c9a5bca06d74431e5607`,
merged `6b9bb42b28525ad921c2a8d984091226ddbbc762`; its tree and qualified CI/raw
counter variation evidence remain source-qualified. This batch begins from that
clean `origin/dev` merge on `feat/t38-discovery-sprint-forms`.

Before implementation, native session `01a24687-e746-72d0-a89a-55637c8bc86a`
turn metadata verifies Codex `gpt-6.1-sol`, effort `xhigh`, cwd `apps/web`,
`approvals_reviewer=auto_review`, `approval_policy=on-request`, and
`sandbox_policy.type=workspace-write` over the entire assigned checkout.
The sole worker uses no delegates and changes no global configuration.

Root independently adopted the exact protected web baseline and released the
final local gates. Numerical adoption, normal coverage, infrastructure and local
artifact packaging are complete; the coherent local commit uses both actual Git
hooks. The complete batch is published in
[Draft PR83](https://github.com/Ljrr3045/rielia/pull/83), initially at `239371d`.
Root controls the final Draft batch, review and merge. Current-head CI, completed
native Kilo feedback and coordinator acceptance remain pending.

## Field and command owners

| Template                | Editable owner                                            | Preserved boundary                                                                                                                 |
| ----------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| F10 search              | Independent RHF query field in `task-discovery.tsx`       | Trim/no-op submit; external canonical query changes deliberately reset this draft; controller/URL/Query retain submitted selectors |
| F10 create-task chooser | Independent RHF project field in the same component file  | Current eligible-project fallback and guarded project navigation; no staging/write before the accepted task-capture intent         |
| F11 settings            | Mounted RHF store in `use-project-sprint-integration.ts`  | Raw mode/zone/scale, existing `parseSprintForm` conversion and project version captured at open                                    |
| F11 shared create/edit  | Same mounted store, reset only for the deliberate opening | Raw name/goal/local exclusive dates; original project/sprint versions; refreshed DTOs never hydrate fields                         |
| F12 estimate            | Same single active sprint form lifetime                   | Null/zero/retained off-scale distinction, task version and explicit reviewed rebase                                                |
| F12 participation       | Same single active sprint form lifetime                   | Backlog/target distinction, explicit target reads, captured source/task/target metadata and no-op eligibility                      |

The controller retains a fieldless `formCapture` and derives the public draft
guard from it until valid submit supplies a command. It retains no independently
writable form fields. Submitted command/retry snapshots stay immutable and keep
their original normalized body/key/versions through unknown outcomes. Explicit
rebase changes reviewed metadata without resetting raw RHF fields/defaults/errors.
The unchanged command-stage API remains available for explicit non-form reviews.
Start/close/preview/destination and filter/scope/archive controls remain non-forms.

Same-session verification masks private form projections while preserving memory
fields/errors. Terminal expiry/logout/replacement/access loss retires the fields.
Opening tokens and current authority fence obsolete field/submit/discard/retry
callbacks and queued error focus; same-event edits read current RHF values.
Actual parent navigation protection is checked before opening, including a parent
intent staged in the same event. No new product draft confirmation is added.

## Regression and standard evidence

The ignored `apps/web/coverage/t38-discovery-sprint-forms` packet retains raw
commands, costs, failures and identities. Four genuine RED→GREEN witnesses cover
an old callback altering/discarding a successor, a retained off-scale option lost
after refresh, explicit target-read recovery rebasing the wrong target metadata,
and logical focus return consumed while the canonical task projection was stale.
The last was found by native mobile participation: its exact write confirmed,
but focus ended on the task heading. The narrow repair waits for fresh reads;
it does not change confirmation or turn a failed reload into an unknown write.

The first complete affected suite passes700/700 in61.857s with all predecessor
assertions retained. After the native focus finding, the affected integration
suite passes85/85 in10.227s; three additional admission/obsolete-target witnesses
pass. They exercise public hooks/controllers and real form/ProjectsView composition,
with finite HTTP/browser boundaries, rather than source-text assertions.
Dirty/default/touched/error subscription, equal-to-default changes, same-event
opening/submission, verification, terminal clearing, unknown exact retry, conflict,
explicit rebase, eligibility, coexistence and guarded navigation remain covered.

One `pnpm check` passes formatting and23/24 quality cases, then stops because the
inherited Git-AI executable suppresses the Git trace expected by the unchanged
partial-staging fixture. The exact failed case passes with actual Git on a
command-scoped PATH; no source/tooling/global configuration changes are made.
The remaining check stages execute once serially and pass: lint, backend closure,
OpenAPI, smoke cleanup, identity/workspace/project logic, prototype, web integration,
all types/builds, production Next HTTP, MCP and smoke. The first build is
`mGkLVgqv3cZyU_qk9qf4T`. The genuine later focus repair requires only affected
format/lint, web types and one web build:16.072s, `_Cj9jhX-DaRqRpgHtzDrF`.
The aggregate command's failure and serial continuation remain distinct evidence.
Unchanged PostgreSQL/Docker/audits are not replayed; prior source-qualified
evidence and required new-head CI govern those unchanged layers.

## Released final local gates and remaining limits

Root independently verified the sealed proposal, every frozen source/build input,
all raw reports and all848 current/840 original comparisons/16 floors. Root alone
adopted web54,544 bytes/SHA256
`ba9b2ee674f7d1b0bbeb7ecc431fde97672385437c0e4d1a6d447a7945c130fb`;
the seven other protected files and floors remain exact. This worker did not edit
any protected baseline.

The one released normal built coverage run passes1,589/208 in98.440s with the
same digest as measure2. Existing infrastructure passes55/55 in8.006s. Local
artifact packaging passes in0.080s:17 reports/3,602,165 bytes, all byte-exact to
normal, with no upload. Fifteen of17 normal reports match measure2 byte-for-byte.
Web raw JSON/LCOV differ in29 strictly positive hit slots across four unchanged
owners: `project-forms.tsx`2, `use-project-form-owner.ts`9,
`project-editor-intent.ts`9 and `project-task-controller.ts`9. Summaries, source
maps, covered masks, manifests, status and hit-mask-normalized LCOV remain exact;
the counter-variation cause is UNVERIFIED. No repeated measurement or gate is
used to hide the variation. The final normal reconciliation verifies all395
filesystem inputs,2,584 build files, four raw scopes and adopted baseline bytes.

Final formatting, handoff integrity and whitespace checks accompany one coherent
local commit with verified pre-commit and commit-msg execution. The final ignored
packet preserves the original proposal seal and adds released-gate/commit evidence
under a separate final manifest. Task servers and tabs remain stopped.
Coordinator CI/Kilo/publication/merge still gate acceptance of these six templates.
Full T38 issue53 remains OPEN, including T38.5 RTL/property/browser+axe/diagnostic
evaluations; PR75 compiler-fixture and PR79 focused-testing debts; T38.6 strict-policy
negative proofs, final inventory/examples/cost/obsolete owners and Node20 action
metadata; lower dependency/provenance/current-authority/provider/native/product
debt. Original T08/T10/US05 sprint-filter debt and user-omitted cross-document
Cancel/Leave UNVERIFIED possible-draft-loss debt remain explicit. No SaaS,
telemetry, staging, credentials, deployment or other-ticket closure is included.

## Final native evidence and qualifications

Final build `_Cj9jhX-DaRqRpgHtzDrF` passes bounded Orca EN1440×1000 and
ES390×844 checks for all six forms and shared create/edit modes: local invalid
feedback/error focus, raw 400 retention, exact unknown retry, Stay/Discard,
confirmed action focus, null/zero estimates, explicit target/backlog versions,
search trim/no-op/external reset/no-results and guarded chooser-to-capture focus
without a write. Mobile reports touch5/coarse pointer and no horizontal overflow.
Eight final PNGs were inspected. All task tabs/gateway/Next children are stopped,
with process absence verified before measurement.

This is finite HTTP and touch emulation, not real persistence, physical-device,
AT, provider/current-authority or universal accessibility conformity. Native date
segment insertion did not populate dates; create dates used the native HTML
setter plus input/change events. No native date-picker/keyboard conformity is
claimed. Initial settings-opening timeouts and an early focus read remain
preserved; later settled-screen actions pass without a first-click guarantee.
The final fixture records14 HTTP POSTs across10 body/key groups. One unknown edit
has five identical body/key records across lost-response traffic and one explicit
application retry; the repeated network-transmission cause remains UNVERIFIED.
No application automatic-retry/count conclusion is inferred from that trace.
The user-omitted cross-document Cancel/Leave case is not retested.

## Preserved numerical proposal and rejected measurement

This section records the pre-adoption proposal. The released final-gate receipt
above supersedes its pending status without replacing either measurement.

The first canonical built measure passes1,585/208 in98.522s but is
**NOT ADOPTABLE**:839/848 current and832/840 original comparisons pass; all16 floors
pass. Its exact54,544-byte `0e990a1e…` candidate, raw reports and nine/eight misses
remain frozen. Four meaningful real-control witnesses cover measured gaps in
settings mode/zone blur, exclusive-date blur, inline blur/Cancel, actual pending
cancellation/exact retry, and unopened review actions. They pass4/4. Only
`sprint-integration.test.mjs` changes; production/build/graphs/config/baselines and
final native evidence remain exact. No RED is invented for these adoption checks.

The changed-input built measure passes **1,589 tests /208 maintained inputs** in
98.371s, web1,107/101, digest
`bf0e2eaf13e09d90072d9e79f35a6d08a978f21106ee8450cf6a4fd881388a92`.
Every owner and scope total passes both ratio AND absolute-uncovered comparisons:
**848/848 current,840/840 original,16/16 floors**. Original references are the
accepted PR80 `49a0d107076af6c59e2c6c853391257cde3d0c7c` gates, not pre-unit files.
All four raw scopes reconcile every owner and total; no source is added, omitted
or moved, and the four existing type-only inputs remain explicit. Twelve nonweb
reports are byte-exact to the accepted PR82 canonical measure.

The proposed and subsequently root-adopted candidate is **54,544 bytes**, SHA256
`ba9b2ee674f7d1b0bbeb7ecc431fde97672385437c0e4d1a6d447a7945c130fb`.
At proposal time web remained54,538 bytes/SHA256
`516dce1a13bdfbd1c8f816d7645bad98b34acf1ebe63d3ffaaacd65934588e5a`.
Only root adopted the exact candidate before releasing the normal gate. No
floor/report/provider/tooling change or aggregate waiver is used.

Frozen identities cover395 filesystem inputs (including API Prisma configuration
and the Node pin),208 maintained production inputs,69 canonical selected tests,
79 canonical test/helper inputs, seven graph inputs, four compiler configs/provider
identities and2,584 build files. The broader application/script test-path registry
has109 entries including the457-byte generated compiler fixture; the combined
registry has110 when the canonical mirror loader is included. These populations
are labeled separately. The existing compiler fixture is AST-decoded from the
unchanged generator and matches both measures and accepted PR82, SHA256
`72c8ec673105459a42fe0830381cc9d2e4e407729cac1b55ab68ec4029b3d599`;
its supplemental identity does not resolve PR75's compiler-fixture debt.
The sealed ignored packet binds comparisons, raw outcomes, identities and costs.
