import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, deferred } from './dom-harness.mjs';
import { task, project } from './project-hook-harness.mjs';
import { mountProjectInteractions } from './project-interaction-harness.mjs';

// Original scenario: F04 W1 current discard excludes an actual pending Save.
// An implicit live opener receives focus only after the current allowed discard;
// the pending attempt retains the actual command, fields, form and active surface.
test('Busy discard', async (t) => {
  const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p' });
  const opener = b.document.createElement('button');
  opener.type = 'button';
  opener.textContent = 'Project settings opener';
  b.container.append(opener);
  await act(async () => opener.focus());
  assert.equal(opener.isConnected, true);
  assert.equal(opener.disabled, false);
  assert.equal(b.document.activeElement, opener);
  await act(async () => b.state.content.openProjectSettings());
  await b.framesUntilIdle();
  const surface = b.container.querySelector('#projects-main');
  await act(async () => surface.focus());
  assert.equal(b.document.activeElement, surface);
  assert.notEqual(b.document.activeElement, opener);
  await act(async () =>
    b.state.content.stageProject({ name: 'Pending raw', description: ' raw lines ' }),
  );
  const held = deferred();
  b.server.mutate = () => held.promise;
  let save;
  await act(async () => {
    save = b.state.content.submitProjectForm();
  });
  assert.equal(b.state.canonical.pending, 'edit-project');
  const before = {
    command: b.state.canonical.draft,
    form: b.state.content.form,
    raw: { ...b.state.content.projectValue },
    fields: globalThis.structuredClone(b.state.content.projectFormState),
  };
  await act(async () => b.state.content.discardCurrentDraft());
  assert.equal(b.state.canonical.draft, before.command);
  assert.deepEqual(b.state.content.form, before.form);
  assert.deepEqual(b.state.content.projectValue, before.raw);
  assert.deepEqual(b.state.content.projectFormState, before.fields);
  await b.framesUntilIdle();
  assert.equal(b.document.activeElement, surface);
  await act(async () => {
    held.resolve(Response.json({ code: 'INVALID_INPUT' }, { status: 400 }));
    await save;
  });
  assert.equal(b.state.canonical.outcome, 'invalid');
  await act(async () => surface.focus());
  assert.equal(b.document.activeElement, surface);
  assert.notEqual(b.document.activeElement, opener);
  await act(async () => b.state.content.discardCurrentDraft());
  await b.framesUntilIdle();
  assert.equal(b.document.activeElement, opener);
  assert.equal(b.state.content.form, null);
  assert.equal(b.state.canonical.draft, null);
  assert.equal(b.state.content.projectValue.name, '');
  assert.equal(b.posts().length, 1);
});

for (const mode of ['create', 'edit'])
  // Original scenario: F04 current command two rejected Saves ${mode}
  test(`Saves ${mode}`, async (t) => {
    const stages = [];
    const b = await mountProjectInteractions(t, {
      search: '?workspace=a&project=p',
      beforeStage(_canonical, command, editor) {
        stages.push({ command, editor });
      },
    });
    const opener1 = b.document.createElement('button');
    const opener2 = b.document.createElement('button');
    b.container.append(opener1, opener2);
    const open = (opener) =>
      mode === 'create'
        ? b.state.content.openProjectCreate(opener)
        : b.state.content.openProjectSettings(opener);
    await act(async () => open(opener1));
    const defaults = { ...b.state.content.projectValue };
    await act(async () =>
      b.state.content.stageProject({
        name: '  First raw Save  ',
        key: 'ONE',
        description: ' First\nraw ',
      }),
    );
    b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
    await act(async () => b.state.content.submitProjectForm());
    const old = b.state.content;
    const command1 = b.state.canonical.draft;
    const generation = b.state.canonical.projectEditor.generation;
    await act(async () =>
      b.state.content.stageProject({
        name: '  Second raw Save  ',
        key: 'TWO',
        description: ' Second\nraw ',
      }),
    );
    await act(async () => b.state.content.projectFieldBlur('description'));
    await act(async () => open(opener2));
    await act(async () => b.state.content.submitProjectForm());
    const command2 = b.state.canonical.draft;
    assert.notEqual(command2, command1);
    assert.equal(b.state.canonical.projectEditor.generation, generation);
    const snapshot = () => ({
      command: b.state.canonical.draft,
      recovery: b.state.canonical.retryTarget,
      commandRef: b.state.lastCommandRef.current,
      outcome: b.state.canonical.outcome,
      form: b.state.content.form,
      opener: b.state.content.modalOpenerRef.current,
      raw: { ...b.state.content.projectValue },
      fields: globalThis.structuredClone(b.state.content.projectFormState),
      editor: { ...b.state.canonical.projectEditor },
      resume: b.state.content.resumeDraftOnReady,
      selection: { ...b.state.canonical.selection },
      wire: b
        .posts()
        .map((post) => ({ body: post.options.body, key: post.options.headers['Idempotency-Key'] })),
    });
    const before = snapshot();
    assert.equal(before.outcome, 'invalid');
    for (const callback of [
      () => old.resumeDraft(command1),
      old.resumeCurrentDraft,
      old.handleReturnToDraft,
      () => (mode === 'create' ? old.openProjectCreate(opener1) : old.openProjectSettings(opener1)),
      old.closeForm,
      old.discardCurrentDraft,
    ]) {
      await act(async () => callback());
      assert.deepEqual(snapshot(), before);
      assert.equal(b.state.canonical.draft, command2);
      assert.equal(b.state.lastCommandRef.current, before.commandRef);
      assert.equal(b.state.canonical.retryTarget, before.recovery);
    }
    // A real public stage replaces the immutable command synchronously. Retained
    // hook projections/callbacks still show command2, but the controller must not.
    const projected = b.state.canonical;
    const retained = b.state.content;
    const owner2 = stages[1].editor;
    const isCurrent = projected.projectCommandCurrent;
    const receipt = projected.getProjectCommandReceipt();
    assert.equal(Object.isFrozen(receipt), true);
    assert.deepEqual(Object.keys(receipt), [], 'receipt holds no raw fields, body or DTO');
    assert.equal(isCurrent(receipt, owner2, undefined, command2), true);
    await act(async () => {
      assert.equal(projected.stage(stages[1].command, owner2), true);
      assert.equal(projected.draft, command2);
      assert.equal(isCurrent(receipt, owner2, undefined, command2), false);
      retained.resumeDraft(command2);
      assert.equal(b.state.content.modalOpenerRef.current, opener2);
    });
    assert.notEqual(b.state.canonical.draft, command2);
    assert.equal(
      isCurrent(
        b.state.canonical.getProjectCommandReceipt(),
        owner2,
        undefined,
        b.state.canonical.draft,
      ),
      true,
    );
    assert.equal(b.posts().length, 2);
    // Current Return remains valid, preserving raw/default and error ownership.
    await act(async () => b.state.content.closeForm());
    await act(async () => b.state.content.resumeCurrentDraft());
    assert.equal(b.state.content.form.kind, mode === 'create' ? 'project-create' : 'project-edit');
    assert.deepEqual(b.state.content.projectValue, before.raw);
    assert.deepEqual(b.state.content.projectFormState, before.fields);
    assert.equal(b.posts().length, 2);
    await act(async () => b.state.content.stageProject(defaults));
    assert.equal(b.state.content.projectFormState.dirty, false);
    await act(async () => b.state.content.stageProject(before.raw));
    b.server.mutate = () => Response.json(project('p', 'a', 2));
    await act(async () => b.state.content.submitProjectForm());
    assert.equal(b.posts().length, 3);
    assert.deepEqual(
      b
        .posts()
        .slice(0, 2)
        .map((post) => ({ body: post.options.body, key: post.options.headers['Idempotency-Key'] })),
      before.wire,
    );
    assert.equal(JSON.parse(b.posts()[2].options.body).name, 'Second raw Save');
    assert.equal(stages.length, 3);
  });

