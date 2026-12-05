# T38.4b task form ownership

Exactly three existing templates are implemented locally: F05 task edit and quick
capture in `projects/task-forms.tsx`, and F06 status-column capture in
`projects/task-board.tsx`. RHF7.92.0 owns their editable fields. Corrected local
verification is complete; root adopted the exact replacement numerical baseline
and the released normal gate/infrastructure/package pass. [Draft PR81](https://github.com/Ljrr3045/rielia/pull/81) is
open with implementation commit `3086f49`; current-head CI, native Kilo review
and coordinator acceptance remain pending. Full T38 remains open.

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
