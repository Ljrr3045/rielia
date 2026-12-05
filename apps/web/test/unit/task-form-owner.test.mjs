import { useTaskFormOwner } from '../../src/app/projects/use-task-form-owner.ts';
import { useProjectTasks } from '../../src/lib/use-project-tasks.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, identitySession, createElement } from './dom-harness.mjs';
import { projectBrowser, task } from './project-hook-harness.mjs';
import { mountProjectInteractions } from './project-interaction-harness.mjs';

async function start(t, mode) {
  const b = await mountProjectInteractions(t, {
    search: `?workspace=a&project=p${mode === 'edit' ? '&task=t1' : ''}`,
  });
  if (mode === 'edit') await act(async () => b.state.content.openTaskEdit());
  if (mode === 'column') {
    b.server.rows = 0;
    await act(async () => b.state.canonical.setTaskLayout('board'));
    await act(async () => b.state.content.beginColumnCapture('todo'));
  }
  return b;
}
const change = (b, mode, title) =>
  mode === 'edit' ? b.state.content.stageTask({ title }) : b.state.content.stageCapture(title);
const submit = (b, mode) =>
  mode === 'edit' ? b.state.content.submitTaskForm() : b.state.content.submitCapture();
const raw = (b, mode) =>
  mode === 'edit' ? b.state.content.taskValue.title : b.state.content.captureTitle;

// State survives a transient same-session mask with original expiry, never a DTO reset.
for (const mode of ['edit', 'quick', 'column'])
  test(`Mask ${mode}`, async (t) => {
    const b = await start(t, mode);
    await act(async () => change(b, mode, ' '));
    await act(async () => b.state.content.taskFieldBlur('title'));
    await act(async () => submit(b, mode));
    const fields = globalThis.structuredClone(b.state.content.taskFormState);
    const owner = b.state.canonical.taskForm;
    const held = b.server.holdNext('/api/v1/identity/session');
    let refresh;
    await act(async () => {
      refresh = b.state.canonical.refresh();
    });
    assert.equal(b.state.canonical.taskForm, null);
    assert.equal(b.state.content.taskFormState, null);
    assert.equal(raw(b, mode), '');
    const masked = b.state.content;
    await act(async () => {
      masked.stageTask({ title: 'No' });
      masked.stageCapture('No');
      masked.taskFieldBlur('title');
      masked.submitCapture();
      masked.submitTaskForm();
    });
    await act(async () => {
      held.resolve(Response.json(b.server.session));
      await refresh;
    });
    assert.equal(raw(b, mode), ' ');
    assert.deepEqual(b.state.content.taskFormState, fields);
    assert.deepEqual(b.state.canonical.taskForm, owner);
    assert.equal(b.posts().length, 0);
  });

// Every terminal lifetime erases values, defaults, errors, touched state and callbacks.
for (const mode of ['edit', 'quick', 'column'])
  for (const end of ['401', '403', 'identity', 'expiry'])
    test(`Erase ${mode} ${end}`, async (t) => {
      const b = await start(t, mode);
      await act(async () => change(b, mode, 'Private raw'));
      await act(async () => b.state.content.taskFieldBlur('title'));
      const old = b.state.content;
      if (end === 'expiry') {
        const [expiry] = b.timers.keys();
        b.setNow(Date.parse(b.state.canonical.privateLifetime.expiresAt));
        await b.fireTimer(expiry);
      } else {
        if (end === 'identity') b.server.session = identitySession('replacement');
        else
          b.server.responses.set('/api/v1/identity/session', () =>
            Response.json({ code: 'DENIED' }, { status: Number(end) }),
          );
        await act(async () => b.state.canonical.refresh());
      }
      assert.equal(b.state.canonical.taskForm, null);
      assert.equal(b.state.content.taskFormState, null);
      assert.equal(raw(b, mode), '');
      await act(async () => {
        old.stageTask({ title: 'Resurrect' });
        old.stageCapture('Resurrect');
        old.taskFieldBlur('title');
        old.submitTaskForm();
        old.submitCapture();
        old.discardCurrentDraft();
        old.cancelColumnCapture();
      });
      assert.equal(b.posts().length, 0);
      if (end !== 'expiry') {
        b.server.responses.delete('/api/v1/identity/session');
        await act(async () => b.state.canonical.refresh());
        if (mode === 'edit') {
          await act(async () => b.state.canonical.selectTask('t1'));
          await act(async () => b.state.content.openTaskEdit());
        } else if (mode === 'column')
          await act(async () => b.state.content.beginColumnCapture('todo'));
        await act(async () => change(b, mode, 'Fresh'));
        const state = b.state.content.taskFormState;
        assert.equal(state.defaults.title, mode === 'edit' ? 'Task 1' : '');
        assert.deepEqual(state.touchedFields, {});
        assert.deepEqual(state.errors, {});
      }
    });