for (const mode of ['create', 'edit'])
  // Original scenario: F04 current command populated opener changed selection ${mode}
  test(`Old open ${mode}`, async (t) => {
    const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p' });
    const opener = b.document.createElement('button');
    b.container.append(opener);
    await act(async () =>
      mode === 'create'
        ? b.state.content.openProjectCreate(opener)
        : b.state.content.openProjectSettings(opener),
    );
    await act(async () =>
      b.state.content.stageProject({ name: 'Selection-retained raw', key: 'SEL' }),
    );
    const old = b.state.content;
    const editor = { ...b.state.canonical.projectEditor };
    await act(async () => b.state.content.closeForm());
    b.server.responses.set('/api/v1/workspaces/a/projects/q', project('q', 'a'));
    b.server.responses.set('/api/v1/workspaces/a/projects/q/tasks', {
      ...b.server.taskPage(),
      items: [],
      total: 0,
      columnCounts: { backlog: 0, todo: 0, in_progress: 0, done: 0, canceled: 0 },
    });
    const projected = b.state.canonical;
    let navigation;
    await act(async () => {
      navigation = projected.selectProject('q');
      // Exercise the selection transition before yielding to the next render.
      if (mode === 'create') old.openProjectCreate(b.document.body);
      else old.openProjectSettings(b.document.body);
      assert.equal(b.state.content.modalOpenerRef.current, opener);
    });
    await act(async () => navigation);
    const raw = { ...b.state.content.projectValue };
    const fields = globalThis.structuredClone(b.state.content.projectFormState);
    await act(async () =>
      mode === 'create'
        ? old.openProjectCreate(b.document.body)
        : old.openProjectSettings(b.document.body),
    );
    assert.equal(b.state.content.form, null);
    assert.equal(b.state.content.modalOpenerRef.current, opener);
    assert.equal(b.state.canonical.selection.projectId, 'q');
    assert.deepEqual(b.state.content.projectValue, raw);
    assert.deepEqual(b.state.content.projectFormState, fields);
    assert.deepEqual(b.state.canonical.projectEditor, editor);
    // The same live owner may intentionally Return from another selected project.
    await act(async () => old.handleReturnToDraft());
    // Existing workspace Return selects the first project when none is requested.
    assert.equal(b.state.canonical.selection.workspaceId, 'a');
    assert.equal(b.state.canonical.selection.projectId, 'p');
    assert.equal(b.state.content.form.kind, mode === 'create' ? 'project-create' : 'project-edit');
    assert.deepEqual(b.state.content.projectValue, raw);
    assert.deepEqual(b.state.content.projectFormState, fields);
    assert.deepEqual(b.state.canonical.projectEditor, editor);
    assert.equal(b.posts().length, 0);
  });

// A submitted wire snapshot must never become a replacement editable owner.
// These commands/descriptors come from real explicit Save calls, not fabricated metadata.
for (const mode of ['create', 'edit'])
  // Original scenario: F04 completion erased wire cannot hydrate ${mode}
  test(`Erased ${mode}`, async (t) => {
    const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p' });
    await act(async () =>
      mode === 'create'
        ? b.state.content.openProjectCreate()
        : b.state.content.openProjectSettings(),
    );
    await act(async () =>
      b.state.content.stageProject({
        name: '  Erased private name  ',
        key: 'ERA',
        description: ' Erased\nraw ',
      }),
    );
    b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
    await act(async () => b.state.content.submitProjectForm());
    const submitted = b.state.canonical.draft;
    assert.ok(submitted);
    await act(async () => b.state.content.discardCurrentDraft());
    await act(async () => b.state.content.resumeDraft(submitted));
    assert.equal(b.state.content.form, null);
    assert.equal(b.state.content.projectFormState, null);
    assert.equal(b.state.content.projectValue.name, '');
    assert.equal(b.state.canonical.projectEditor, null);
    assert.equal(b.state.canonical.draft, null);
    assert.equal(b.posts().length, 1);
    const opener = b.document.createElement('button');
    b.container.append(opener);
    await act(async () =>
      mode === 'create'
        ? b.state.content.openProjectCreate(opener)
        : b.state.content.openProjectSettings(opener),
    );
    assert.equal(
      b.state.content.projectValue.name,
      mode === 'create' ? '' : b.state.canonical.project.name,
    );
    assert.equal(b.state.content.projectFormState.dirty, false);
    await act(async () => b.state.content.stageProject({ name: 'Successor raw never submitted' }));
    const fresh = globalThis.structuredClone(b.state.content.projectFormState);
    const editor = { ...b.state.canonical.projectEditor };
    await act(async () => b.state.content.resumeDraft(submitted));
    assert.equal(b.state.content.modalOpenerRef.current, opener);
    assert.equal(b.state.content.projectValue.name, 'Successor raw never submitted');
    assert.deepEqual(b.state.content.projectFormState, fresh);
    assert.deepEqual(b.state.canonical.projectEditor, editor);
    assert.equal(b.state.canonical.draft, null);
    assert.equal(b.posts().length, 1);
  });

for (const mode of ['create', 'edit'])
  // Original scenario: F04 completion obsolete stage after reopen ${mode}
  test(`Stage ${mode}`, async (t) => {
    const snapshots = [];
    const b = await mountProjectInteractions(t, {
      search: '?workspace=a&project=p',
      beforeStage(_canonical, command, editor) {
        snapshots.push({ command, editor });
      },
    });
    const open = () =>
      mode === 'create'
        ? b.state.content.openProjectCreate()
        : b.state.content.openProjectSettings();
    await act(async () => open());
    await act(async () =>
      b.state.content.stageProject({ name: 'Old submitted owner', key: 'OLD' }),
    );
    b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
    await act(async () => b.state.content.submitProjectForm());
    const obsolete = snapshots[0];
    await act(async () => b.state.content.discardCurrentDraft());
    await act(async () => open());
    const defaults = { ...b.state.content.projectValue };
    await act(async () =>
      b.state.content.stageProject({ name: 'Successor submitted owner', key: 'NEW' }),
    );
    await act(async () => b.state.content.projectFieldBlur('name'));
    await act(async () => b.state.content.submitProjectForm());
    const incumbent = b.state.canonical.draft;
    const commandRef = b.state.lastCommandRef.current;
    const state = globalThis.structuredClone(b.state.content.projectFormState);
    const value = { ...b.state.content.projectValue };
    const editor = { ...b.state.canonical.projectEditor };
    assert.notEqual(snapshots[1].editor.generation, obsolete.editor.generation);
    await act(async () => {
      assert.equal(b.state.canonical.stage(obsolete.command, obsolete.editor), false);
      assert.equal(b.state.canonical.stage(snapshots[1].command), false);
      assert.equal(
        b.state.canonical.projectCommandCurrent(
          b.state.canonical.getProjectCommandReceipt(),
          obsolete.editor,
          undefined,
          incumbent,
        ),
        false,
      );
    });
    assert.equal(b.state.canonical.draft, incumbent);
    assert.equal(b.state.lastCommandRef.current, commandRef);
    assert.equal(b.state.canonical.retryTarget, null);
    assert.equal(b.state.canonical.outcome, 'invalid');
    assert.deepEqual(b.state.canonical.projectEditor, editor);
    assert.deepEqual(b.state.content.projectValue, value);
    assert.deepEqual(b.state.content.projectFormState, state);
    assert.equal(b.posts().length, 2);
    const originalKeys = b.posts().map((p) => p.options.headers['Idempotency-Key']);
    // Reverting through the current field port proves rejected staging did not
    // replace RHF defaults. Reapply the draft before the one explicit valid Save.
    await act(async () => b.state.content.stageProject(defaults));
    assert.equal(b.state.content.projectFormState.dirty, false);
    await act(async () => b.state.content.stageProject(value));
    b.server.mutate = () => Response.json(project('p', 'a', 2));
    await act(async () => b.state.content.submitProjectForm());
    assert.equal(b.posts().length, 3);
    assert.deepEqual(
      b
        .posts()
        .slice(0, 2)
        .map((p) => p.options.headers['Idempotency-Key']),
      originalKeys,
    );
    assert.equal(JSON.parse(b.posts()[2].options.body).name, value.name);
  });

