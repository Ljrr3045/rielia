import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement, getByRole, deferred } from './dom-harness.mjs';
import { projectBrowser, project, task } from './project-hook-harness.mjs';
import {
  beginProjectViewObservation,
  registerProjectViewObservation,
} from './project-view-observer.mjs';

// Stylesheets and finite browser/HTTP boundaries are replaced; named public
// hook/component ports are transparently observed. The actual screen, forms,
// focus hooks, controller and transports still execute.
const css = registerHooks({
  resolve(specifier, context, next) {
    // Node ESM requires the extension; execute the real installed Next Link.
    if (specifier === 'next/link') return next('next/link.js', context);
    if (specifier.endsWith('/projects.module.css') || specifier.endsWith('/sprints.module.css'))
      return { url: new URL(specifier, context.parentURL).href, shortCircuit: true };
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url.endsWith('/projects.module.css') || url.endsWith('/sprints.module.css'))
      return { format: 'module', source: 'export default {};', shortCircuit: true };
    return next(url, context);
  },
});
const observationModules = registerProjectViewObservation();
const { ProjectsView } = await import('../../src/app/projects/projects-view.tsx');
observationModules.deregister();
css.deregister();

async function mount(
  t,
  search = '?workspace=a&project=p',
  lang = 'en',
  configure = () => {},
  observe = false,
) {
  const observation = observe ? beginProjectViewObservation() : null;
  const b = projectBrowser(t, search);
  b.server.rows = 2;
  b.replace(b.window, 'matchMedia', (media) => ({
    media,
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  const frames = new Map();
  let frame = 0;
  const restores = [
    b.replace(globalThis, 'self', b.window),
    // Next idle scheduling uses self.setTimeout and global clearTimeout.
    b.replace(b.window, 'setTimeout', globalThis.setTimeout),
    b.replace(b.window, 'clearTimeout', globalThis.clearTimeout),
    b.replace(globalThis, 'requestAnimationFrame', (callback) => {
      frames.set(++frame, callback);
      return frame;
    }),
    b.replace(globalThis, 'cancelAnimationFrame', (id) => frames.delete(id)),
    // React DOM was imported before JSDOM; its legacy input focus seam is inert.
    b.replace(b.window.HTMLElement.prototype, 'attachEvent', function () {
      this.detachEvent = () => {};
    }),
    b.replace(b.window.HTMLElement.prototype, 'detachEvent', () => {}),
  ];
  t.after(async () => {
    try {
      await b.unmount();
    } finally {
      restores.reverse().forEach((restore) => restore());
      observation?.stop();
    }
  });
  async function flush() {
    for (let count = 0; frames.size; count++) {
      assert.ok(count < 20, 'focus frames converge');
      const callbacks = [...frames.values()];
      frames.clear();
      await act(async () => callbacks.forEach((callback) => callback(0)));
    }
  }
  async function click(name, root = b.container) {
    await act(async () => getByRole(root, 'button', { name, exact: true }).click());
    await flush();
  }
  async function input(element, value) {
    await act(async () => {
      element.focus();
      Object.getOwnPropertyDescriptor(
        element instanceof b.window.HTMLTextAreaElement
          ? b.window.HTMLTextAreaElement.prototype
          : b.window.HTMLInputElement.prototype,
        'value',
      ).set.call(element, value);
      element.dispatchEvent(new b.window.KeyboardEvent('keyup', { key: 'a', bubbles: true }));
    });
  }
  configure(b);
  await b.render(createElement(ProjectsView));
  if (lang === 'en') {
    const language = getByRole(b.container, 'combobox', { name: 'Idioma' });
    await act(async () => {
      language.value = 'en';
      language.dispatchEvent(new b.window.Event('change', { bubbles: true }));
    });
  }
  await flush();
  return { ...b, flush, click, input, observation };
}

// Actual ProjectsView composition exercises registrations, props, DOM events,
// RHF state and the real controller/transport for each of the three templates.
for (const lang of ['en', 'es'])
  for (const mode of ['edit', 'quick', 'column'])
    test(`Fields ${mode} ${lang}`, async (t) => {
      const b = await mount(
        t,
        `?workspace=a&project=p${mode === 'edit' ? '&task=t1' : mode === 'column' ? '&taskLayout=board' : ''}`,
        lang,
        (browser) => {
          if (mode === 'column') board(browser);
        },
        true,
      );
      if (mode === 'edit') await b.click(lang === 'en' ? 'Edit' : 'Editar');
      if (mode === 'column')
        await b.click(lang === 'en' ? 'Add task to To do' : 'Añadir tarea a Por hacer');
      const root = mode === 'edit' ? getByRole(b.container, 'dialog') : b.container;
      const input = getByRole(root, 'textbox', {
        name:
          mode === 'edit'
            ? /^Title|^Título/
            : mode === 'quick'
              ? /New task title|Título de la nueva tarea/
              : /New task title in|Título de la nueva tarea en/,
      });
      const submit =
        lang === 'en'
          ? mode === 'edit'
            ? 'Save changes'
            : 'Create task'
          : mode === 'edit'
            ? 'Guardar cambios'
            : 'Crear tarea';
      assert.equal(input.value, mode === 'edit' ? 'Task 1' : '');
      await b.input(input, ' ');
      await act(async () => input.blur());
      await b.click(submit, root);
      assert.equal(input.getAttribute('aria-invalid'), 'true');
      assert.equal(b.posts().length, 0);
      const before = b.observation.content.taskFormState;
      assert.equal(before.dirty, true);
      assert.equal(before.touchedFields.title, true);
      assert.equal(before.errors.title.type, 'required');
      await b.input(input, '  Raw title  ');
      assert.equal(input.getAttribute('aria-invalid'), 'false');
      assert.equal(b.observation.hook.draft, null);
      assert.equal(
        b.observation.content.taskFormState.defaults.title,
        mode === 'edit' ? 'Task 1' : '',
      );
      if (mode === 'edit') {
        await b.input(
          getByRole(root, 'textbox', { name: /^Description|^Descripción/ }),
          '  Markdown\nkept  ',
        );
        for (const [name, value] of [
          [/Status|Estado/, 'todo'],
          [/Type|Tipo/, 'bug'],
          [/Priority|Prioridad/, 'high'],
        ]) {
          const select = getByRole(root, 'combobox', { name });
          await act(async () => {
            select.value = value;
            select.dispatchEvent(new b.window.Event('change', { bubbles: true }));
            select.blur();
          });
        }
        const date = root.querySelector('input[type=date]');
        await b.input(date, '2027-01-09');
      }
      const held = deferred();
      b.server.mutate = () => held.promise;
      await b.click(submit, root);
      assert.equal(mode === 'quick' ? !input.isConnected : input.disabled, true);
      assert.equal(b.posts().length, 1);
      const original = b.posts()[0];
      const body = JSON.parse(original.options.body);
      assert.equal(body.title, 'Raw title');
      if (mode === 'edit') {
        assert.equal(body.expectedVersion, 1);
        assert.equal(body.description, '  Markdown\nkept  ');
        assert.equal(body.type, 'bug');
        assert.equal(body.priority, 'high');
        assert.equal(body.dueDate, '2027-01-09');
      } else {
        assert.equal(body.status, mode === 'column' ? 'todo' : 'backlog');
        assert.equal('assigneePrincipalId' in body, false);
      }
      await act(async () => held.reject(new Error('lost response')));
      await b.flush();
      assert.equal(b.observation.hook.retryTarget.fields.title, 'Raw title');
      assert.equal(
        b.observation.content.captureTitle || b.observation.content.taskValue.title,
        '  Raw title  ',
      );
      const followup = b.server.holdNext(
        (request) =>
          b.posts().length === 2 &&
          request.options.method !== 'POST' &&
          request.url === '/api/v1/workspaces/a/projects/p',
      );
      b.server.mutate = () => Response.json({ ...task(1, 'a', 'p', 2), title: 'Raw title' });
      await b.click(
        lang === 'en' ? 'Retry' : 'Reintentar',
        mode === 'edit' ? getByRole(b.container, 'dialog') : b.container,
      );
      assert.equal(b.posts().length, 2);
      assert.ok(followup.request);
      await act(async () =>
        followup.resolve(Response.json({ code: 'UNAVAILABLE' }, { status: 503 })),
      );
      await b.flush();
      assert.equal(b.observation.hook.outcome, 'success');
      assert.equal(b.observation.hook.retryTarget, null);
      assert.match(b.container.textContent, /could not refresh|No pudimos actualizar/);
      assert.equal(b.posts()[1].options.body, original.options.body);
      assert.equal(
        b.posts()[1].options.headers['Idempotency-Key'],
        original.options.headers['Idempotency-Key'],
      );
      assert.equal(b.observation.hook.taskForm, null);
      assert.equal(b.observation.content.taskFormState, null);
      assert.equal(b.observation.content.captureTitle, '');
    });
function board(b, total = 2) {
  b.server.taskPage = (workspaceId = 'a', cursor = false) => {
    const status =
      new URL(b.requests.at(-1).url, b.window.location.origin).searchParams.get('status') ??
      'backlog';
    if (status === b.server.failedBoardStatus)
      throw new Error('Finite native board-column failure');
    const count = status === 'backlog' ? total : 0;
    const offset = cursor ? 100 : 0;
    return {
      items: Array.from({ length: Math.max(0, Math.min(100, count - offset)) }, (_, i) => ({
        ...task(offset + i + 1, workspaceId),
        title: `Board task ${offset + i + 1}`,
        status,
      })),
      total,
      nextCursor: offset + 100 < count ? 'board-tail' : null,
      capabilities: { canCreate: true },
      orderVersion: 1,
      columnCounts: { backlog: total, todo: 0, in_progress: 0, done: 0, canceled: 0 },
      selectedAssignee: null,
    };
  };
}

function twoProjects(b) {
  board(b, 0);
  for (const projectId of ['p', 'q']) {
    b.server.responses.set(`/api/v1/workspaces/a/projects/${projectId}/planning`, {
      workspaceId: 'a',
      projectId,
      projectVersion: 1,
      sprintRevision: 4,
      mode: 'scrum',
      timeZone: 'UTC',
      pointScale: [0, 1, 2, 5],
      archivedAt: null,
      capabilities: { canConfigurePlanning: true, canCreateSprint: true },
    });
    b.server.responses.set(`/api/v1/workspaces/a/projects/${projectId}/sprints`, {
      workspaceId: 'a',
      projectId,
      projectVersion: 1,
      revision: 4,
      items: [],
      total: 0,
      nextCursor: null,
      capabilities: { canCreate: true },
    });
  }
  b.server.responses.set('/api/v1/workspaces/a/projects', {
    items: [project(), { ...project('q'), key: 'ALT' }],
    total: 2,
    nextCursor: null,
    capabilities: { canCreate: true },
  });
  b.server.responses.set('/api/v1/workspaces/a/projects/q', { ...project('q'), key: 'ALT' });
  b.server.responses.set('/api/v1/workspaces/a/projects/q/assignees', {
    workspaceId: 'a',
    projectId: 'q',
    items: [],
    total: 0,
    nextCursor: null,
  });
  b.server.responses.set('/api/v1/workspaces/a/projects/q/tasks', {
    items: [],
    total: 0,
    nextCursor: null,
    capabilities: { canCreate: true },
    orderVersion: 1,
    columnCounts: { backlog: 0, todo: 0, in_progress: 0, done: 0, canceled: 0 },
    selectedAssignee: null,
  });
}

// Actual sidebar navigation and the rendered Return action must retain the same
// column owner and submitted command across projects, including raw RHF state.
for (const mode of ['column', 'quick'])
  test(`Project Return ${mode}`, async (t) => {
    const b = await mount(
      t,
      mode === 'column'
        ? '?workspace=a&project=p&taskLayout=board&column=todo'
        : '?workspace=a&project=p&status=todo',
      'en',
      twoProjects,
      true,
    );
    if (mode === 'column') await b.click('Add task to To do');
    const titleLabel = mode === 'column' ? 'New task title in To do' : 'New task title';
    let input = getByRole(b.container, 'textbox', { name: titleLabel });
    await b.input(input, '  Project return raw  ');
    await act(async () => input.blur());
    b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
    await b.click('Create task', input.form);
    const owner = b.observation.hook.taskForm;
    const state = globalThis.structuredClone(b.observation.content.taskFormState);
    const command = b.observation.hook.draft;
    const original = b.posts()[0];
    const receipt = b.observation.hook.getTaskFormReceipt();
    assert.equal(owner.surface, mode);
    assert.equal(owner.status, 'todo');
    assert.equal(JSON.parse(original.options.body).status, 'todo');
    await act(async () => getByRole(b.container, 'link', { name: /Project q\s*ALT/ }).click());
    await b.flush();
    assert.equal(b.observation.hook.selection.projectId, 'q');
    assert.equal(b.observation.hook.resources.assignees.status, 'ready');
    assert.equal(b.observation.hook.taskForm, owner);
    assert.equal(b.observation.content.taskFormState, null);
    assert.equal(b.observation.content.captureTitle, '');
    assert.equal(b.observation.hook.taskFormCurrent(owner), true);
    assert.equal(b.observation.hook.getTaskFormReceipt(), receipt);
    if (mode === 'quick')
      await act(async () => {
        const status = getByRole(b.container, 'combobox', { name: 'Status', exact: true });
        status.value = 'backlog';
        status.dispatchEvent(new b.window.Event('change', { bubbles: true }));
      });
    await b.flush();
    await b.click('Return to draft');
    assert.equal(b.observation.hook.selection.projectId, 'p');
    assert.equal(b.observation.hook.taskView.layout, mode === 'column' ? 'board' : 'list');
    assert.equal(b.observation.hook.taskView.column, 'todo');
    input = getByRole(b.container, 'textbox', { name: titleLabel });
    assert.equal(input.value, '  Project return raw  ');
    assert.equal(b.document.activeElement === input, true);
    assert.equal(b.observation.hook.taskForm, owner);
    assert.equal(b.observation.content.captureStatus, 'todo');
    assert.deepEqual(b.observation.content.taskFormState, state);
    assert.equal(b.observation.hook.draft, command);
    assert.equal(b.observation.hook.getTaskFormReceipt(), receipt);
    assert.equal(b.posts().length, 1);
    assert.equal(b.posts()[0].options.body, original.options.body);
    assert.equal(
      b.posts()[0].options.headers['Idempotency-Key'],
      original.options.headers['Idempotency-Key'],
    );
  });

// A Return read can finish after later navigation, explicit discard and a new
// capture. Its old response must not restore fields, retire or focus that successor.
test('Project Return late read', async (t) => {
  const b = await mount(
    t,
    '?workspace=a&project=p&taskLayout=board&column=todo',
    'en',
    twoProjects,
    true,
  );
  await b.click('Add task to To do');
  await b.input(
    getByRole(b.container, 'textbox', { name: 'New task title in To do' }),
    'Original p',
  );
  b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
  await b.click('Create task');
  const owner = b.observation.hook.taskForm;
  const goAlternate = async () => {
    await act(async () => getByRole(b.container, 'link', { name: /Project q\s*ALT/ }).click());
    await b.flush();
  };
  await goAlternate();
  const held = b.server.holdNext('/api/v1/workspaces/a/projects/p');
  await b.click('Return to draft');
  assert.ok(held.request);
  assert.equal(b.observation.hook.selection.projectId, 'p');
  assert.equal(b.observation.hook.status, 'loading');
  await act(async () => b.window.history.back());
  await b.clock.advance(0);
  await b.flush();
  assert.equal(b.observation.hook.selection.projectId, 'q');
  await b.click('Dismiss notice');
  await b.click('Discard draft');
  const successorInput = getByRole(b.container, 'textbox', { name: 'New task title' });
  await b.input(successorInput, 'Successor q');
  const successor = b.observation.hook.taskForm;
  const state = globalThis.structuredClone(b.observation.content.taskFormState);
  assert.notEqual(successor.generation, owner.generation);
  assert.equal(successor.projectId, 'q');
  await act(async () => held.resolve(Response.json(project())));
  await b.flush();
  assert.equal(b.observation.hook.selection.projectId, 'q');
  assert.equal(b.observation.hook.taskForm, successor);
  assert.equal(successorInput.value, 'Successor q');
  assert.equal(b.document.activeElement === successorInput, true);
  assert.deepEqual(b.observation.content.taskFormState, state);
  assert.equal(b.observation.hook.draft, null);
  assert.equal(b.posts().length, 1);
});

// An unpublished quick owner may hold validation state without a staged intent.
// Deliberately switching layout retires it before an independent column opens.
test('Pristine quick layout', async (t) => {
  const b = await mount(t, '?workspace=a&project=p', 'en', twoProjects, true);
  const input = getByRole(b.container, 'textbox', { name: 'New task title' });
  await b.click('Create task', input.form);
  await act(async () => {
    input.focus();
    input.blur();
  });
  assert.equal(input.getAttribute('aria-invalid'), 'true');
  assert.equal(b.observation.content.taskFormState.errors.title.type, 'required');
  assert.equal(b.observation.content.taskFormState.touchedFields.title, true);
  assert.equal(b.observation.content.taskFormState.dirty, false);
  assert.equal(b.observation.hook.taskForm, null);
  assert.equal(b.observation.hook.draft, null);
  await b.click('Board');
  assert.equal(input.isConnected, false);
  assert.equal(b.observation.content.taskFormState, null);
  await b.click('Add task to To do');
  const column = getByRole(b.container, 'textbox', { name: 'New task title in To do' });
  assert.equal(column.value, '');
  assert.equal(column.getAttribute('aria-invalid'), 'false');
  assert.deepEqual(b.observation.content.taskFormState.errors, {});
  assert.deepEqual(b.observation.content.taskFormState.touchedFields, {});
  assert.deepEqual(b.observation.content.taskFormState.defaults, { title: '' });
  assert.equal(b.observation.content.taskFormState.dirty, false);
  assert.equal(b.posts().length, 0);
});

// Real assignee paging keeps current raw fields and excludes unavailable selection.
test('Task assignee pages', async (t) => {
  const path = '/api/v1/workspaces/a/projects/p/assignees';
  const person = { principalId: 'agent-one', name: 'Builder', kind: 'agent', active: true };
  const b = await mount(
    t,
    '?workspace=a&project=p&task=t1',
    'en',
    (browser) => {
      browser.server.responses.set(path, {
        workspaceId: 'a',
        projectId: 'p',
        items: [],
        total: 1,
        nextCursor: 'tail',
      });
    },
    true,
  );
  await b.click('Edit');
  let dialog = getByRole(b.container, 'dialog');
  const title = getByRole(dialog, 'textbox', { name: /^Title/ });
  await b.input(title, 'Raw with paging');
  const held = b.server.holdNext(path);
  await b.click('Load more people', dialog);
  assert.equal(b.posts().length, 0);
  await act(async () => held.resolve(Response.json({ code: 'UNAVAILABLE' }, { status: 503 })));
  await b.flush();
  assert.equal(title.value, 'Raw with paging');
  const retry = b.server.holdNext(path);
  await b.click('Retry loading', dialog);
  await act(async () =>
    retry.resolve(
      Response.json({
        workspaceId: 'a',
        projectId: 'p',
        items: [person],
        total: 1,
        nextCursor: null,
      }),
    ),
  );
  await b.flush();
  dialog = getByRole(b.container, 'dialog');
  const select = getByRole(dialog, 'combobox', { name: 'Assignee' });
  assert.equal(select.disabled, false);
  await act(async () => {
    select.focus();
    select.value = person.principalId;
    select.dispatchEvent(new b.window.Event('change', { bubbles: true }));
    select.blur();
  });
  assert.equal(b.observation.content.taskValue.assigneePrincipalId, person.principalId);
  assert.equal(b.observation.content.taskFormState.touchedFields.assigneePrincipalId, true);
  b.server.mutate = () => Response.json(task(1, 'a', 'p', 2));
  await b.click('Save changes', dialog);
  assert.equal(JSON.parse(b.posts()[0].options.body).assigneePrincipalId, person.principalId);
});

// Submitted edit recovery uses the real banner, command identity and RHF owner.
// Browsing another detail exercises collection-derived labels without DTO hydration.
test('Submitted task Return', async (t) => {
  const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', undefined, true);
  await b.click('Edit');
  let dialog = getByRole(b.container, 'dialog', { name: 'Edit task' });
  await b.input(getByRole(dialog, 'textbox', { name: /^Title/ }), '  Rejected raw  ');
  await act(async () => getByRole(dialog, 'textbox', { name: /^Title/ }).blur());
  b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
  await b.click('Save changes', dialog);
  const command = b.observation.hook.draft;
  const state = globalThis.structuredClone(b.observation.content.taskFormState);
  const original = b.posts()[0];
  assert.equal(command.fields.title, 'Rejected raw');
  await b.click('Cancel', dialog);
  assert.equal(b.container.querySelector('[data-project-form-modal]'), null);
  await act(async () => b.observation.hook.selectTask('t2'));
  await b.flush();
  assert.match(b.container.textContent, /QA-1.*Task 1/s);
  await b.click('Return to draft');
  dialog = getByRole(b.container, 'dialog', { name: 'Edit task' });
  assert.equal(b.observation.hook.selection.taskId, 't1');
  assert.equal(getByRole(dialog, 'textbox', { name: /^Title/ }).value, '  Rejected raw  ');
  assert.deepEqual(b.observation.content.taskFormState, state);
  assert.equal(b.observation.hook.draft, command);
  assert.equal(b.observation.content.form.version, 1);
  assert.equal(b.posts().length, 1);
  assert.equal(b.posts()[0].options.body, original.options.body);
  assert.equal(
    b.posts()[0].options.headers['Idempotency-Key'],
    original.options.headers['Idempotency-Key'],
  );
  await b.click('Cancel', dialog);
  await b.click('Return to draft');
  assert.equal(
    getByRole(getByRole(b.container, 'dialog'), 'textbox', { name: /^Title/ }).value,
    '  Rejected raw  ',
  );
  assert.equal(b.posts().length, 1);
});

// The same TaskDetail Edit action reopens a rejected submitted owner after Cancel.
// Reopening retains RHF state and the captured command without staging another write.
test('Submitted task Edit reopen', async (t) => {
  const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', undefined, true);
  await b.click('Edit');
  let dialog = getByRole(b.container, 'dialog', { name: 'Edit task' });
  let title = getByRole(dialog, 'textbox', { name: /^Title/ });
  await b.input(title, ' ');
  await act(async () => title.blur());
  await b.click('Save changes', dialog);
  assert.equal(b.observation.content.taskFormState.errors.title.type, 'required');
  assert.equal(b.posts().length, 0);
  await b.input(title, '  Reopen rejected raw  ');
  await act(async () => title.blur());
  b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
  await b.click('Save changes', dialog);
  const command = b.observation.hook.draft;
  const owner = b.observation.hook.taskForm;
  const state = globalThis.structuredClone(b.observation.content.taskFormState);
  const value = globalThis.structuredClone(b.observation.content.taskValue);
  const original = b.posts()[0];
  assert.equal(owner.kind, 'task-edit');
  assert.equal(owner.version, 1);
  assert.equal(state.defaults.title, 'Task 1');
  assert.equal(state.dirty, true);
  assert.equal(state.dirtyFields.title, true);
  assert.equal(state.touchedFields.title, true);
  assert.deepEqual(state.errors, {});
  assert.equal(command.fields.title, 'Reopen rejected raw');
  assert.equal(command.expectedVersion, 1);
  await b.click('Cancel', dialog);
  assert.equal(b.container.querySelector('[data-project-form-modal]'), null);
  assert.equal(b.observation.hook.selection.taskId, 't1');
  assert.equal(b.observation.hook.taskForm, owner);
  await b.click('Edit');
  dialog = getByRole(b.container, 'dialog', { name: 'Edit task' });
  title = getByRole(dialog, 'textbox', { name: /^Title/ });
  assert.equal(title.value, '  Reopen rejected raw  ');
  assert.deepEqual(b.observation.content.taskValue, value);
  assert.deepEqual(b.observation.content.taskFormState, state);
  assert.equal(b.observation.hook.taskForm, owner);
  assert.equal(b.observation.hook.taskForm.generation, owner.generation);
  assert.equal(b.observation.content.form.version, owner.version);
  assert.equal(b.observation.hook.draft, command);
  assert.equal(b.posts().length, 1);
  assert.equal(b.posts()[0].options.body, original.options.body);
  assert.equal(
    b.posts()[0].options.headers['Idempotency-Key'],
    original.options.headers['Idempotency-Key'],
  );
});

// Real comparison controls review canonical task fields, keep local raw/defaults,
// and require a later deliberate Save with the reviewed version and a new key.
test('Task comparison controls', async (t) => {
  const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', undefined, true);
  await b.click('Edit');
  let dialog = getByRole(b.container, 'dialog');
  await b.input(getByRole(dialog, 'textbox', { name: /^Title/ }), '  Local comparison  ');
  await act(async () => getByRole(dialog, 'textbox', { name: /^Title/ }).blur());
  const fields = globalThis.structuredClone(b.observation.content.taskFormState);
  b.server.mutate = () =>
    Response.json(
      { code: 'version-conflict', current: { ...task(1, 'a', 'p', 2), title: 'Other writer' } },
      { status: 409 },
    );
  await b.click('Save changes', dialog);
  assert.equal(b.posts().length, 1);
  assert.match(dialog.textContent, /Other writer/);
  const first = b.posts()[0];
  await b.click('Keep my draft', dialog);
  assert.equal(b.observation.content.form.version, 2);
  assert.equal(getByRole(dialog, 'textbox', { name: /^Title/ }).value, '  Local comparison  ');
  assert.deepEqual(b.observation.content.taskFormState, fields);
  assert.equal(b.posts().length, 1);
  b.server.mutate = () => Response.json(task(1, 'a', 'p', 3));
  await b.click('Save changes', dialog);
  assert.equal(JSON.parse(b.posts()[1].options.body).expectedVersion, 2);
  assert.equal(JSON.parse(b.posts()[1].options.body).title, 'Local comparison');
  assert.notEqual(
    b.posts()[1].options.headers['Idempotency-Key'],
    first.options.headers['Idempotency-Key'],
  );
  assert.equal(b.container.querySelector('[data-project-form-modal]'), null);
});

// The real board remounts its capture input after the active-view Return;
// autofocus belongs to that input, not a quick-capture placeholder ref.
test('Column active Return focus', async (t) => {
  const b = await mount(
    t,
    '?workspace=a&project=p&taskLayout=board&column=todo',
    'en',
    (browser) => board(browser, 0),
    true,
  );
  await b.click('Add task to To do');
  let input = getByRole(b.container, 'textbox', { name: 'New task title in To do' });
  await b.input(input, '  Original column  ');
  b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
  await b.click('Create task');
  const command = b.observation.hook.draft;
  const fields = globalThis.structuredClone(b.observation.content.taskFormState);
  await act(async () => b.observation.hook.setView('tasks', 'archived'));
  await b.flush();
  assert.equal(input.isConnected, false);
  await act(async () => b.observation.content.handleReturnToDraft());
  await b.flush();
  input = getByRole(b.container, 'textbox', { name: 'New task title in To do' });
  assert.equal(input.value, '  Original column  ');
  assert.equal(
    b.document.activeElement === input,
    true,
    'actual column input receives focus; active=' +
      b.document.activeElement.tagName +
      ' ' +
      b.document.activeElement.textContent.slice(0, 90),
  );
  assert.equal(b.observation.hook.views.tasks, 'active');
  assert.equal(b.observation.hook.draft, command);
  assert.deepEqual(b.observation.content.taskFormState, fields);
  assert.equal(command.fields.status, 'todo');
  assert.equal(b.posts().length, 1);
});