// Cancelled generation callbacks cannot submit, erase or focus a replacement column.
test('Column successor', async (t) => {
  const b = await start(t, 'column');
  await act(async () => change(b, 'column', 'First'));
  const old = b.state.content;
  await act(async () => old.cancelColumnCapture());
  await act(async () => b.state.content.beginColumnCapture('done'));
  await act(async () => change(b, 'column', 'Second'));
  const fields = globalThis.structuredClone(b.state.content.taskFormState);
  const focus = b.document.createElement('button');
  b.container.append(focus);
  focus.focus();
  await act(async () => {
    old.stageCapture('Old');
    old.submitColumnCapture();
    old.cancelColumnCapture();
    old.discardCurrentDraft();
    old.taskFieldBlur('title');
  });
  await b.framesUntilIdle();
  assert.equal(b.document.activeElement, focus);
  assert.equal(raw(b, 'column'), 'Second');
  assert.equal(b.state.canonical.taskForm.status, 'done');
  assert.deepEqual(b.state.content.taskFormState, fields);
  assert.equal(b.posts().length, 0);
});

// Browsing another task/project masks fields, preserves Return and fences stale writes.
for (const mode of ['edit', 'quick', 'column'])
  test(`Return ${mode}`, async (t) => {
    const b = await start(t, mode);
    await act(async () => change(b, mode, 'Origin raw'));
    const old = b.state.content;
    await act(async () => b.state.canonical.selectProject('q'));
    assert.equal(raw(b, mode), '');
    await act(async () => {
      old.stageTask({ title: 'Foreign' });
      old.stageCapture('Foreign');
      old.submitCapture();
      old.submitTaskForm();
    });
    await act(async () => b.state.content.resumeCurrentDraft());
    assert.equal(b.state.canonical.selection.projectId, 'p');
    assert.equal(raw(b, mode), 'Origin raw');
    assert.equal(b.posts().length, 0);
    await act(async () => b.state.canonical.selectWorkspace('b'));
    await act(async () => b.state.canonical.resolveWorkspaceNavigation('discard'));
    assert.equal(b.state.canonical.selection.workspaceId, 'b');
    assert.equal(b.state.content.taskFormState, null);
    await act(async () => old.discardCurrentDraft());
    assert.equal(b.state.canonical.selection.workspaceId, 'b');
  });

// Explicit review rebases version metadata while RHF keeps raw/default state.
test('Task review', async (t) => {
  const b = await start(t, 'edit');
  await act(async () => change(b, 'edit', '  Local raw  '));
  await act(async () => b.state.content.taskFieldBlur('title'));
  const fields = globalThis.structuredClone(b.state.content.taskFormState);
  b.server.mutate = () =>
    Response.json({ code: 'VERSION_CONFLICT', current: task(1, 'a', 'p', 2) }, { status: 409 });
  await act(async () => submit(b, 'edit'));
  assert.equal(b.state.canonical.outcome, 'conflict');
  const old = b.state.content;
  b.server.version = 2;
  await act(async () => b.state.canonical.reloadConflict());
  await act(async () => b.state.content.keepDraftAfterConflict());
  assert.equal(b.state.content.form.version, 2);
  assert.equal(raw(b, 'edit'), '  Local raw  ');
  assert.deepEqual(b.state.content.taskFormState, fields);
  await act(async () => {
    old.stageTask({ title: 'Old rebase callback' });
    old.submitTaskForm();
    old.discardCurrentDraft();
  });
  assert.equal(raw(b, 'edit'), '  Local raw  ');
  b.server.mutate = () => Response.json(task(1, 'a', 'p', 3));
  await act(async () => submit(b, 'edit'));
  assert.equal(b.posts().length, 2);
  assert.notEqual(
    b.posts()[0].options.headers['Idempotency-Key'],
    b.posts()[1].options.headers['Idempotency-Key'],
  );
});