// Original scenario: F04 completion obsolete stage after untouched reviewed rebase
test('Clean rebase', async (t) => {
  let snapshot;
  const b = await mountProjectInteractions(t, {
    search: '?workspace=a&project=p',
    beforeStage(_canonical, command, editor) {
      snapshot ??= { command, editor };
    },
  });
  await act(async () => b.state.content.openProjectSettings());
  const raw = { ...b.state.content.projectValue };
  const initial = globalThis.structuredClone(b.state.content.projectFormState);
  b.server.mutate = () =>
    Response.json({ code: 'version-conflict', current: project('p', 'a', 2) }, { status: 409 });
  await act(async () => b.state.content.submitProjectForm());
  const key = b.posts()[0].options.headers['Idempotency-Key'];
  await act(async () => b.state.content.closeForm());
  await act(async () => b.state.content.resumeCurrentDraft());
  assert.deepEqual(b.state.content.projectFormState, initial);
  b.server.version = 2;
  await act(async () => b.state.canonical.reloadConflict());
  await act(async () => b.state.content.keepDraftAfterConflict());
  const incumbent = b.state.canonical.draft;
  const ref = b.state.lastCommandRef.current;
  const generation = b.state.canonical.projectEditor.generation;
  await act(async () => {
    assert.equal(b.state.canonical.stage(snapshot.command, snapshot.editor), false);
    assert.equal(b.state.canonical.stage(incumbent), false);
    assert.equal(
      b.state.canonical.projectCommandCurrent(
        b.state.canonical.getProjectCommandReceipt(),
        snapshot.editor,
        undefined,
        incumbent,
      ),
      false,
    );
  });
  assert.equal(b.state.canonical.draft, incumbent);
  assert.equal(b.state.lastCommandRef.current, ref);
  assert.equal(b.state.canonical.retryTarget, null);
  assert.deepEqual(b.state.content.projectValue, raw);
  assert.deepEqual(b.state.content.projectFormState, initial);
  assert.equal(b.posts().length, 1);
  assert.equal(b.posts()[0].options.headers['Idempotency-Key'], key);
  await act(async () => b.state.content.closeForm());
  await act(async () => b.state.content.openProjectSettings());
  assert.equal(b.state.content.form.version, 2);
  assert.equal(b.state.canonical.projectEditor.generation, generation);
  b.server.mutate = () => Response.json(project('p', 'a', 3));
  await act(async () => b.state.content.submitProjectForm());
  assert.equal(b.posts().length, 2);
  assert.equal(JSON.parse(b.posts()[1].options.body).expectedVersion, 2);
  assert.notEqual(b.posts()[1].options.headers['Idempotency-Key'], key);
});

// Original scenario: F04 completion actual create command successful Return
test('New Return', async (t) => {
  const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p' });
  await act(async () => b.state.content.openProjectCreate());
  await act(async () =>
    b.state.content.stageProject({
      name: '  Return raw create  ',
      key: 'RET',
      description: ' Return\nraw ',
    }),
  );
  await act(async () => b.state.content.projectFieldBlur('description'));
  b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
  await act(async () => b.state.content.submitProjectForm());
  const raw = { ...b.state.content.projectValue };
  const state = globalThis.structuredClone(b.state.content.projectFormState);
  const editor = { ...b.state.canonical.projectEditor };
  await act(async () => b.state.content.closeForm());
  await act(async () => b.state.canonical.setView('projects', 'archived'));
  await act(async () => b.state.content.handleReturnToDraft());
  assert.equal(b.state.canonical.views.projects, 'active');
  assert.equal(b.state.content.form.kind, 'project-create');
  assert.equal(b.state.content.resumeDraftOnReady, false);
  assert.equal(b.state.content.modalOpenerRef.current, null);
  assert.deepEqual(b.state.content.projectValue, raw);
  assert.deepEqual(b.state.content.projectFormState, state);
  assert.deepEqual(b.state.canonical.projectEditor, editor);
  assert.equal(b.posts().length, 1);
});

for (const mode of ['create', 'edit'])
  // Original scenario: F04 completion protected current opener exclusions ${mode}
  test(`Other open ${mode}`, async (t) => {
    const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p' });
    const opener = b.document.createElement('button');
    b.container.append(opener);
    await act(async () =>
      mode === 'create'
        ? b.state.content.openProjectCreate(opener)
        : b.state.content.openProjectSettings(opener),
    );
    await act(async () => b.state.content.stageProject({ name: 'Protected raw owner' }));
    const before = {
      form: b.state.content.form,
      raw: { ...b.state.content.projectValue },
      fields: globalThis.structuredClone(b.state.content.projectFormState),
      outcome: b.state.canonical.outcome,
      editor: { ...b.state.canonical.projectEditor },
    };
    await act(async () =>
      mode === 'create'
        ? b.state.content.openProjectSettings(b.document.body)
        : b.state.content.openProjectCreate(b.document.body),
    );
    assert.deepEqual(b.state.content.form, before.form);
    assert.deepEqual(b.state.content.projectValue, before.raw);
    assert.deepEqual(b.state.content.projectFormState, before.fields);
    assert.equal(b.state.canonical.outcome, before.outcome);
    assert.equal(b.state.content.modalOpenerRef.current, opener);
    if (mode === 'edit') {
      b.server.responses.set('/api/v1/workspaces/a/projects/q', project('q', 'a'));
      b.server.responses.set('/api/v1/workspaces/a/projects/q/tasks', {
        ...b.server.taskPage(),
        items: [],
        total: 0,
        columnCounts: { backlog: 0, todo: 0, in_progress: 0, done: 0, canceled: 0 },
      });
      await act(async () => b.state.content.closeForm());
      await act(async () => b.state.canonical.selectProject('q'));
      assert.equal(b.state.canonical.project.id, 'q');
      const form = b.state.content.form;
      await act(async () => b.state.content.openProjectSettings(b.document.body));
      assert.equal(b.state.content.form, form);
      assert.deepEqual(b.state.content.projectValue, before.raw);
      assert.deepEqual(b.state.content.projectFormState, before.fields);
      assert.equal(b.state.content.modalOpenerRef.current, opener);
    }
    assert.deepEqual(b.state.canonical.projectEditor, before.editor);
    assert.equal(b.posts().length, 0);
  });

// Original scenario: F04 completion cold create and captured task lifecycle submits
test('Cold saves', async (t) => {
  const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p&task=t1' });
  const cold = b.state.content;
  await act(async () => b.state.content.openTaskEdit());
  const taskSubmit = b.state.content.submitTaskForm;
  await act(async () => b.state.content.closeForm());
  await act(async () => b.state.content.requestProjectArchive(false));
  const lifecycleSubmit = b.state.content.confirmLifecycle;
  await act(async () => b.state.content.closeForm());
  await act(async () => b.state.content.openProjectSettings());
  await act(async () => b.state.content.stageProject({ name: 'Project successor' }));
  const before = {
    form: b.state.content.form,
    fields: globalThis.structuredClone(b.state.content.projectFormState),
    ref: b.state.lastCommandRef.current,
    raw: { ...b.state.content.projectValue },
    outcome: b.state.canonical.outcome,
    opener: b.state.content.modalOpenerRef.current,
  };
  await act(async () => {
    cold.openProjectCreate(b.document.body);
    taskSubmit();
    lifecycleSubmit();
  });
  assert.deepEqual(b.state.content.form, before.form);
  assert.deepEqual(b.state.content.projectFormState, before.fields);
  assert.equal(b.state.lastCommandRef.current, before.ref);
  assert.deepEqual(b.state.content.projectValue, before.raw);
  assert.equal(b.state.canonical.outcome, before.outcome);
  assert.equal(b.state.content.modalOpenerRef.current, before.opener);
  assert.equal(b.state.canonical.draft, null);
  assert.equal(b.posts().length, 0);
});

// Cold-render and retired-editor callbacks are real previously returned ports.
// They must have no effect on a successor, including opener/outcome/navigation.
// Original scenario: F04 correction cold discard and Return
test('Cold discard', async (t) => {
  const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p' });
  const cold = b.state.content;
  await act(async () => b.state.content.openProjectSettings());
  await act(async () => b.state.content.stageProject({ name: 'Successor raw' }));
  await act(async () => cold.discardCurrentDraft());
  assert.equal(b.state.content.projectValue.name, 'Successor raw');
  await act(async () => b.state.content.closeForm());
  await act(async () => b.state.canonical.selectProject('q'));
  await act(async () => cold.handleReturnToDraft());
  assert.equal(b.state.canonical.selection.projectId, 'q');
  assert.equal(b.state.content.resumeDraftOnReady, false);
  assert.equal(b.posts().length, 0);
});

for (const replacement of [false, true])
  // Original scenario: F04 correction cold opener replacement ${replacement}
  test(`Owner swap ${replacement}`, async (t) => {
    const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p' });
    const cold = b.state.content;
    await act(async () => b.state.content.openProjectSettings());
    await act(async () => b.state.content.stageProject({ name: 'Retired raw' }));
    const populated = b.state.content;
    await act(async () => b.state.content.discardCurrentDraft());
    b.server.version = 2;
    if (replacement) b.server.session.session.id = 'successor-session';
    await act(async () => b.state.canonical.refresh());
    const opener = b.document.createElement('button');
    b.container.append(opener);
    await act(async () => cold.openProjectSettings(opener));
    assert.equal(b.state.content.form, null);
    assert.equal(b.state.content.modalOpenerRef.current, null);
    await act(async () => b.state.content.openProjectSettings());
    await act(async () => b.state.content.stageProject({ name: 'Successor current raw' }));
    await act(async () => {
      populated.discardCurrentDraft();
      populated.resumeCurrentDraft();
      populated.closeForm();
    });
    assert.equal(b.state.content.projectValue.name, 'Successor current raw');
    assert.equal(b.state.content.form.version, 2);
    assert.equal(b.posts().length, 0);
  });