// Valid submission must acknowledge the exact live owner after reentrant selection.
for (const mode of ['edit', 'quick', 'column'])
  test(`Stage fence ${mode}`, async (t) => {
    let changeScope = false;
    const b = await mountProjectInteractions(t, {
      search: `?workspace=a&project=p${mode === 'edit' ? '&task=t1' : ''}`,
      beforeStage(canonical) {
        if (changeScope) void canonical.selectProject('q');
      },
    });
    if (mode === 'edit') await act(async () => b.state.content.openTaskEdit());
    if (mode === 'column') await act(async () => b.state.content.beginColumnCapture('done'));
    await act(async () => change(b, mode, 'Captured raw'));
    const owner = b.state.canonical.taskForm;
    const snapshot =
      mode === 'edit'
        ? {
            type: 'edit-task',
            workspaceId: 'a',
            projectId: 'p',
            taskId: 't1',
            expectedVersion: 1,
            fields: { title: 'Captured raw' },
          }
        : {
            type: 'create-task',
            workspaceId: 'a',
            projectId: 'p',
            fields: { title: 'Captured raw', status: owner.status },
          };
    const receipt = b.state.canonical.getTaskFormReceipt();
    assert.equal(
      b.state.canonical.taskFormCurrent({ ...owner, generation: 'obsolete' }, true),
      false,
    );
    assert.equal(
      b.state.canonical.taskFormCallbackCurrent(receipt, owner, undefined, snapshot),
      false,
    );
    await act(async () => {
      assert.equal(
        b.state.canonical.stage(
          {
            type: 'create-project',
            workspaceId: 'a',
            name: 'Wrong',
            key: 'W',
            description: '',
            visibility: 'workspace',
          },
          owner,
        ),
        false,
      );
      assert.equal(b.state.canonical.stage({ ...snapshot, workspaceId: 'foreign' }, owner), false);
      assert.equal(b.state.canonical.stage(snapshot), false);
    });
    changeScope = true;
    await act(async () => submit(b, mode));
    assert.equal(b.state.canonical.selection.projectId, 'q');
    assert.equal(b.state.canonical.draft, null);
    assert.equal(b.state.lastCommandRef.current, null);
    assert.equal(b.posts().length, 0);
  });

// A later raw edit invalidates an in-flight reviewed canonical receipt.
test('Late task review', async (t) => {
  const b = await start(t, 'edit');
  await act(async () => change(b, 'edit', 'First'));
  b.server.mutate = () =>
    Response.json({ code: 'version-conflict', current: task(1, 'a', 'p', 2) }, { status: 409 });
  await act(async () => submit(b, 'edit'));
  const held = b.server.holdNext('/api/v1/workspaces/a/projects/p/tasks/t1');
  let review;
  await act(async () => {
    review = b.state.canonical.reloadConflict();
  });
  await act(async () => change(b, 'edit', 'New raw'));
  await act(async () => {
    held.resolve(Response.json(task(1, 'a', 'p', 2)));
    await review;
  });
  await act(async () => b.state.content.keepDraftAfterConflict());
  assert.equal(b.state.content.form.version, 1);
  assert.equal(raw(b, 'edit'), 'New raw');
  assert.equal(b.state.canonical.conflict, null);
  assert.equal(b.posts().length, 1);
});

// Untouched column disclosure has no intent; switching back to list releases it.
test('Pristine column layout', async (t) => {
  const b = await start(t, 'column');
  const old = b.state.content;
  await act(async () => b.state.canonical.setTaskLayout('list'));
  assert.equal(b.state.content.columnCaptureOpen, false);
  await act(async () => b.state.canonical.setTaskFilters({ status: 'done' }));
  await act(async () => change(b, 'quick', 'List destination'));
  assert.equal(b.state.canonical.taskForm.surface, 'quick');
  assert.equal(b.state.canonical.taskForm.status, 'done');
  await act(async () => old.cancelColumnCapture());
  assert.equal(raw(b, 'quick'), 'List destination');
  assert.equal(b.posts().length, 0);
});

// A new registration owns metadata only; a retained command for another task
// must not become that replacement owner's field intent or be submitted again.
test('Task registration refusal', async (t) => {
  const b = await start(t, 'edit');
  await act(async () => change(b, 'edit', 'Original command'));
  b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
  await act(async () => submit(b, 'edit'));
  const command = b.state.canonical.draft;
  const old = b.state.content;
  await act(async () => b.state.canonical.selectTask('t2'));
  const owner = {
    ...b.state.canonical.taskForm,
    generation: 'replacement-registration',
    taskId: 't2',
  };
  let retired = 0;
  let release;
  await act(async () => {
    release = b.state.canonical.registerTaskForm({ current: () => owner, retire: () => retired++ });
  });
  assert.equal(b.state.canonical.taskFormCurrent(owner, true), true);
  await act(async () => {
    assert.equal(b.state.canonical.taskFormChanged({ ...owner, projectId: 'foreign' }), false);
    assert.equal(b.state.canonical.taskFormChanged(owner), false);
    old.stageTask({ title: 'Obsolete fields' });
    old.submitTaskForm();
    old.discardCurrentDraft();
  });
  assert.equal(b.state.canonical.draft, command);
  assert.equal(b.state.canonical.taskForm, null);
  assert.equal(b.posts().length, 1);
  await act(async () => release());
  assert.equal(retired, 1);
  assert.equal(b.state.canonical.draft, command);
});

// Current Cancel returns to the matching status heading or the established bar;
// a context change before the queued frame cancels focus rather than stealing it.
for (const target of ['heading', 'fallback', 'changed'])
  test(`Column cancel ${target}`, async (t) => {
    const b = await start(t, 'column');
    await act(async () => change(b, 'column', 'Cancelled raw'));
    const heading = b.document.createElement('h2');
    heading.tabIndex = -1;
    heading.dataset.columnHeading = target === 'fallback' ? 'done' : 'todo';
    b.container.append(heading);
    const elsewhere = b.document.createElement('button');
    b.container.append(elsewhere);
    elsewhere.focus();
    await act(async () => b.state.content.cancelColumnCapture());
    if (target === 'changed') await act(async () => b.state.canonical.selectProject('q'));
    await b.framesUntilIdle();
    assert.equal(
      b.document.activeElement,
      target === 'heading'
        ? heading
        : target === 'changed'
          ? elsewhere
          : b.container.querySelector('[data-task-view-bar]'),
    );
    assert.equal(b.state.content.columnCaptureOpen, false);
    assert.equal(b.state.content.taskFormState, null);
    assert.equal(b.state.canonical.draft, null);
    assert.equal(b.posts().length, 0);
  });

// Submitted capture Return deliberately restores active view, original status,
// command identity and RHF fields; merely reading or focusing never resubmits.
for (const mode of ['quick', 'column'])
  test(`Submitted ${mode} Return`, async (t) => {
    const b = await start(t, mode);
    await act(async () => change(b, mode, '  Submitted raw  '));
    await act(async () => b.state.content.taskFieldBlur('title'));
    b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
    await act(async () => submit(b, mode));
    const command = b.state.canonical.draft;
    const fields = globalThis.structuredClone(b.state.content.taskFormState);
    const post = b.posts()[0];
    await act(async () => b.state.canonical.setView('tasks', 'archived'));
    assert.equal(b.state.canonical.views.tasks, 'archived');
    await act(async () => b.state.content.handleReturnToDraft());
    await b.framesUntilIdle();
    assert.equal(b.state.canonical.views.tasks, 'active');
    assert.equal(raw(b, mode), '  Submitted raw  ');
    assert.deepEqual(b.state.content.taskFormState, fields);
    assert.equal(b.state.canonical.draft, command);
    assert.equal(b.state.canonical.draft.fields.status, mode === 'quick' ? 'backlog' : 'todo');
    // The interaction harness has a quick-capture ref; actual column autofocus is
    // asserted in the real screen composition below, rather than this placeholder.
    await act(async () => b.state.content.resumeCurrentDraft());
    await b.framesUntilIdle();
    assert.equal(b.document.activeElement.getAttribute('aria-label'), 'Capture');
    assert.equal(b.posts().length, 1);
    assert.equal(b.posts()[0].options.body, post.options.body);
    assert.equal(
      b.posts()[0].options.headers['Idempotency-Key'],
      post.options.headers['Idempotency-Key'],
    );
  });