// Original scenario: F04 correction pristine Save conflict review
test('Clean409', async (t) => {
  const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p' });
  await act(async () => b.state.content.openProjectSettings());
  const initial = { ...b.state.content.projectValue };
  const fields = b.state.content.projectFormState;
  const oldSave = b.state.content.submitProjectForm;
  b.server.mutate = () =>
    Response.json({ code: 'version-conflict', current: project('p', 'a', 2) }, { status: 409 });
  await act(async () => b.state.content.submitProjectForm());
  const original = b.posts()[0];
  b.server.version = 2;
  await act(async () => b.state.canonical.reloadConflict());
  await act(async () => b.state.content.keepDraftAfterConflict());
  assert.equal(b.state.content.form.version, 2);
  assert.equal(b.state.canonical.draft.expectedVersion, 2);
  assert.deepEqual(b.state.content.projectValue, initial);
  assert.deepEqual(b.state.content.projectFormState, fields);
  assert.equal(b.posts().length, 1);
  await act(async () => oldSave());
  assert.equal(b.posts().length, 1);
  b.server.mutate = () => Response.json(project('p', 'a', 3));
  await act(async () => b.state.content.submitProjectForm());
  assert.equal(b.posts().length, 2);
  assert.equal(JSON.parse(b.posts()[1].options.body).expectedVersion, 2);
  assert.notEqual(
    b.posts()[1].options.headers['Idempotency-Key'],
    original.options.headers['Idempotency-Key'],
  );
});

for (const retirement of [401, 403, 'expiry', 'replacement'])
  // Original scenario: F04 correction queued Return ${retirement}
  test(`Return ${retirement}`, async (t) => {
    const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p' });
    await act(async () => b.state.content.openProjectCreate());
    await act(async () =>
      b.state.content.stageProject({ name: 'Queued private create', key: 'QUE' }),
    );
    b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
    await act(async () => b.state.content.submitProjectForm());
    await act(async () => b.state.content.closeForm());
    await act(async () => b.state.canonical.setView('projects', 'archived'));
    const held = b.server.holdNext('/api/v1/workspaces/a/projects');
    await act(async () => b.state.content.handleReturnToDraft());
    assert.ok(held.request);
    if (retirement === 'expiry') {
      const [expiry] = b.timers.keys();
      b.setNow(Date.parse(b.state.canonical.privateLifetime.expiresAt));
      await b.fireTimer(expiry);
    } else if (retirement === 'replacement') {
      b.server.session.session.id = 'replacement-during-return';
      await act(async () => b.state.canonical.refresh());
    }
    await act(async () =>
      held.resolve(
        typeof retirement === 'number'
          ? Response.json({ code: 'DENIED' }, { status: retirement })
          : Response.json({
              items: [],
              total: 0,
              nextCursor: null,
              capabilities: { canCreate: true },
            }),
      ),
    );
    assert.equal(b.state.content.resumeDraftOnReady, false);
    assert.equal(b.state.canonical.projectEditor, null);
    assert.equal(b.state.canonical.draft, null);
    assert.equal(b.state.content.form, null);
    assert.equal(b.posts().length, 1);
    b.server.session.session.id = 'fresh-after-retirement';
    b.server.session.session.expiresAt = new Date(Date.now() + 60_000).toISOString();
    await act(async () => b.state.canonical.refresh());
    await act(async () => b.state.content.openProjectCreate());
    await act(async () => b.state.content.stageProject({ name: 'Successor private create' }));
    await act(async () => b.state.content.closeForm());
    assert.equal(b.state.content.form, null);
    assert.equal(b.state.content.resumeDraftOnReady, false);
    assert.equal(b.state.content.projectValue.name, 'Successor private create');
    assert.equal(b.posts().length, 1);
  });

// Original scenario: F04 correction stale resume and other action exclusions
test('Old resume', async (t) => {
  const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p&task=t1' });
  const cold = b.state.content;
  const opener = b.document.createElement('button');
  b.container.append(opener);
  await act(async () => b.state.content.openProjectSettings(opener));
  await act(async () => b.state.content.stageProject({ name: 'Current rejected command' }));
  b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
  await act(async () => b.state.content.submitProjectForm());
  const command = b.state.canonical.draft;
  const before = b.state.content.projectFormState;
  const form = b.state.content.form;
  for (const ports of [cold, b.state.content]) {
    await act(async () => {
      ports.openProjectAccess();
      ports.openTaskEdit();
      ports.requestProjectArchive(false);
      ports.requestTaskArchive(false);
      ports.stageCapture('Excluded capture');
      ports.beginColumnCapture('todo');
      ports.submitCapture();
    });
  }
  await act(async () => {
    cold.openProjectSettings(b.document.body);
    cold.resumeDraft(command);
    cold.closeForm();
    cold.keepDraftAfterConflict();
  });
  assert.equal(b.state.canonical.outcome, 'invalid');
  assert.equal(b.state.content.modalOpenerRef.current, opener);
  assert.deepEqual(b.state.content.form, form);
  assert.deepEqual(b.state.content.projectFormState, before);
  assert.equal(b.state.content.captureTitle, '');
  assert.equal(b.posts().length, 1);
  const release = b.state.canonical.registerNavigationBlocker({
    getGuard: () => 'draft',
    discard: () => true,
  });
  await act(async () => {
    b.state.content.stageProject({ name: 'Blocked raw change' });
    b.state.content.projectFieldBlur('description');
  });
  assert.equal(b.state.content.projectValue.name, 'Current rejected command');
  assert.deepEqual(b.state.content.projectFormState, before);
  release();
  await act(async () => b.state.content.closeForm());
  await act(async () => b.state.content.resumeCurrentDraft());
  assert.equal(b.state.content.form.kind, 'project-edit');
  assert.equal(b.state.content.modalOpenerRef.current, null);
  assert.equal(b.state.canonical.outcome, null);
});

// Original scenario: F04 correction cold target change and Return read failure
test('Read error', async (t) => {
  const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p' });
  const cold = b.state.content;
  await act(async () => b.state.canonical.selectProject('q'));
  await act(async () => cold.openProjectSettings());
  assert.equal(b.state.content.form, null);
  await act(async () => b.state.canonical.selectProject('p'));
  await act(async () => b.state.content.openProjectSettings());
  await act(async () => b.state.content.stageProject({ name: 'Retained on failed Return' }));
  await act(async () => b.state.content.closeForm());
  await act(async () => b.state.canonical.selectProject('q'));
  const held = b.server.holdNext('/api/v1/workspaces/a/projects/p');
  await act(async () => b.state.content.resumeCurrentDraft());
  assert.ok(held.request);
  assert.equal(b.state.content.resumeDraftOnReady, true);
  assert.equal(b.state.content.form, null);
  await act(async () => held.resolve(Response.json({ code: 'READ_FAILED' }, { status: 500 })));
  assert.equal(b.state.content.resumeDraftOnReady, false);
  assert.equal(b.state.content.projectValue.name, 'Retained on failed Return');
  assert.equal(b.state.content.form, null);
  await act(async () => b.state.canonical.refresh());
  await act(async () => b.state.content.resumeCurrentDraft());
  assert.equal(b.state.content.form.kind, 'project-edit');
  assert.equal(b.state.content.projectValue.name, 'Retained on failed Return');
  assert.equal(b.posts().length, 0);
});

// Real RHF fields and current controller ports: editable text never becomes a
// command before Save, while the former staged-intent navigation contract stays.
for (const strict of [false, true])
  // Original scenario: F04 raw ownership ${strict}
  test(`Raw owner ${strict}`, async (t) => {
    const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p', strict });
    await act(async () => b.state.content.openProjectSettings());
    const initial = b.state.content.projectValue.name;
    await act(async () =>
      b.state.content.stageProject({ name: '  Private raw edit  ', description: ' Raw\ntext ' }),
    );
    await act(async () => b.state.content.projectFieldBlur('name'));
    const fixedKey = b.state.content.projectValue.key;
    const fixedVisibility = b.state.content.projectValue.visibility;
    await act(async () => b.state.content.stageProject({ key: 'REPLACED', visibility: 'private' }));
    assert.equal(b.state.content.projectValue.key, fixedKey);
    assert.equal(b.state.content.projectValue.visibility, fixedVisibility);
    assert.equal(b.state.canonical.draft, null);
    assert.equal(b.stagedCommands.length, 0);
    assert.equal(b.state.content.projectFormState.dirty, true);
    assert.equal(b.state.content.projectFormState.touchedFields.name, true);
    assert.deepEqual(Object.keys(b.state.canonical.projectEditor).sort(), [
      'epoch',
      'expiresAt',
      'generation',
      'kind',
      'projectId',
      'version',
      'workspaceId',
    ]);
    await act(async () => b.state.content.stageProject({ name: initial, description: '' }));
    assert.equal(b.state.content.projectFormState.dirty, false);
    assert.equal(
      b.state.canonical.draftGuard.kind,
      'draft',
      'reverting text retains the existing outstanding intent',
    );
    await act(async () => b.state.content.stageProject({ name: '  Private raw edit  ' }));
    await act(async () => b.state.content.closeForm());
    await act(async () => b.state.content.resumeCurrentDraft());
    assert.equal(b.state.content.projectValue.name, '  Private raw edit  ');
    assert.equal(b.state.content.form.version, 1);
    await act(async () => b.state.content.discardCurrentDraft());
    assert.equal(b.state.canonical.projectEditor, null);
    await act(async () => b.state.content.openProjectSettings());
    assert.equal(b.state.content.projectValue.name, initial);
    assert.equal(b.state.content.projectFormState.dirty, false);
    assert.equal(b.posts().length, 0);
  });

// A public stage-boundary race activates the actual sprint-style blocker after
// validation, so the real controller rejects the snapshot instead of posting its
// previously invalid command. No fake stage return or controller is installed.
// Original scenario: F04 rejected snapshot
test('Rejected stage', async (t) => {
  let block = false;
  let release;
  const b = await mountProjectInteractions(t, {
    search: '?workspace=a&project=p',
    beforeStage(canonical) {
      if (block)
        release = canonical.registerNavigationBlocker({
          getGuard: () => 'draft',
          discard: () => true,
        });
    },
  });
  await act(async () => b.state.content.openProjectSettings());
  await act(async () => b.state.content.stageProject({ name: 'Rejected old command' }));
  b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
  await act(async () => b.state.content.submitProjectForm());
  assert.equal(b.posts().length, 1);
  const original = b.state.lastCommandRef.current;
  await act(async () => b.state.content.stageProject({ name: 'New draft after rejection' }));
  block = true;
  await act(async () => b.state.content.submitProjectForm());
  assert.equal(b.posts().length, 1);
  assert.deepEqual(b.state.lastCommandRef.current, original);
  await act(async () => b.state.canonical.submit());
  assert.equal(
    b.posts().length,
    1,
    'a rejected snapshot cannot submit the incumbent through the generic port',
  );
  release();
});

// Actual lost HTTP response, closed/reopened modal and retained old callbacks:
// retry uses the original immutable wire command/key, never the RHF draft again.
// Original scenario: F04 unknown command
test('Lost retry', async (t) => {
  let snapshot;
  const b = await mountProjectInteractions(t, {
    search: '?workspace=a&project=p',
    beforeStage(_canonical, command, editor) {
      snapshot = { command, editor };
    },
  });
  await act(async () => b.state.content.openProjectSettings());
  await act(async () => b.state.content.stageProject({ name: '  Unknown project  ' }));
  const oldEdit = b.state.content.stageProject;
  const oldSubmit = b.state.content.submitProjectForm;
  b.server.mutate = () => Promise.reject(new Error('Lost project response'));
  await act(async () => b.state.content.submitProjectForm());
  const original = b.posts()[0];
  await act(async () => {
    oldEdit({ name: 'Must not replace recovery' });
    oldSubmit();
  });
  const recovery = b.state.canonical.retryTarget;
  const incumbent = b.state.canonical.draft;
  const commandRef = b.state.lastCommandRef.current;
  const fields = globalThis.structuredClone(b.state.content.projectFormState);
  const raw = { ...b.state.content.projectValue };
  assert.equal(
    b.state.canonical.projectCommandCurrent(
      b.state.canonical.getProjectCommandReceipt(),
      snapshot.editor,
      undefined,
      incumbent,
    ),
    true,
  );
  await act(async () => {
    assert.equal(b.state.canonical.stage(snapshot.command, snapshot.editor), false);
    assert.equal(b.state.canonical.stage(snapshot.command), false);
  });
  assert.equal(b.state.canonical.retryTarget, recovery);
  assert.equal(b.state.canonical.draft, incumbent);
  assert.equal(b.state.lastCommandRef.current, commandRef);
  assert.deepEqual(b.state.content.projectFormState, fields);
  assert.deepEqual(b.state.content.projectValue, raw);
  assert.equal(b.posts().length, 1);
  await act(async () => b.state.content.closeForm());
  await act(async () => b.state.content.resumeCurrentDraft());
  assert.equal(b.state.content.projectValue.name, '  Unknown project  ');
  assert.equal(b.posts().length, 1);
  b.server.mutate = () => Response.json(project('p', 'a', 2));
  await act(async () => b.state.canonical.retrySave());
  assert.equal(b.posts()[1].options.body, original.options.body);
  assert.equal(
    b.posts()[1].options.headers['Idempotency-Key'],
    original.options.headers['Idempotency-Key'],
  );
  assert.equal(b.state.canonical.projectEditor, null);
});

// A held real review becomes obsolete after another raw edit; a later explicit
// review/rebase advances metadata only. Old Save callbacks cannot use that receipt.
// Original scenario: F04 reviewed rebase
test('Rebase', async (t) => {
  const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p' });
  await act(async () => b.state.content.openProjectSettings());
  await act(async () => b.state.content.stageProject({ name: '  Reviewed raw  ' }));
  await act(async () => b.state.content.projectFieldBlur('name'));
  b.server.mutate = () =>
    Response.json({ code: 'version-conflict', current: project('p', 'a', 2) }, { status: 409 });
  await act(async () => b.state.content.submitProjectForm());
  const original = b.posts()[0];
  const held = b.server.holdNext('/api/v1/workspaces/a/projects/p');
  let review;
  await act(async () => {
    review = b.state.canonical.reloadConflict();
  });
  await act(async () => b.state.content.stageProject({ name: '  New raw after review began  ' }));
  await act(async () => {
    held.resolve(Response.json(project('p', 'a', 2)));
    await review;
  });
  await act(async () => b.state.content.keepDraftAfterConflict());
  assert.equal(b.state.content.form.version, 1);
  b.server.version = 2;
  await act(async () => b.state.canonical.reloadConflict());
  const oldSubmit = b.state.content.submitProjectForm;
  const receipt = b.state.canonical.getProjectCommandReceipt();
  const before = b.state.content.projectFormState;
  await act(async () => b.state.content.keepDraftAfterConflict());
  assert.equal(b.state.content.form.version, 2);
  assert.notEqual(b.state.canonical.getProjectCommandReceipt(), receipt);
  assert.equal(b.state.content.projectValue.name, '  New raw after review began  ');
  assert.deepEqual(b.state.content.projectFormState, before);
  assert.equal(b.posts().length, 1);
  await act(async () => oldSubmit());
  assert.equal(b.posts().length, 1);
  b.server.mutate = () => Response.json(project('p', 'a', 3));
  await act(async () => b.state.content.submitProjectForm());
  assert.equal(JSON.parse(b.posts()[1].options.body).expectedVersion, 2);
  assert.notEqual(
    b.posts()[1].options.headers['Idempotency-Key'],
    original.options.headers['Idempotency-Key'],
  );
});

// The actual controller erases the owner on terminal status, replacement and
// original expiry. Old public edit/blur/Save/Return callbacks cannot revive it.
for (const retirement of [401, 403, 'replacement', 'expiry'])
  // Original scenario: F04 retirement ${retirement}
  test(`Retire ${retirement}`, async (t) => {
    const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p' });
    await act(async () => b.state.content.openProjectSettings());
    await act(async () => b.state.content.stageProject({ name: 'Private erased text' }));
    const old = b.state.content;
    if (typeof retirement === 'number') {
      b.server.mutate = () => Response.json({ code: 'DENIED' }, { status: retirement });
      await act(async () => b.state.content.submitProjectForm());
    } else if (retirement === 'replacement') {
      b.server.session.session.id = 'replacement-session';
      await act(async () => b.state.canonical.refresh());
    } else {
      const [expiry] = b.timers.keys();
      assert.ok(expiry);
      b.setNow(Date.parse(b.state.canonical.privateLifetime.expiresAt));
      await b.fireTimer(expiry);
    }
    const count = b.posts().length;
    await act(async () => {
      old.stageProject({ name: 'Revived secret' });
      old.projectFieldBlur('name');
      old.submitProjectForm();
      old.resumeCurrentDraft();
    });
    assert.equal(b.state.canonical.projectEditor, null);
    assert.equal(b.state.canonical.draft, null);
    assert.equal(b.state.content.projectValue.name, '');
    assert.equal(b.state.content.projectFormState, null);
    assert.equal(b.posts().length, count);
  });