// A Return awaiting its active-view read cannot resurrect fields, change context
// or steal focus after discard and an actual replacement task editor opens.
for (const mode of ['quick', 'column'])
  test(`Late ${mode} Return`, async (t) => {
    const b = await start(t, mode);
    await act(async () => change(b, mode, 'Original capture'));
    b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
    await act(async () => submit(b, mode));
    await act(async () => b.state.canonical.setView('tasks', 'archived'));
    const held = b.server.holdNext('/api/v1/workspaces/a/projects/p/tasks');
    await act(async () => b.state.content.handleReturnToDraft());
    assert.ok(held.request);
    await act(async () => b.state.content.discardCurrentDraft());
    await act(async () => b.state.canonical.selectTask('t2'));
    await act(async () => b.state.content.openTaskEdit());
    await act(async () => b.state.content.stageTask({ title: 'Successor raw' }));
    const owner = b.state.canonical.taskForm;
    const fields = globalThis.structuredClone(b.state.content.taskFormState);
    await b.framesUntilIdle();
    const focus = b.document.createElement('button');
    b.container.append(focus);
    focus.focus();
    await act(async () => held.resolve(Response.json(b.server.taskPage('a'))));
    await b.framesUntilIdle();
    assert.equal(b.state.canonical.selection.taskId, 't2');
    assert.equal(b.state.canonical.taskForm, owner);
    assert.equal(b.state.content.taskValue.title, 'Successor raw');
    assert.deepEqual(b.state.content.taskFormState, fields);
    assert.equal(b.document.activeElement, focus);
    assert.equal(b.posts().length, 1);
  });

// A fresh explicit denial or failed target read refuses a retained submitted edit.
for (const denial of ['capability', 'missing'])
  test(`Task Return ${denial}`, async (t) => {
    const b = await start(t, 'edit');
    await act(async () => change(b, 'edit', 'Retained command raw'));
    b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
    await act(async () => submit(b, 'edit'));
    const command = b.state.canonical.draft;
    await act(async () => b.state.content.closeForm());
    if (denial === 'capability') {
      const denied = task(1);
      denied.capabilities.canEdit = false;
      b.server.responses.set('/api/v1/workspaces/a/projects/p/tasks/t1', denied);
      await act(async () => b.state.canonical.refresh());
    } else {
      const held = b.server.holdNext('/api/v1/workspaces/a/projects/p/tasks/t1');
      let refresh;
      await act(async () => {
        refresh = b.state.canonical.refresh();
      });
      await act(async () => {
        held.resolve(Response.json({ code: 'NOT_FOUND' }, { status: 404 }));
        await refresh;
      });
    }
    assert.equal(b.state.content.canResumeDraft, false);
    await act(async () => b.state.content.resumeCurrentDraft());
    assert.equal(b.state.content.form, null);
    assert.equal(b.posts().length, 1);
    if (denial === 'capability') assert.equal(b.state.canonical.draft, command);
  });

// A queued capture Return is scoped to its selected project even while the
// original owner remains retained; it cannot focus the replacement view's input.
for (const mode of ['quick', 'column'])
  test(`Queued ${mode} focus scope`, async (t) => {
    const b = await start(t, mode);
    await act(async () => change(b, mode, 'Origin capture'));
    b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
    await act(async () => submit(b, mode));
    const command = b.state.canonical.draft;
    await act(async () => b.state.content.resumeDraft(command));
    assert.ok(b.frames.size);
    await act(async () => b.state.canonical.selectProject('q'));
    const focus = b.document.createElement('button');
    b.container.append(focus);
    focus.focus();
    await b.framesUntilIdle();
    assert.equal(b.document.activeElement === focus, true);
    assert.equal(b.state.canonical.selection.projectId, 'q');
    assert.equal(b.state.canonical.draft, command);
    assert.equal(raw(b, mode), '');
    assert.equal(b.posts().length, 1);
  });

// The real RHF owner's guarded begin port cannot replace an activated owner, and
// a refused foreign provisional owner rolls back without resetting its fields.
test('Owner begin refusal', async (t) => {
  const b = projectBrowser(t, '?workspace=a&project=p');
  let latest;
  function Harness() {
    const canonical = useProjectTasks();
    const owner = useTaskFormOwner(canonical);
    latest = { canonical, owner };
    return null;
  }
  t.after(() => b.unmount());
  await b.render(createElement(Harness));
  const target = {
    kind: 'task-capture',
    workspaceId: 'a',
    projectId: 'p',
    surface: 'quick',
    status: 'backlog',
  };
  await act(async () => assert.equal(latest.owner.begin({ ...target, projectId: 'q' }), null));
  assert.equal(latest.owner.getEditor(), null);
  await act(async () => latest.owner.changeCapture('Original raw', target));
  const original = latest.owner.getEditor();
  const fields = globalThis.structuredClone(latest.owner.state);
  await act(async () =>
    assert.equal(latest.owner.begin({ ...target, surface: 'column', status: 'done' }), null),
  );
  assert.equal(latest.owner.getEditor(), original);
  assert.equal(latest.owner.captureTitle, 'Original raw');
  assert.deepEqual(latest.owner.state, fields);
  assert.equal(b.posts().length, 0);
});

// Released numerical-gap follow-up: exercise the real owner's public ports below
// the content wrapper, including a retired callback delivered to a successor.
test('Collab owner retired ports', async (t) => {
  const b = projectBrowser(t, '?workspace=a&project=p&task=t1');
  let latest;
  function Harness() {
    const canonical = useProjectTasks();
    const owner = useTaskFormOwner(canonical);
    latest = { canonical, owner };
    return null;
  }
  await b.render(createElement(Harness));
  const target = {
    kind: 'collaboration',
    form: 'comment-add',
    workspaceId: 'a',
    projectId: 'p',
    taskId: 't1',
    version: 1,
  };
  const pristineTarget = { ...target, form: 'checklist-add' };
  await act(async () => latest.owner.beginCollaboration(pristineTarget));
  const pristine = latest.owner.getEditor();
  assert.equal(latest.canonical.privateLifetime.verified, true);
  assert.equal(latest.canonical.taskFormPristine(pristine), true);
  assert.equal(latest.owner.collaboration.state.dirty, false);
  const captured = latest.owner;
  const handoffFocus = b.document.createElement('button');
  b.container.append(handoffFocus);
  handoffFocus.focus();
  let opened;
  let validated;
  await act(async () => {
    opened = captured.beginCollaboration(target);
    captured.changeCollaboration(target, '  Origin **raw**\nbody  ');
    validated = captured.validateCollaboration(target);
  });
  const original = latest.owner.getEditor();
  assert.equal(original, opened);
  assert.notEqual(original.generation, pristine.generation);
  assert.deepEqual(
    Object.fromEntries(Object.keys(target).map((key) => [key, original[key]])),
    target,
  );
  assert.deepEqual(validated, { editor: original, value: '  Origin **raw**\nbody  ' });
  assert.equal(latest.owner.collaboration.state.defaults.value, '');
  assert.equal(
    latest.owner.collaboration.state.dirty,
    true,
    JSON.stringify({
      value: latest.owner.collaboration.value,
      state: latest.owner.collaboration.state,
      validated,
    }),
  );
  assert.deepEqual(latest.owner.collaboration.state.dirtyFields, { value: true });
  assert.deepEqual(latest.owner.collaboration.state.errors, {});
  assert.equal(b.document.activeElement, handoffFocus);
  assert.equal(latest.canonical.draft, null);
  assert.equal(b.posts().length, 0);
  const retired = latest.owner;
  assert.equal(latest.owner.collaboration.value, '  Origin **raw**\nbody  ');
  await act(async () => latest.owner.changeCollaboration(target, ''));
  assert.equal(latest.owner.collaboration.value, '');
  assert.equal(latest.owner.collaboration.state.dirty, false);
  assert.deepEqual(latest.owner.collaboration.state.dirtyFields, {});
  assert.deepEqual(latest.owner.collaboration.state.defaults, { value: '' });
  assert.equal(
    latest.canonical.taskFormPristine(original),
    false,
    'reverting fields keeps the deliberate lifetime intent',
  );
  await act(async () => latest.owner.changeCollaboration(target, '  Origin **raw**\nbody  '));
  assert.equal(latest.owner.collaboration.state.dirty, true);
  assert.deepEqual(latest.owner.collaboration.state.dirtyFields, { value: true });
  assert.deepEqual(latest.owner.collaboration.state.defaults, { value: '' });
  assert.equal(b.document.activeElement, handoffFocus);
  assert.equal(b.posts().length, 0);
  await act(async () => latest.canonical.selectTask('t2'));
  await act(async () => {
    latest.owner.changeCollaboration({ ...target, taskId: 't2' }, 'Foreign');
    assert.equal(latest.owner.validateCollaboration(target), null);
  });
  assert.equal(latest.owner.collaboration, null, 'foreign selection masks the retained raw fields');
  assert.equal(latest.canonical.taskForm.taskId, 't1');
  await act(async () => latest.canonical.returnToDraft());
  assert.equal(latest.owner.collaboration.value, '  Origin **raw**\nbody  ');
  await act(async () => latest.canonical.discardDraft());
  const successor = { ...target, form: 'child' };
  await act(async () => latest.owner.changeCollaboration(successor, ' '));
  await act(async () => latest.owner.collaborationBlur());
  await act(async () => assert.equal(latest.owner.validateCollaboration(successor), null));
  const owner = latest.owner.getEditor();
  const fields = globalThis.structuredClone(latest.owner.collaboration.state);
  assert.notEqual(owner.generation, original.generation);
  assert.equal(fields.errors.value.type, 'required');
  const focus = b.document.createElement('button');
  b.container.append(focus);
  focus.focus();
  await act(async () => {
    retired.changeCollaboration(successor, 'Obsolete overwrite');
    assert.equal(retired.validateCollaboration(successor), null);
    latest.owner.blur('title');
  });
  assert.equal(latest.owner.getEditor(), owner);
  assert.equal(latest.owner.collaboration.value, ' ');
  assert.deepEqual(latest.owner.collaboration.state, fields);
  assert.equal(b.document.activeElement, focus);
  assert.equal(latest.canonical.draft, null);
  assert.equal(b.posts().length, 0);
});