// Same-workspace task browsing retains a fieldless project intent. Workspace
// Stay guards reads, and a separate sprint blocker still owns its own decision.
// Original scenario: F04 navigation guards
test('Nav guards', async (t) => {
  const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p' });
  await act(async () => b.state.content.openProjectSettings());
  await act(async () => b.state.content.stageProject({ name: 'Retained across task browsing' }));
  const leave = new b.window.Event('beforeunload', { cancelable: true });
  b.window.dispatchEvent(leave);
  assert.equal(
    leave.defaultPrevented,
    true,
    'the actual beforeunload port protects the metadata-only intent',
  );
  await act(async () => b.state.content.closeForm());
  await act(async () => b.state.canonical.selectProject('q'));
  assert.equal(b.state.canonical.projectEditor.projectId, 'p');
  await act(async () => b.state.content.resumeCurrentDraft());
  assert.equal(b.state.canonical.selection.projectId, 'p');
  assert.equal(b.state.content.projectValue.name, 'Retained across task browsing');
  await act(async () => b.state.canonical.selectWorkspace('b'));
  assert.equal(b.reads('/api/v1/workspaces/b').length, 0);
  await act(async () => b.state.canonical.resolveWorkspaceNavigation('stay'));
  const release = b.state.canonical.registerNavigationBlocker({
    getGuard: () => 'draft',
    discard: () => true,
  });
  await act(async () => b.state.canonical.setSprintLocation({ view: 'sprints', sprintId: null }));
  assert.ok(b.state.canonical.integratedNavigation);
  await act(async () => b.state.canonical.resolveIntegratedNavigation('stay'));
  assert.equal(b.state.canonical.projectEditor.projectId, 'p');
  release();
  await act(async () => b.state.canonical.selectWorkspace('b'));
  await act(async () => b.state.canonical.resolveWorkspaceNavigation('discard'));
  assert.equal(b.state.canonical.projectEditor, null);
  assert.equal(b.state.content.projectValue.name, '');
});

// Public metadata registration has one identity-checked owner; a queued old
// cleanup cannot clear the successor, and foreign targets/versions are refused.
// Original scenario: F04 registration identity
test('Owner ID', async (t) => {
  const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p' });
  const lifetime = b.state.canonical.privateLifetime;
  const descriptor = {
    kind: 'project-edit',
    workspaceId: 'a',
    projectId: 'p',
    version: 1,
    generation: 'registered-second',
    epoch: lifetime.epoch,
    expiresAt: lifetime.expiresAt,
  };
  let retiredFirst = 0;
  let retiredSecond = 0;
  let first;
  let second;
  await act(async () => {
    first = b.state.canonical.registerProjectEditor({
      current: () => ({ ...descriptor, generation: 'registered-first' }),
      retire: () => retiredFirst++,
    });
    second = b.state.canonical.registerProjectEditor({
      current: () => descriptor,
      retire: () => retiredSecond++,
    });
    assert.equal(b.state.canonical.projectEditorChanged(descriptor), true);
  });
  assert.equal(retiredFirst, 1);
  await act(async () => first());
  assert.equal(b.state.canonical.projectEditor.generation, 'registered-second');
  assert.equal(
    b.state.canonical.projectEditorCurrent({ ...descriptor, projectId: 'foreign' }),
    false,
  );
  assert.equal(b.state.canonical.projectEditorCurrent({ ...descriptor, version: 2 }), false);
  await act(async () => second());
  assert.equal(retiredSecond, 1);
  assert.equal(b.state.canonical.projectEditor, null);
});

// A real held POST cannot be duplicated or edited through callbacks captured
// before pending state rendered; confirmation explicitly retires the RHF owner.
// Original scenario: F04 pending snapshot
test('Pending raw', async (t) => {
  const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p' });
  await act(async () => b.state.content.openProjectSettings());
  await act(async () => b.state.content.stageProject({ name: 'Pending original' }));
  const old = b.state.content;
  const response = deferred();
  b.server.mutate = () => response.promise;
  await act(async () => b.state.content.submitProjectForm());
  await act(async () => {
    old.stageProject({ name: 'Obsolete pending edit' });
    old.submitProjectForm();
    old.projectFieldBlur('description');
  });
  assert.equal(b.state.content.projectValue.name, 'Pending original');
  assert.equal(b.posts().length, 1);
  await act(async () => response.resolve(Response.json(project('p', 'a', 2))));
  assert.equal(b.state.content.projectValue.name, '');
  assert.equal(b.state.canonical.projectEditor, null);
  await act(async () => {
    old.stageProject({ name: 'Obsolete after success' });
    old.submitProjectForm();
    old.resumeCurrentDraft();
  });
  assert.equal(b.posts().length, 1);
  assert.equal(b.state.content.form, null);
});

// Full owner cleanup must also release the presentation's immutable recovery
// reference; retained public callbacks cannot reopen or write after unmount.
// Original scenario: F04 cleanup ports
test('Unmount', async (t) => {
  const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p' });
  await act(async () => b.state.content.openProjectSettings());
  await act(async () => b.state.content.stageProject({ name: 'Private cleanup command' }));
  b.server.mutate = () => Promise.reject(new Error('Unknown before unmount'));
  await act(async () => b.state.content.submitProjectForm());
  const old = b.state.content;
  const commandRef = b.state.lastCommandRef;
  assert.equal(commandRef.current.name, 'Private cleanup command');
  const canonical = b.state.canonical;
  const receipt = canonical.getProjectCommandReceipt();
  const editor = canonical.projectEditor;
  await b.unmount();
  assert.equal(canonical.projectCommandCurrent(receipt, editor), false);
  assert.equal(commandRef.current, null);
  await act(async () => {
    old.stageProject({ name: 'Obsolete' });
    old.projectFieldBlur('name');
    old.submitProjectForm();
    old.openProjectSettings();
    old.resumeCurrentDraft();
    old.discardCurrentDraft();
  });
  assert.equal(b.posts().length, 1);
});

for (const strict of [false, true]) {
  test(
    `edit captures version N through a real refresh to N+1; StrictMode=${strict}`,
    { timeout: 30_000 },
    async (t) => {
      const b = await mountProjectInteractions(t, {
        search: '?workspace=a&project=p&task=t1',
        strict,
      });
      assert.equal(b.state.canonical.status, 'ready');
      b.server.mutate = () => Response.json(task(1, 'a', 'p', 2));
      await act(async () => b.state.content.openTaskEdit());
      b.server.version = 2;
      await act(async () => b.state.canonical.refresh());
      assert.equal(b.state.canonical.task.version, 2);
      await act(async () => b.state.content.stageTask({ title: '  Captured version  ' }));
      assert.equal(b.state.canonical.draft, null, 'editing does not stage a command');
      assert.equal(b.state.canonical.taskForm.version, 1);
      assert.equal(b.state.canonical.taskForm.taskId, 't1');
      assert.equal(b.state.content.taskValue.title, '  Captured version  ');
      await act(async () => b.state.content.submitTaskForm());
      const post = b.posts().at(-1);
      assert.equal(JSON.parse(post.options.body).expectedVersion, 1);
      assert.equal(JSON.parse(post.options.body).title, 'Captured version');
      assert.equal(b.state.content.form, null);
      await b.framesUntilIdle();
    },
  );
}

test(
  'workspace Stay retains controlled form state and suppresses destination reads',
  { timeout: 30_000 },
  async (t) => {
    const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p&task=t1' });
    await act(async () => b.state.content.openTaskEdit());
    await act(async () => b.state.content.stageTask({ title: 'Retained workspace draft' }));
    await act(async () => b.state.canonical.selectWorkspace('b'));
    assert.equal(b.state.canonical.workspaceNavigation.workspaceId, 'b');
    assert.equal(b.state.content.form.kind, 'task-edit');
    assert.equal(b.state.content.taskValue.title, 'Retained workspace draft');
    assert.equal(b.reads('/api/v1/workspaces/b').length, 0);
    await act(async () => b.state.canonical.resolveWorkspaceNavigation('stay'));
    assert.equal(b.state.content.taskValue.title, 'Retained workspace draft');
    assert.equal(b.state.canonical.selection.workspaceId, 'a');
    assert.equal(b.window.location.search.includes('workspace=a'), true);
  },
);

// Original case description: unknown response preserves exact key and captured payload; explicit retry posts once more
test('R2 case 26', { timeout: 30_000 }, async (t) => {
  const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p&task=t1' });
  await act(async () => b.state.content.openTaskEdit());
  await act(async () => b.state.content.stageTask({ title: 'Unknown outcome' }));
  b.server.mutate = () => {
    throw new Error('Lost response at HTTP boundary');
  };
  await act(async () => b.state.content.submitTaskForm());
  assert.equal(b.state.canonical.outcome, 'error');
  assert.equal(b.state.canonical.retryTarget.expectedVersion, 1);
  const first = b.posts()[0];
  await act(async () => b.state.content.stageTask({ title: 'Must not replace recovery' }));
  assert.equal(b.state.canonical.retryTarget.fields.title, 'Unknown outcome');
  assert.equal(b.posts().length, 1);
  b.server.mutate = () => Response.json(task(1));
  await act(async () => b.state.canonical.retrySave());
  assert.equal(b.posts().length, 2);
  assert.equal(b.posts()[1].options.body, first.options.body);
  assert.equal(
    b.posts()[1].options.headers['Idempotency-Key'],
    first.options.headers['Idempotency-Key'],
  );
  await b.framesUntilIdle();
});

test(
  'pending duplicate submit cannot create another HTTP write',
  { timeout: 30_000 },
  async (t) => {
    const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p&task=t1' });
    await act(async () => b.state.content.openTaskEdit());
    await act(async () => b.state.content.stageTask({ title: 'Pending intent' }));
    const response = deferred();
    b.server.mutate = () => response.promise;
    await act(async () => b.state.content.submitTaskForm());
    assert.equal(b.state.canonical.mutationPending, 'edit-task');
    await act(async () => {
      b.state.content.submitTaskForm();
      b.state.content.submitTaskForm();
    });
    assert.equal(b.posts().length, 1);
    await act(async () => response.resolve(Response.json(task(1))));
    await b.framesUntilIdle();
  },
);

// Original case description: capture uses current list status, keeps unassigned creation and captures the chosen board column
test('R2 case 22', { timeout: 30_000 }, async (t) => {
  const b = await mountProjectInteractions(t);
  b.server.rows = 0;
  await act(async () => b.state.canonical.refresh());
  assert.equal(b.state.canonical.status, 'ready');
  await act(async () => b.state.canonical.setTaskFilters({ status: 'todo' }));
  await act(async () => b.state.content.stageCapture('  List capture  '));
  assert.equal(b.state.canonical.draft, null);
  assert.equal(b.state.canonical.taskForm.status, 'todo');
  assert.equal('assigneePrincipalId' in b.state.canonical.taskForm, false);
  await act(async () => b.state.content.discardCurrentDraft());
  await act(async () => b.state.canonical.setTaskFilters({}));
  await act(async () => b.state.canonical.setTaskLayout('board'));
  await act(async () => b.state.content.beginColumnCapture('in_progress'));
  await act(async () => b.state.content.stageCapture('Board capture'));
  assert.equal(b.state.canonical.draft, null);
  assert.equal(b.state.canonical.taskForm.status, 'in_progress');
  assert.equal(b.state.content.columnCaptureOpen, true);
  await b.framesUntilIdle();
});

// Original case description: real controller task/workspace replacement closes an off-target form; session replacement clears prior private rows
test('R2 case 02', { timeout: 30_000 }, async (t) => {
  const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p&task=t1' });
  await act(async () => b.state.content.openTaskEdit());
  await act(async () => b.state.canonical.selectTask('t2'));
  assert.equal(b.state.content.form, null);
  assert.equal(b.state.canonical.task.id, 't2');
  b.server.session = {
    ...b.server.session,
    session: { ...b.server.session.session, id: 'replacement-session' },
  };
  await act(async () => b.state.canonical.refresh());
  assert.equal(b.state.canonical.task, null);
  assert.equal(b.state.content.form, null);
  assert.equal(b.state.canonical.selection.taskId, null);
});

// Original case description: terminal lifecycle denial erases old intent and a newly opened form captures current authority
test('R2 case 23', async (t) => {
  const b = await mountProjectInteractions(t);
  b.server.mutate = () => Response.json({ code: 'FORBIDDEN' }, { status: 403 });
  await act(async () => b.state.content.requestProjectArchive(false));
  await act(async () => b.state.content.confirmLifecycle());
  assert.equal(b.state.canonical.status, 'forbidden');
  assert.equal(b.state.content.form, null);
  await act(async () => b.state.content.resumeCurrentDraft());
  assert.equal(b.state.content.form, null);
  b.server.version = 2;
  await act(async () => b.state.canonical.refresh());
  await act(async () => b.state.content.resumeCurrentDraft());
  assert.equal(b.state.content.form, null);
  await act(async () => b.state.content.requestProjectArchive(false));
  assert.equal(b.state.content.form.kind, 'project-archive');
  assert.equal(b.state.content.form.version, 2);
  b.server.mutate = () =>
    Response.json({ ...project('p', 'a', 3), archivedAt: '2026-11-06T12:00:00.000Z' });
  await act(async () => b.state.content.confirmLifecycle());
  assert.equal(JSON.parse(b.posts()[1].options.body).expectedVersion, 2);
  assert.equal(b.posts().length, 2);
  await b.framesUntilIdle();
});

for (const operation of ['project', 'task'])
  test(`captured ${operation} archive can resume under current authority and explicitly review a conflict before a new key`, async (t) => {
    const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p&task=t1' });
    if (operation === 'project')
      await act(async () => b.state.content.requestProjectArchive(false));
    else await act(async () => b.state.content.requestTaskArchive(false));
    const current = operation === 'project' ? project('p', 'a', 2) : task(1, 'a', 'p', 2);
    b.server.mutate = () => Response.json({ code: 'version-conflict', current }, { status: 409 });
    await act(async () => b.state.content.confirmLifecycle());
    assert.equal(b.state.canonical.outcome, 'conflict');
    const first = b.posts()[0];
    await act(async () => b.state.content.closeForm());
    await act(async () => b.state.content.resumeCurrentDraft());
    assert.equal(
      b.state.content.form.kind,
      operation === 'project' ? 'project-archive' : 'task-archive',
    );
    assert.equal(b.state.content.form.version, 1);
    b.server.version = 2;
    await act(async () => b.state.canonical.reloadConflict());
    assert.equal(
      b.state.content.form?.kind,
      operation === 'project' ? 'project-archive' : 'task-archive',
      'a canonical review probe cannot close the captured form',
    );
    await act(async () => b.state.content.keepDraftAfterConflict());
    await b.framesUntilIdle();
    assert.equal(b.state.canonical.draft.expectedVersion, 2);
    assert.equal(b.posts().length, 1, 'review does not resubmit');
    b.server.mutate = () =>
      Response.json({ ...current, version: 3, archivedAt: '2026-11-06T00:00:00.000Z' });
    await act(async () => b.state.content.confirmLifecycle());
    assert.equal(JSON.parse(b.posts()[1].options.body).expectedVersion, 2);
    assert.notEqual(
      b.posts()[1].options.headers['Idempotency-Key'],
      first.options.headers['Idempotency-Key'],
    );
  });