// Public owner ports retain raw characters that native single-line inputs may sanitize.
test('Child raw single-line characters stay invalid in the actual owner', async (t) => {
  const b = projectBrowser(t, '?workspace=a&project=p&task=t1');
  let latest;
  function Harness() {
    const canonical = useProjectTasks();
    latest = { canonical, owner: useTaskFormOwner(canonical) };
    return null;
  }
  await b.render(createElement(Harness));
  const target = {
    kind: 'collaboration',
    form: 'child',
    workspaceId: 'a',
    projectId: 'p',
    taskId: 't1',
    version: 1,
  };
  for (const control of ['\r', '\n', '\t', '\0']) {
    const raw = `${control}Child title`;
    await act(async () => latest.owner.changeCollaboration(target, raw));
    await act(async () => assert.equal(latest.owner.validateCollaboration(target), null));
    assert.equal(latest.owner.collaboration.value, raw);
    assert.equal(latest.owner.collaboration.state.errors.value.type, 'singleLine');
    assert.equal(latest.owner.collaboration.state.defaults.value, '');
    assert.equal(latest.canonical.draft, null);
    assert.equal(latest.canonical.retryTarget, null);
    assert.equal(b.posts().length, 0);
  }
  await act(async () => latest.owner.changeCollaboration(target, 'Corrected child'));
  assert.deepEqual(latest.owner.collaboration.state.errors, {});
  let validated;
  await act(async () => {
    validated = latest.owner.validateCollaboration(target);
  });
  assert.deepEqual(validated, { editor: latest.owner.getEditor(), value: 'Corrected child' });
  assert.equal(validated.editor.version, 1);
  assert.equal(latest.canonical.draft, null, 'validation alone cannot stage a command');
  assert.equal(b.posts().length, 0);
});

// A deliberate valid submit can race a real selection change at the existing
// stage boundary. The immutable candidate must be refused before any transport.
test('Collab stage selection fence', async (t) => {
  let changeSelection = false;
  const b = await mountProjectInteractions(t, {
    search: '?workspace=a&project=p&task=t1',
    beforeStage(canonical) {
      if (changeSelection) void canonical.selectTask('t2');
    },
  });
  const target = {
    kind: 'collaboration',
    form: 'comment-add',
    workspaceId: 'a',
    projectId: 'p',
    taskId: 't1',
    version: 1,
  };
  await act(async () =>
    b.state.content.collaborationForm.change(target, '  Kept **raw**\nMarkdown  '),
  );
  await act(async () => b.state.content.collaborationForm.blur());
  const fields = globalThis.structuredClone(b.state.content.collaborationFormState);
  const owner = b.state.canonical.taskForm;
  changeSelection = true;
  await act(async () => b.state.content.collaborationForm.submit(target));
  assert.equal(b.state.canonical.selection.taskId, 't2');
  assert.equal(b.state.canonical.taskForm, owner);
  assert.equal(b.state.canonical.draft, null);
  assert.equal(b.state.lastCommandRef.current, null);
  assert.deepEqual(b.stagedCommands, [
    {
      type: 'add-comment',
      workspaceId: 'a',
      projectId: 'p',
      taskId: 't1',
      expectedVersion: 1,
      body: '  Kept **raw**\nMarkdown  ',
    },
  ]);
  assert.equal(b.posts().length, 0);
  changeSelection = false;
  await act(async () => b.state.content.resumeCurrentDraft());
  await b.framesUntilIdle();
  assert.equal(b.state.canonical.selection.taskId, 't1');
  assert.equal(b.state.content.collaborationForm.value, '  Kept **raw**\nMarkdown  ');
  assert.deepEqual(b.state.content.collaborationFormState, fields);
  assert.equal(b.posts().length, 0);
});

// Current authority must agree at the controller command port as well as at the
// visible form port; a failed section read or an archived task cannot submit it.
for (const unavailable of ['section', 'archive'])
  test(`Collab command eligibility ${unavailable}`, async (t) => {
    const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p&task=t1' });
    const target = {
      kind: 'collaboration',
      form: 'comment-add',
      workspaceId: 'a',
      projectId: 'p',
      taskId: 't1',
      version: 1,
    };
    const body = '  Retained **body**\nwith spaces  ';
    await act(async () => b.state.content.collaborationForm.change(target, body));
    await act(async () => b.state.content.collaborationForm.blur());
    const owner = b.state.canonical.taskForm;
    const fields = globalThis.structuredClone(b.state.content.collaborationFormState);
    assert.equal(b.state.canonical.taskFormCurrent(owner, true), true);
    if (unavailable === 'archive') {
      const archived = task(1, 'a', 'p', 2);
      archived.archivedAt = '2026-11-06T11:59:00.000Z';
      archived.capabilities = { canEdit: false, canArchive: false, canRestore: true };
      b.server.responses.set('/api/v1/workspaces/a/projects/p/tasks/t1', archived);
      await act(async () => b.state.canonical.refresh());
      assert.equal(b.state.canonical.task.archivedAt, archived.archivedAt);
    } else {
      const failed = b.server.holdNext('/api/v1/workspaces/a/projects/p/tasks/t1/comments');
      let refresh;
      await act(async () => {
        refresh = b.state.canonical.refresh();
      });
      await act(async () => {
        failed.resolve(Response.json({ code: 'UNAVAILABLE' }, { status: 503 }));
        await refresh;
      });
      assert.equal(b.state.canonical.collaboration.comments.status, 'error');
    }
    assert.equal(b.state.content.canResumeDraft, false);
    assert.equal(b.state.canonical.taskFormCurrent(owner, true), false);
    await act(async () => {
      b.state.content.collaborationForm.submit(target);
      assert.equal(
        b.state.canonical.stage(
          {
            type: 'add-comment',
            workspaceId: 'a',
            projectId: 'p',
            taskId: 't1',
            expectedVersion: 1,
            body,
          },
          owner,
        ),
        false,
      );
    });
    assert.equal(b.state.canonical.taskForm, owner);
    assert.equal(b.state.content.collaborationForm.value, body);
    assert.deepEqual(b.state.content.collaborationFormState, fields);
    assert.equal(b.state.canonical.draft, null);
    assert.equal(b.posts().length, 0);
  });

// A form command retained after the real registered field owner is replaced is
// not a controller-only action. Its body cannot authorize reconstruction/discard.
test('Collab form command missing owner', async (t) => {
  const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p&task=t1' });
  const target = {
    kind: 'collaboration',
    form: 'comment-add',
    workspaceId: 'a',
    projectId: 'p',
    taskId: 't1',
    version: 1,
  };
  await act(async () => b.state.content.collaborationForm.change(target, '  Captured **body**  '));
  b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
  await act(async () => b.state.content.collaborationForm.submit(target));
  const command = b.state.canonical.collaborationDraft;
  const first = b.posts()[0];
  const old = b.state.content;
  let release;
  await act(async () => {
    release = b.state.canonical.registerTaskForm({ current: () => null, retire() {} });
  });
  assert.equal(b.state.canonical.taskForm, null);
  assert.equal(b.state.content.collaborationFormState, null);
  assert.equal(
    b.state.canonical.taskFormCallbackCurrent(
      b.state.canonical.getTaskFormReceipt(),
      null,
      b.state.canonical.selection,
      command,
    ),
    false,
  );
  await act(async () => {
    b.state.content.discardCurrentDraft();
    b.state.content.collaborationForm.begin(target);
    b.state.content.collaborationForm.submit(target);
    old.collaborationForm.discard();
    old.collaborationForm.submit(target);
  });
  assert.equal(b.state.canonical.collaborationDraft, command);
  assert.equal(b.state.content.collaborationForm.editor, null);
  assert.equal(b.posts().length, 1);
  assert.equal(first.options.body, b.posts()[0].options.body);
  assert.equal(JSON.parse(first.options.body).body, '  Captured **body**  ');
  await act(async () => release());
});