for (const kind of ['project', 'task'])
  // Public field handlers retain local text during an actual held authority GET,
  // without replacing the already captured command/version or issuing a write.
  test(`R1 ${kind} field authority`, async (t) => {
    const b = await mountProjectInteractions(t, {
      search: `?workspace=a&project=p${kind === 'task' ? '&task=t1' : ''}`,
    });
    await b.clock.advance(500);
    const isTask = kind === 'task';
    await act(async () =>
      isTask ? b.state.content.openTaskEdit() : b.state.content.openProjectSettings(),
    );
    const stage = (value) =>
      isTask
        ? b.state.content.stageTask({ title: value })
        : b.state.content.stageProject({ name: value });
    await act(async () => stage('Captured before authority read'));
    const captured = isTask ? b.state.canonical.taskForm : b.state.canonical.projectEditor;
    assert.ok(captured);
    const capturedVersion = captured.version;
    const path = `/api/v1/workspaces/a/projects/p${isTask ? '/tasks/t1' : ''}`;
    const held = b.server.holdNext(path);
    await act(async () =>
      b.server.streams.at(-1).emit({
        type: 'invalidate',
        entity: kind,
        projectId: 'p',
        id: isTask ? 't1' : 'p',
        version: 1,
      }),
    );
    assert.ok(held.request);
    assert.equal(b.state.content.formAwaitingAuthority, true);
    assert.equal(b.state.content.formAuthorized, false);
    await act(async () => stage('Typed while authority pending'));
    assert.equal(
      isTask ? b.state.content.taskValue.title : b.state.content.projectValue.name,
      'Typed while authority pending',
    );
    assert.deepEqual(
      isTask ? b.state.canonical.taskForm : b.state.canonical.projectEditor,
      captured,
    );
    assert.equal(b.state.canonical.draft, null, 'editable fields do not mirror into a command');
    assert.equal(b.posts().length, 0);
    const fresh = isTask ? task(1, 'a', 'p', 2) : project('p', 'a', 2);
    b.server.responses.set(path, fresh);
    if (isTask) {
      const page = b.server.taskPage('a');
      b.server.responses.set('/api/v1/workspaces/a/projects/p/tasks', {
        ...page,
        items: page.items.map((row) =>
          row.id === fresh.id ? { ...row, version: fresh.version } : row,
        ),
      });
    } else {
      const catalogue = b.state.canonical.projects;
      b.server.responses.set('/api/v1/workspaces/a/projects', {
        ...catalogue,
        items: catalogue.items.map((row) => (row.id === fresh.id ? fresh : row)),
      });
    }
    await act(async () => held.resolve(Response.json(fresh)));
    await act(async () => b.state.canonical.refresh());
    assert.equal(b.state.content.formAuthorized, true);
    assert.equal(b.state.content.formAwaitingAuthority, false);
    assert.equal((isTask ? b.state.canonical.task : b.state.canonical.project).version, 2);
    assert.notEqual(fresh.version, capturedVersion);
    assert.equal(
      (isTask ? b.state.canonical.tasks : b.state.canonical.projects).items.find(
        (row) => row.id === fresh.id,
      ).version,
      2,
    );
    assert.equal(b.server.version, 1, 'unrelated default entity versions are unchanged');
    if (isTask)
      assert.equal(b.state.canonical.tasks.items.find((row) => row.id === 't2').version, 1);
    assert.equal(
      isTask ? b.state.content.taskValue.title : b.state.content.projectValue.name,
      'Typed while authority pending',
    );
    b.server.mutate = () => Response.json(isTask ? task(1, 'a', 'p', 2) : project('p', 'a', 2));
    await act(async () =>
      isTask ? b.state.content.submitTaskForm() : b.state.content.submitProjectForm(),
    );
    assert.equal(b.posts().length, 1);
    assert.equal(
      b.stagedCommands.at(-1).expectedVersion,
      capturedVersion,
      'the form itself supplies the captured version before controller normalization',
    );
    assert.equal(
      b.stagedCommands.length,
      1,
      'no stage call occurs while authority is pending; fields snapshot only on Save',
    );
    const payload = JSON.parse(b.posts()[0].options.body);
    assert.equal(payload.expectedVersion, capturedVersion);
    assert.equal(isTask ? payload.title : payload.name, 'Typed while authority pending');
  });

// Original case description: column capture cancellation discards only its local command and explicit submission uses the chosen column
test('R2 case 09', async (t) => {
  const b = await mountProjectInteractions(t);
  b.server.rows = 0;
  await act(async () => b.state.canonical.refresh());
  await act(async () => b.state.canonical.setTaskLayout('board'));
  await act(async () => b.state.content.beginColumnCapture('todo'));
  await act(async () => b.state.content.stageCapture('Cancelled column title'));
  await act(async () => b.state.content.cancelColumnCapture());
  await b.framesUntilIdle();
  assert.equal(b.state.canonical.draft, null);
  assert.equal(b.state.content.captureTitle, '');
  assert.equal(b.state.content.columnCaptureOpen, false);
  assert.equal(b.posts().length, 0);
  await act(async () => b.state.content.beginColumnCapture('todo'));
  await act(async () => b.state.content.stageCapture('New column title'));
  b.server.mutate = () => Response.json({ ...task(1), status: 'todo' });
  await act(async () => b.state.content.submitColumnCapture());
  await b.framesUntilIdle();
  assert.equal(b.posts().length, 1);
  assert.equal(JSON.parse(b.posts()[0].options.body).status, 'todo');
});

// Original case description: same-session capture return restores its current scope before editable memory and replacement clears private refs
test('R2 case 03', async (t) => {
  const b = await mountProjectInteractions(t);
  await act(async () => b.state.content.stageCapture('Return to this capture'));
  await act(async () => b.state.canonical.selectTask('t1'));
  await act(async () => b.state.content.resumeCurrentDraft());
  await b.framesUntilIdle();
  assert.equal(b.state.canonical.selection.projectId, 'p');
  assert.equal(b.state.content.captureTitle, 'Return to this capture');
  b.server.session = {
    ...b.server.session,
    session: { ...b.server.session.session, id: 'new-verified-session' },
  };
  await act(async () => b.state.canonical.refresh());
  await b.framesUntilIdle();
  assert.equal(b.state.content.captureTitle, '');
  assert.equal(b.state.lastCommandRef.current, null);
  assert.equal(b.state.canonical.draft, null);
});

// Original case description: R1 W4 public task-form handler cannot stage a new command during a held canonical task probe
test('R1 W4 Save probe guard', async (t) => {
  const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p&task=t1' });
  await b.clock.advance(500);
  await act(async () => b.state.content.openTaskEdit());
  await act(async () => b.state.content.stageTask({ title: 'Typed public handler intent' }));
  const captured = b.state.canonical.draft;
  const held = b.server.holdNext('/api/v1/workspaces/a/projects/p/tasks/t1');
  await act(async () =>
    b.server.streams
      .at(-1)
      .emit({ type: 'invalidate', entity: 'task', projectId: 'p', id: 't1', version: 2 }),
  );
  assert.ok(held.request);
  assert.equal(b.state.content.formAwaitingAuthority, true);
  assert.equal(
    b.state.content.formAuthorized,
    false,
    'fresh matching authority is required even with a retained capable DTO',
  );
  await act(async () => b.state.content.submitTaskForm());
  assert.deepEqual(b.state.canonical.draft, captured);
  assert.equal(b.posts().length, 0);
  assert.equal(b.state.content.taskValue.title, 'Typed public handler intent');
  await act(async () => held.resolve(Response.json(task(1))));
  await act(async () => b.state.canonical.refresh());
  assert.equal(b.state.content.formAuthorized, true);
  await act(async () => b.state.content.submitTaskForm());
  assert.equal(b.posts().length, 1);
  assert.equal(JSON.parse(b.posts()[0].options.body).title, 'Typed public handler intent');
});

for (const restore of [false, true])
  // Original case description: R1 W4 public lifecycle handler refuses stale authority and recovers explicitly,restore=false
  // Original case description: R1 W4 public lifecycle handler refuses stale authority and recovers explicitly,restore=true
  test(`R1 W4 ${restore ? 'restore' : 'archive'} guard`, async (t) => {
    const b = await mountProjectInteractions(t, { search: '?workspace=a&project=p&task=t1' });
    const record = task(1);
    if (restore) {
      record.archivedAt = '2026-01-01T00:00:00.000Z';
      record.capabilities.canRestore = true;
      record.capabilities.canArchive = false;
    }
    b.server.responses.set('/api/v1/workspaces/a/projects/p/tasks/t1', record);
    await act(async () => b.state.canonical.refresh());
    await b.clock.advance(500);
    await act(async () => b.state.content.requestTaskArchive(restore));
    const form = b.state.content.form;
    const held = b.server.holdNext('/api/v1/workspaces/a/projects/p/tasks/t1');
    await act(async () =>
      b.server.streams
        .at(-1)
        .emit({ type: 'invalidate', entity: 'task', projectId: 'p', id: 't1', version: 2 }),
    );
    assert.ok(held.request);
    assert.equal(b.state.content.formAuthorized, false);
    await act(async () => b.state.content.confirmLifecycle());
    assert.equal(b.state.canonical.draft, null);
    assert.equal(b.posts().length, 0);
    await act(async () => held.resolve(Response.json({ code: 'unavailable' }, { status: 503 })));
    await act(async () => b.state.content.confirmLifecycle());
    assert.equal(b.state.canonical.draft, null);
    assert.equal(b.posts().length, 0);
    assert.deepEqual(b.state.content.form, form);
    await act(async () => b.state.canonical.refresh());
    assert.equal(b.state.content.formAuthorized, true);
    b.server.mutate = () => Response.json({ ...record, version: 2 });
    await act(async () => b.state.content.confirmLifecycle());
    assert.equal(b.posts().length, 1);
    assert.equal(JSON.parse(b.posts()[0].options.body).expectedVersion, 1);
  });
