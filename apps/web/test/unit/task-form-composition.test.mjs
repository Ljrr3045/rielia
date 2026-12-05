import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { act, createElement, getByRole, queryByRole, deferred } from './dom-harness.mjs';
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
const { TaskDiscoveryBar, TaskCreateShortcut } =
  await import('../../src/app/projects/task-discovery.tsx');
const { LocaleProvider } = await import('../../src/app/projects/project-ui.tsx');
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

for (const lang of ['en', 'es'])
  test(`F10 search and chooser ${lang}`, async (t) => {
    const path = '/api/v1/workspaces/a/task-discovery';
    const result = (q = '') => ({
      workspaceId: 'a',
      principalId: 'domain-human',
      revision: 'a'.repeat(64),
      query: { scope: 'search', q, view: 'active', filters: {} },
      items: [],
      total: 0,
      nextCursor: null,
    });
    const b = await mount(
      t,
      '?workspace=a&taskScope=search',
      lang,
      (browser) => {
        browser.server.responses.set(path, result());
      },
      true,
    );
    const search = getByRole(b.container, 'searchbox');
    const reads = () =>
      b.requests.filter((r) => new URL(r.url, b.window.location.origin).pathname === path);
    const initial = reads().length;
    await b.input(search, '   ');
    await b.click(lang === 'en' ? 'Search' : 'Buscar');
    assert.equal(reads().length, initial);
    assert.equal(search.value, '   ');
    await b.input(search, '  literal query  ');
    b.server.responses.set(path, result('literal query'));
    await b.click(lang === 'en' ? 'Search' : 'Buscar');
    assert.equal(
      new URL(reads().at(-1).url, b.window.location.origin).searchParams.get('q'),
      'literal query',
    );
    assert.equal(new URL(b.window.location.href).searchParams.get('q'), 'literal query');
    assert.equal(getByRole(b.container, 'searchbox').value, 'literal query');
    assert.equal(b.observation.stages.length, 0);
    assert.equal(b.posts().length, 0);
    await b.input(getByRole(b.container, 'searchbox'), 'Unsubmitted search draft');
    b.window.history.pushState({}, '', '/projects?workspace=a&taskScope=search');
    b.server.responses.set(path, result());
    await b.event('popstate');
    await b.flush();
    assert.equal(getByRole(b.container, 'searchbox').value, '');
    const details = b.container.querySelector('details form select').closest('details');
    await act(async () => {
      details.open = true;
    });
    const chooser = getByRole(details, 'combobox');
    assert.equal(chooser.value, 'p');
    await b.click(lang === 'en' ? 'Open quick capture' : 'Abrir captura', details);
    assert.equal(b.observation.hook.selection.projectId, 'p');
    assert.equal(b.observation.hook.draft, null);
    assert.equal(b.observation.content.taskFormState, null);
    assert.equal(b.observation.stages.length, 0);
    const title = getByRole(b.container, 'textbox', {
      name: /New task title|Título de la nueva tarea/,
    });
    assert.equal(b.document.activeElement, title);
    assert.equal(b.posts().length, 0);
    await b.input(title, 'From discovery chooser');
    await b.click(lang === 'en' ? 'Create task' : 'Crear tarea');
    assert.equal(b.posts().length, 1);
    assert.equal(JSON.parse(b.posts()[0].options.body).title, 'From discovery chooser');
  });

test('F10 current eligibility and resets', async (t) => {
  const b = projectBrowser(t);
  b.replace(b.window, 'matchMedia', (media) => ({
    media,
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  const chosen = [];
  const searched = [];
  const projects = [
    project('p'),
    project('q'),
    { ...project('archived'), archivedAt: '2026-01-01' },
    { ...project('read'), capabilities: { ...project('read').capabilities, canEdit: false } },
  ];
  let catalogue = projects;
  let disabled = false;
  let query = 'original';
  const render = () =>
    b.render(
      createElement(
        LocaleProvider,
        { lang: 'en' },
        createElement(TaskCreateShortcut, {
          projects: catalogue,
          disabled,
          onChoose: (id) => chosen.push(id),
        }),
        createElement(TaskDiscoveryBar, {
          scope: 'search',
          query,
          projectId: null,
          projects: catalogue,
          selectedProjectName: null,
          filters: {},
          archived: false,
          disabled,
          onSearch: (q) => searched.push(q),
          onScope() {},
          onFilters() {},
          onProject() {},
          onClearFilters() {},
          onToggleArchive() {},
        }),
      ),
    );
  await render();
  const select = b.container.querySelector('details form select');
  assert.deepEqual(
    [...select.options].map((o) => o.value),
    ['p', 'q'],
  );
  await act(async () => {
    select.value = 'q';
    select.dispatchEvent(new b.window.Event('change', { bubbles: true }));
  });
  await render();
  assert.equal(select.value, 'q');
  catalogue = [projects[0], projects[2], projects[3]];
  await render();
  assert.equal(select.value, 'p');
  disabled = true;
  await render();
  assert.equal(select.disabled, true);
  await act(async () =>
    select
      .closest('form')
      .dispatchEvent(new b.window.Event('submit', { bubbles: true, cancelable: true })),
  );
  const input = getByRole(b.container, 'searchbox');
  await act(async () =>
    input
      .closest('form')
      .dispatchEvent(new b.window.Event('submit', { bubbles: true, cancelable: true })),
  );
  assert.deepEqual(chosen, []);
  assert.deepEqual(searched, []);
  disabled = false;
  query = 'externally changed';
  await render();
  assert.equal(input.value, query);
  catalogue = projects.slice(2);
  await render();
  assert.equal(b.container.querySelector('details form'), null);
  assert.match(b.container.textContent, /no visible editable projects/);
});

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

// PR81 C1: the actual confirmation is a deliberate acknowledged command; a lost
// response retries that exact child/version/body/key rather than rebuilding fields.
test('C1 acknowledged close', async (t) => {
  const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', twoProjects, true);
  await b.click('Edit');
  const dialog = getByRole(b.container, 'dialog');
  await act(async () => {
    const status = getByRole(dialog, 'combobox', { name: 'Status', exact: true });
    status.value = 'done';
    status.dispatchEvent(new b.window.Event('change', { bubbles: true }));
  });
  b.server.mutate = () =>
    Response.json(
      {
        code: 'open-children',
        current: task(),
        closeWarning: { open: 2, archivedOpen: 1, childrenVersion: 7 },
      },
      { status: 409 },
    );
  await b.click('Save changes', dialog);
  const original = b.posts()[0];
  b.server.mutate = () => {
    throw new Error('Lost acknowledged response');
  };
  await b.click('Close parent and keep children open', dialog);
  assert.equal(b.posts().length, 2);
  const acknowledged = b.posts()[1];
  assert.equal(JSON.parse(acknowledged.options.body).acknowledgedChildrenVersion, 7);
  assert.equal(JSON.parse(acknowledged.options.body).expectedVersion, 1);
  assert.equal(JSON.parse(acknowledged.options.body).status, 'done');
  assert.notEqual(
    acknowledged.options.headers['Idempotency-Key'],
    original.options.headers['Idempotency-Key'],
  );
  b.server.mutate = () => Response.json({ ...task(1, 'a', 'p', 2), status: 'done' });
  await b.click('Retry', dialog);
  assert.equal(b.posts().length, 3);
  assert.equal(b.posts()[2].options.body, acknowledged.options.body);
  assert.equal(
    b.posts()[2].options.headers['Idempotency-Key'],
    acknowledged.options.headers['Idempotency-Key'],
  );
  assert.equal(b.observation.hook.outcome, 'success');
});

// W1: closing through the actual dialog while verification masks projections
// must retain the same editor and RHF state, including a submitted command.
for (const submitted of [false, true])
  test(`W1 masked close ${submitted}`, async (t) => {
    const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', twoProjects, true);
    await b.click('Edit');
    let dialog = getByRole(b.container, 'dialog');
    const title = getByRole(dialog, 'textbox', { name: /^Title/ });
    await b.input(title, submitted ? '  Submitted private  ' : ' ');
    await act(async () => title.blur());
    b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
    await b.click('Save changes', dialog);
    const owner = b.observation.hook.taskForm;
    const command = b.observation.hook.draft;
    const fields = globalThis.structuredClone(b.observation.content.taskFormState);
    const held = b.server.holdNext('/api/v1/identity/session');
    await act(async () => b.window.dispatchEvent(new b.window.Event('focus')));
    assert.equal(b.observation.hook.privateLifetime.verified, false);
    await b.click('Cancel', dialog);
    await act(async () => held.resolve(Response.json(b.server.session)));
    await b.flush();
    await b.click('Return to draft');
    dialog = getByRole(b.container, 'dialog');
    assert.equal(
      getByRole(dialog, 'textbox', { name: /^Title/ }).value,
      submitted ? '  Submitted private  ' : ' ',
    );
    assert.deepEqual(b.observation.content.taskFormState, fields);
    assert.equal(b.observation.hook.taskForm, owner);
    assert.equal(b.observation.hook.draft, command);
    assert.equal(b.posts().length, submitted ? 1 : 0);
    await b.click('Close', dialog);
    await b.click('Discard draft');
    assert.equal(b.observation.hook.taskForm, null);
    assert.equal(b.observation.hook.draft, null);
    assert.equal(b.observation.content.taskFormState, null);
  });

// W2: an origin column is retained in recovery, never rendered or cancellable on
// a different project's board, and both origin/destination stale callbacks deny.
for (const submitted of [false, true])
  test(`W2 destination board ${submitted}`, async (t) => {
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
      'Origin raw',
    );
    if (submitted) {
      b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
      await b.click(
        'Create task',
        getByRole(b.container, 'textbox', { name: 'New task title in To do' }).form,
      );
    }
    const command = b.observation.hook.draft;
    const origin = b.observation.content;
    const owner = b.observation.hook.taskForm;
    await act(async () => getByRole(b.container, 'link', { name: /Project q\s*ALT/ }).click());
    await b.flush();
    await b.click('Board');
    assert.equal(
      queryByRole(b.container, 'textbox', { name: 'New task title in To do' }) === null,
      true,
    );
    assert.equal(
      queryByRole(b.container, 'button', { name: 'Cancel', exact: true }) === null,
      true,
    );
    const destination = b.observation.content;
    await act(async () => {
      origin.cancelColumnCapture();
      destination.cancelColumnCapture();
    });
    assert.equal(b.observation.hook.taskForm, owner);
    await b.click('Return to draft');
    assert.equal(b.observation.hook.selection.projectId, 'p');
    const input = getByRole(b.container, 'textbox', { name: 'New task title in To do' });
    assert.equal(input.value, 'Origin raw');
    assert.equal(b.document.activeElement === input, true);
    await act(async () => destination.cancelColumnCapture());
    assert.equal(b.observation.hook.taskForm, owner);
    assert.equal(b.observation.hook.draft, command);
    assert.equal(b.posts().length, submitted ? 1 : 0);
  });

// W3: an empty-submit owner has no live intent; only a verified target change
// may replace it, and the destination defaults/status must be its own.
test('W3 pristine target', async (t) => {
  const b = await mount(t, '?workspace=a&project=p', 'en', twoProjects, true);
  let input = getByRole(b.container, 'textbox', { name: 'New task title' });
  await b.click('Create task', input.form);
  assert.equal(b.observation.content.taskFormState.errors.title.type, 'required');
  const old = b.observation.content;
  await act(async () => getByRole(b.container, 'link', { name: /Project q\s*ALT/ }).click());
  await b.flush();
  await act(async () => {
    const status = getByRole(b.container, 'combobox', { name: 'Status', exact: true });
    status.value = 'done';
    status.dispatchEvent(new b.window.Event('change', { bubbles: true }));
  });
  await b.flush();
  input = getByRole(b.container, 'textbox', { name: 'New task title' });
  await b.input(input, 'Destination raw');
  assert.equal(b.observation.content.captureTitle, 'Destination raw');
  assert.equal(b.observation.content.taskFormState.defaults.title, '');
  assert.deepEqual(b.observation.content.taskFormState.errors, {});
  await act(async () => old.stageCapture('Stale origin'));
  assert.equal(input.value, 'Destination raw');
  b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
  await b.click('Create task', input.form);
  assert.equal(b.posts().length, 1);
  assert.match(b.posts()[0].url, /projects\/q\/tasks$/);
  assert.equal(JSON.parse(b.posts()[0].options.body).status, 'done');
});

// W4: fieldless intent Return must navigate to its original surface before focus.
// Replaced-owner callbacks cannot steal a successor's fields or focus.
for (const mode of ['quick', 'column'])
  test(`W4 layout Return ${mode}`, async (t) => {
    const b = await mount(
      t,
      mode === 'column'
        ? '?workspace=a&project=p&taskLayout=board&column=todo'
        : '?workspace=a&project=p&status=done',
      'en',
      twoProjects,
      true,
    );
    if (mode === 'column') await b.click('Add task to To do');
    const label = mode === 'column' ? 'New task title in To do' : 'New task title';
    await b.input(getByRole(b.container, 'textbox', { name: label }), '  Layout raw  ');
    const owner = b.observation.hook.taskForm;
    const fields = globalThis.structuredClone(b.observation.content.taskFormState);
    await b.click(mode === 'quick' ? 'Board' : 'List');
    const old = b.observation.content;
    await b.click('Return to draft');
    const input = getByRole(b.container, 'textbox', { name: label });
    assert.equal(input.value, '  Layout raw  ');
    assert.equal(b.document.activeElement === input, true);
    assert.equal(b.observation.hook.taskForm, owner);
    assert.deepEqual(b.observation.content.taskFormState, fields);
    assert.equal(b.observation.hook.draft, null);
    assert.equal(b.posts().length, 0);
    await b.click(mode === 'quick' ? 'Board' : 'List');
    await b.click('Discard draft');
    if (mode === 'quick') await b.click('Add task to Done');
    const successor = getByRole(b.container, 'textbox', {
      name: mode === 'quick' ? 'New task title in Done' : 'New task title',
    });
    await b.input(successor, 'Successor');
    await act(async () => old.resumeCurrentDraft());
    await b.flush();
    assert.equal(successor.value, 'Successor');
    assert.equal(b.document.activeElement === successor, true);
  });

// S1: archived canonical targets cannot resume an unsubmitted retained edit.
test('S1 archived resume', async (t) => {
  const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', twoProjects, true);
  await b.click('Edit');
  const dialog = getByRole(b.container, 'dialog');
  await b.input(getByRole(dialog, 'textbox', { name: /^Title/ }), 'Local retained');
  await b.click('Cancel', dialog);
  b.server.responses.set('/api/v1/workspaces/a/projects/p/tasks/t1', {
    ...task(1, 'a', 'p', 2),
    archivedAt: '2026-11-01T00:00:00.000Z',
  });
  await act(async () => b.observation.hook.refresh());
  await b.flush();
  const button = getByRole(b.container, 'button', { name: 'Return to draft', exact: true });
  assert.equal(button.disabled, true);
  await act(async () => button.click());
  assert.equal(queryByRole(b.container, 'dialog') === null, true);
  assert.equal(b.observation.content.canResumeDraft, false);
  assert.equal(b.posts().length, 0);
  await b.click('Discard draft');
  assert.equal(b.observation.hook.taskForm, null);
});

// S2: actual header eligibility agrees with the active fieldless task intent;
// explicit recovery/discard restores usable project actions.
for (const mode of ['edit', 'quick', 'column'])
  test(`S2 project actions ${mode}`, async (t) => {
    const b = await mount(
      t,
      mode === 'edit'
        ? '?workspace=a&project=p&task=t1'
        : mode === 'column'
          ? '?workspace=a&project=p&taskLayout=board&column=todo'
          : '?workspace=a&project=p',
      'en',
      (browser) => {
        twoProjects(browser);
        const value = project();
        value.capabilities.canManageAccess = true;
        browser.server.responses.set('/api/v1/workspaces/a/projects/p', value);
      },
      true,
    );
    if (mode === 'edit') await b.click('Edit');
    if (mode === 'column') await b.click('Add task to To do');
    let input = getByRole(
      mode === 'edit' ? getByRole(b.container, 'dialog') : b.container,
      'textbox',
      {
        name:
          mode === 'edit'
            ? /^Title/
            : mode === 'column'
              ? 'New task title in To do'
              : 'New task title',
      },
    );
    await b.input(input, 'Active task intent');
    if (mode === 'edit') await b.click('Cancel', getByRole(b.container, 'dialog'));
    assert.equal(b.observation.hook.draft, null);
    assert.equal(getByRole(b.container, 'button', { name: 'Access', exact: true }).disabled, true);
    assert.equal(
      getByRole(b.container, 'button', { name: 'Project settings', exact: true }).disabled,
      true,
    );
    assert.equal(
      getByRole(b.container, 'button', { name: 'Archive project', exact: true }).disabled,
      true,
    );
    if (mode !== 'edit') await b.click(mode === 'quick' ? 'Board' : 'List');
    await b.click('Discard draft');
    assert.equal(getByRole(b.container, 'button', { name: 'Access', exact: true }).disabled, false);
    assert.equal(
      getByRole(b.container, 'button', { name: 'Project settings', exact: true }).disabled,
      false,
    );
    await b.click('Project settings');
    assert.equal(b.observation.content.form.kind, 'project-edit');
  });

// An updated child set requires another deliberate confirmation. Reviewed task
// metadata advances with that confirmation, while raw/default ownership stays RHF.
test('C1 changed children', async (t) => {
  const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', twoProjects, true);
  await b.click('Edit');
  let dialog = getByRole(b.container, 'dialog');
  await act(async () => {
    const status = getByRole(dialog, 'combobox', { name: 'Status', exact: true });
    status.value = 'done';
    status.dispatchEvent(new b.window.Event('change', { bubbles: true }));
  });
  await b.input(getByRole(dialog, 'textbox', { name: /^Title/ }), '  Acknowledged raw  ');
  await act(async () => getByRole(dialog, 'textbox', { name: /^Title/ }).blur());
  const fields = globalThis.structuredClone(b.observation.content.taskFormState);
  const warning = (childrenVersion) =>
    Response.json(
      {
        code: 'open-children',
        current: task(1, 'a', 'p', 2),
        closeWarning: { open: 2, archivedOpen: 1, childrenVersion },
      },
      { status: 409 },
    );
  b.server.mutate = () => warning(7);
  await b.click('Save changes', dialog);
  const old = b.observation.content;
  const oldCommand = b.observation.hook.draft;
  const oldWarning = b.observation.hook.closeWarning;
  b.server.mutate = () => warning(8);
  await b.click('Close parent and keep children open', dialog);
  assert.equal(b.posts().length, 2);
  assert.equal(JSON.parse(b.posts()[1].options.body).expectedVersion, 2);
  assert.equal(JSON.parse(b.posts()[1].options.body).acknowledgedChildrenVersion, 7);
  assert.equal(b.observation.hook.taskForm.version, 2);
  assert.deepEqual(b.observation.content.taskFormState, fields);
  const nextCommand = b.observation.hook.draft;
  await act(async () => assert.equal(old.confirmClose(oldCommand, oldWarning), false));
  assert.equal(b.observation.hook.draft, nextCommand);
  assert.equal(b.observation.hook.closeWarning.childrenVersion, 8);
  assert.equal(b.posts().length, 2);
  b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
  await b.click('Close parent and keep children open', dialog);
  assert.equal(JSON.parse(b.posts()[2].options.body).acknowledgedChildrenVersion, 8);
  dialog = getByRole(b.container, 'dialog');
  await b.input(getByRole(dialog, 'textbox', { name: /^Title/ }), '  Re-staged raw  ');
  await b.click('Save changes', dialog);
  assert.equal(b.posts().length, 4);
  assert.equal(JSON.parse(b.posts()[3].options.body).title, 'Re-staged raw');
  assert.equal(JSON.parse(b.posts()[3].options.body).expectedVersion, 2);
  assert.equal(JSON.parse(b.posts()[3].options.body).acknowledgedChildrenVersion, 8);
  await act(async () => {
    const status = getByRole(dialog, 'combobox', { name: 'Status', exact: true });
    status.value = 'in_progress';
    status.dispatchEvent(new b.window.Event('change', { bubbles: true }));
  });
  await b.click('Save changes', dialog);
  assert.equal(JSON.parse(b.posts()[4].options.body).acknowledgedChildrenVersion, undefined);
});

// Closing a masked editor followed by a terminal logout must erase every private
// field facet; old close/Return/submit callbacks cannot affect a fresh owner.
test('W1 logout close', async (t) => {
  const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', twoProjects, true);
  await b.click('Edit');
  const dialog = getByRole(b.container, 'dialog');
  await b.input(getByRole(dialog, 'textbox', { name: /^Title/ }), ' ');
  await b.click('Save changes', dialog);
  const old = b.observation.content;
  const held = b.server.holdNext('/api/v1/identity/session');
  await act(async () => b.window.dispatchEvent(new b.window.Event('focus')));
  await b.click('Cancel', dialog);
  await act(async () => held.resolve(Response.json(null)));
  assert.equal(b.observation.hook.taskForm, null);
  assert.equal(b.observation.content.taskFormState, null);
  assert.equal(b.observation.hook.privateLifetime, null);
  await act(async () => b.observation.hook.refresh());
  await b.click('Edit');
  const fresh = getByRole(b.container, 'dialog');
  await b.input(getByRole(fresh, 'textbox', { name: /^Title/ }), 'Fresh owner');
  const owner = b.observation.hook.taskForm;
  for (const action of [
    'closeForm',
    'resumeCurrentDraft',
    'submitTaskForm',
    'discardCurrentDraft',
  ]) {
    await act(async () => old[action]());
    assert.equal(b.posts().length, 0, action);
  }
  assert.equal(getByRole(fresh, 'textbox', { name: /^Title/ }).value, 'Fresh owner');
  assert.deepEqual(b.observation.hook.taskForm, owner);
  assert.equal(fresh.isConnected, true);
  assert.deepEqual(b.observation.content.taskFormState.errors, {});
  assert.deepEqual(b.observation.content.taskFormState.touchedFields, {});
  assert.equal(b.observation.content.taskFormState.defaults.title, 'Task 1');
  assert.equal(b.posts().length, 0);
});

// A pristine edit is not an active intent. A verified project transition may
// release it; a typed origin must instead retain its recovery affordance.
for (const live of [false, true])
  test(`W3 edit target ${live}`, async (t) => {
    const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', twoProjects, true);
    await b.click('Edit');
    if (live)
      await b.input(
        getByRole(getByRole(b.container, 'dialog'), 'textbox', { name: /^Title/ }),
        'Origin private',
      );
    const owner = b.observation.hook.taskForm;
    await act(async () => getByRole(b.container, 'link', { name: /Project q\s*ALT/ }).click());
    await b.flush();
    if (live) {
      assert.equal(queryByRole(b.container, 'textbox', { name: 'New task title' }) === null, true);
      await b.click('Return to draft');
      assert.equal(b.observation.hook.taskForm, owner);
      assert.equal(
        getByRole(getByRole(b.container, 'dialog'), 'textbox', { name: /^Title/ }).value,
        'Origin private',
      );
    } else {
      const input = getByRole(b.container, 'textbox', { name: 'New task title' });
      await b.input(input, 'Destination capture');
      assert.equal(input.value, 'Destination capture');
      assert.equal(b.observation.hook.taskForm.projectId, 'q');
      assert.equal(b.observation.hook.taskForm.surface, 'quick');
      assert.equal(b.observation.hook.taskForm.status, 'backlog');
    }
    assert.equal(b.posts().length, 0);
  });

// Active task intent blocks all three project actions; a merely disclosed
// pristine form leaves them usable and retires safely when an action opens.
for (const action of ['Access', 'Project settings', 'Archive project', 'Create project'])
  test(`S2 pristine ${action}`, async (t) => {
    const b = await mount(
      t,
      '?workspace=a&project=p&taskLayout=board&column=todo',
      'en',
      (browser) => {
        twoProjects(browser);
        const value = project();
        value.capabilities.canManageAccess = true;
        browser.server.responses.set('/api/v1/workspaces/a/projects/p', value);
      },
      true,
    );
    await b.click('Add task to To do');
    assert.equal(b.observation.hook.taskForm, null);
    assert.equal(b.observation.content.taskFormState.dirty, false);
    assert.equal(getByRole(b.container, 'button', { name: action, exact: true }).disabled, false);
    await b.click(action);
    assert.equal(
      b.observation.content.form.kind,
      action === 'Create project'
        ? 'project-create'
        : action === 'Access'
          ? 'project-access'
          : action === 'Project settings'
            ? 'project-edit'
            : 'project-archive',
    );
    assert.equal(b.observation.content.taskFormState, null);
    assert.equal(b.posts().length, 0);
  });

// A submitted capture uses the same surface restoration path as a fieldless
// intent; Return must never stage or resend the captured command.
for (const mode of ['quick', 'column'])
  test(`W4 submitted layout ${mode}`, async (t) => {
    const b = await mount(
      t,
      mode === 'column'
        ? '?workspace=a&project=p&taskLayout=board&column=todo'
        : '?workspace=a&project=p&status=done',
      'en',
      twoProjects,
      true,
    );
    if (mode === 'column') await b.click('Add task to To do');
    const label = mode === 'column' ? 'New task title in To do' : 'New task title';
    await b.input(getByRole(b.container, 'textbox', { name: label }), '  Submitted layout  ');
    b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
    await b.click('Create task', getByRole(b.container, 'textbox', { name: label }).form);
    const command = b.observation.hook.draft;
    const owner = b.observation.hook.taskForm;
    await b.click(mode === 'quick' ? 'Board' : 'List');
    await b.click('Return to draft');
    const input = getByRole(b.container, 'textbox', { name: label });
    assert.equal(input.value, '  Submitted layout  ');
    assert.equal(b.document.activeElement === input, true);
    assert.equal(b.observation.hook.taskForm, owner);
    assert.equal(b.observation.hook.draft, command);
    assert.equal(b.posts().length, 1);
  });

// Captured project-action callbacks from an unpublished pristine disclosure
// cannot retire it or open another surface during verification's null mask.
test('S2 masked pristine actions', async (t) => {
  const b = await mount(
    t,
    '?workspace=a&project=p&taskLayout=board&column=todo',
    'en',
    (browser) => {
      twoProjects(browser);
      const value = project();
      value.capabilities.canManageAccess = true;
      browser.server.responses.set('/api/v1/workspaces/a/projects/p', value);
    },
    true,
  );
  await b.click('Add task to To do');
  const old = b.observation.content;
  const fields = globalThis.structuredClone(old.taskFormState);
  const held = b.server.holdNext('/api/v1/identity/session');
  await act(async () => b.window.dispatchEvent(new b.window.Event('focus')));
  assert.equal(b.observation.hook.privateLifetime.verified, false);
  for (const action of [
    () => old.openProjectAccess(),
    () => old.requestProjectArchive(false),
    () => old.openProjectSettings(),
  ]) {
    await act(async () => action());
    assert.equal(b.observation.content.form, null);
  }
  await act(async () => held.resolve(Response.json(b.server.session)));
  await b.flush();
  assert.deepEqual(b.observation.content.taskFormState, fields);
  assert.equal(getByRole(b.container, 'textbox', { name: 'New task title in To do' }).value, '');
  assert.equal(b.posts().length, 0);
});

// Rejected stale warning confirmation cannot submit an earlier field snapshot.
test('C1 edited warning refusal', async (t) => {
  const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', twoProjects, true);
  await b.click('Edit');
  const dialog = getByRole(b.container, 'dialog');
  await act(async () => {
    const status = getByRole(dialog, 'combobox', { name: 'Status', exact: true });
    status.value = 'done';
    status.dispatchEvent(new b.window.Event('change', { bubbles: true }));
  });
  b.server.mutate = () =>
    Response.json(
      {
        code: 'open-children',
        current: task(),
        closeWarning: { open: 1, archivedOpen: 0, childrenVersion: 7 },
      },
      { status: 409 },
    );
  await b.click('Save changes', dialog);
  const command = b.observation.hook.draft;
  const warning = b.observation.hook.closeWarning;
  await b.input(getByRole(dialog, 'textbox', { name: /^Title/ }), 'New local intent');
  assert.equal(
    queryByRole(dialog, 'button', { name: 'Close parent and keep children open' }) === null,
    true,
  );
  await act(async () => assert.equal(b.observation.content.confirmClose(command, warning), false));
  assert.equal(b.posts().length, 1);
  assert.equal(b.observation.hook.draft.acknowledgedChildrenVersion, undefined);
  assert.equal(getByRole(dialog, 'textbox', { name: /^Title/ }).value, 'New local intent');
  await b.click('Save changes', dialog);
  b.server.mutate = () =>
    Response.json({ ...task(1, 'a', 'p', 2), status: 'done', title: 'New local intent' });
  await b.click('Close parent and keep children open', dialog);
  assert.equal(b.posts().length, 3);
  assert.equal(JSON.parse(b.posts()[2].options.body).title, 'New local intent');
  assert.equal(b.observation.hook.outcome, 'success');
});

// Real move controls still use the shared close confirmation without a task
// form registration, preserving ordering and a distinct deliberate request key.
test('C1 move controls', async (t) => {
  const b = await mount(
    t,
    '?workspace=a&project=p&taskLayout=board',
    'en',
    (browser) => {
      twoProjects(browser);
      board(browser, 1);
    },
    true,
  );
  b.server.mutate = () =>
    Response.json(
      {
        code: 'open-children',
        current: { ...task(1, 'a', 'p', 2), orderVersion: 4 },
        closeWarning: { open: 1, archivedOpen: 0, childrenVersion: 8 },
      },
      { status: 409 },
    );
  await act(async () => {
    const status = getByRole(b.container, 'combobox', { name: 'Move QA-1 to status' });
    status.value = 'done';
    status.dispatchEvent(new b.window.Event('change', { bubbles: true }));
  });
  await b.flush();
  assert.equal(b.posts().length, 1);
  b.server.mutate = () => Response.json({ ...task(1, 'a', 'p', 3), status: 'done' });
  await b.click('Close parent and keep children open');
  assert.equal(b.posts().length, 2);
  assert.equal(JSON.parse(b.posts()[1].options.body).expectedVersion, 2);
  assert.equal(JSON.parse(b.posts()[1].options.body).expectedOrderVersion, 4);
  assert.equal(JSON.parse(b.posts()[1].options.body).acknowledgedChildrenVersion, 8);
  assert.notEqual(
    b.posts()[0].options.headers['Idempotency-Key'],
    b.posts()[1].options.headers['Idempotency-Key'],
  );
});

// A close warning remains deliberate recovery after its editor is closed.
// Confirming it advances metadata without reopening a hidden modal or hydrating fields.
test('C1 closed warning', async (t) => {
  const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', twoProjects, true);
  await b.click('Edit');
  let dialog = getByRole(b.container, 'dialog');
  await b.input(getByRole(dialog, 'textbox', { name: /^Title/ }), '  Closed warning raw  ');
  await act(async () => {
    const status = getByRole(dialog, 'combobox', { name: 'Status', exact: true });
    status.value = 'done';
    status.dispatchEvent(new b.window.Event('change', { bubbles: true }));
  });
  b.server.mutate = () =>
    Response.json(
      {
        code: 'open-children',
        current: task(1, 'a', 'p', 2),
        closeWarning: { open: 1, archivedOpen: 0, childrenVersion: 9 },
      },
      { status: 409 },
    );
  await b.click('Save changes', dialog);
  await b.click('Close', dialog);
  assert.equal(queryByRole(b.container, 'dialog') === null, true);
  const fields = globalThis.structuredClone(b.observation.content.taskFormState);
  b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
  await b.click('Close parent and keep children open');
  assert.equal(b.posts().length, 2);
  assert.equal(JSON.parse(b.posts()[1].options.body).expectedVersion, 2);
  assert.equal(JSON.parse(b.posts()[1].options.body).acknowledgedChildrenVersion, 9);
  assert.equal(queryByRole(b.container, 'dialog') === null, true);
  assert.equal(b.observation.hook.taskForm.version, 2);
  assert.deepEqual(b.observation.content.taskFormState, fields);
  await b.click('Return to draft');
  dialog = getByRole(b.container, 'dialog');
  assert.equal(getByRole(dialog, 'textbox', { name: /^Title/ }).value, '  Closed warning raw  ');
  assert.equal(b.observation.content.form.version, 2);
  assert.equal(b.posts().length, 2);
});

// Round2: an empty-list action can only focus a mounted quick-capture field.
// A retained column must remain recoverable without offering an inert Create.
for (const [filtered, submitted] of [
  [false, false],
  [true, false],
  [false, true],
])
  test(`Round2 retained column empty list filtered=${filtered} submitted=${submitted}`, async (t) => {
    const b = await mount(
      t,
      `?workspace=a&project=p&taskLayout=board&column=todo${filtered ? '&status=todo' : ''}`,
      'en',
      (browser) => board(browser, 0),
      true,
    );
    await b.click('Add task to To do');
    let input = getByRole(b.container, 'textbox', { name: 'New task title in To do' });
    await b.input(input, '  Retained column raw  ');
    await act(async () => input.blur());
    if (submitted) {
      b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
      await b.click('Create task', input.form);
    }
    const owner = b.observation.hook.taskForm;
    const command = b.observation.hook.draft;
    const fields = globalThis.structuredClone(b.observation.content.taskFormState);
    await b.click('List');
    const empty = getByRole(b.container, 'heading', {
      name: filtered ? 'No tasks match these filters' : 'This project has no tasks yet',
    }).parentElement;
    assert.equal(queryByRole(b.container, 'textbox', { name: /New task title/ }) === null, true);
    assert.equal(
      queryByRole(empty, 'button', { name: 'Create task', exact: true }) === null,
      true,
      'retained column has no usable quick-create surface',
    );
    if (filtered)
      assert.equal(getByRole(empty, 'button', { name: 'Clear filters' }).disabled, false);
    assert.equal(b.observation.hook.taskForm, owner);
    assert.equal(b.observation.hook.draft, command);
    await b.click('Return to draft');
    input = getByRole(b.container, 'textbox', { name: 'New task title in To do' });
    assert.equal(input.value, '  Retained column raw  ');
    assert.equal(b.observation.hook.taskView.layout, 'board');
    assert.equal(b.observation.hook.taskView.column, 'todo');
    assert.equal(b.observation.content.captureStatus, 'todo');
    assert.equal(b.document.activeElement, input);
    assert.equal(b.observation.hook.taskForm, owner);
    assert.deepEqual(b.observation.content.taskFormState, fields);
    assert.equal(b.observation.hook.draft, command);
    assert.equal(b.posts().length, submitted ? 1 : 0);
    await b.click('List');
    await b.click('Discard draft');
    input = getByRole(b.container, 'textbox', { name: 'New task title', exact: true });
    assert.equal(input.value, '');
    assert.equal(b.observation.hook.taskForm, null);
    assert.equal(b.observation.hook.draft, null);
    const usableEmpty = getByRole(b.container, 'heading', {
      name: filtered ? 'No tasks match these filters' : 'This project has no tasks yet',
    }).parentElement;
    await b.click('Create task', usableEmpty);
    assert.equal(input.isConnected, true);
    assert.equal(input.disabled, false);
    assert.equal(b.document.activeElement, input);
    assert.equal(b.posts().length, submitted ? 1 : 0);
  });

test('Round2 ordinary empty list Create focuses the mounted quick field', async (t) => {
  const b = await mount(t, '?workspace=a&project=p', 'en', (browser) => board(browser, 0));
  const input = getByRole(b.container, 'textbox', { name: 'New task title', exact: true });
  const empty = getByRole(b.container, 'heading', {
    name: 'This project has no tasks yet',
  }).parentElement;
  await b.click('Create task', empty);
  assert.equal(input.isConnected, true);
  assert.equal(input.disabled, false);
  assert.equal(b.document.activeElement, input);
  assert.equal(b.posts().length, 0);
});

// Five collaboration templates execute the same mounted RHF/lifetime/controller path.
const collaborationModes = [
  'checklist-add',
  'checklist-edit',
  'comment-add',
  'comment-edit',
  'child',
];
const collaborationPath = '/api/v1/workspaces/a/projects/p/tasks/t1';
function collaborationData(b) {
  const common = {
    workspaceId: 'a',
    projectId: 'p',
    taskId: 't1',
    revision: 1,
    total: 1,
    nextCursor: null,
  };
  b.server.checklist = {
    ...common,
    capabilities: { canCreate: true, canEdit: true },
    items: [
      {
        id: 'item',
        text: 'Original item',
        completed: false,
        position: 1,
        version: 1,
        capabilities: { canEdit: true, canRemove: true, canMoveUp: false, canMoveDown: false },
        moveUpBeforeItemId: null,
        moveDownBeforeItemId: null,
      },
    ],
  };
  b.server.responses.set(`${collaborationPath}/comments`, {
    ...common,
    capabilities: { canCreate: true },
    items: [
      {
        id: 'comment',
        body: 'Original **comment**',
        version: 3,
        author: { principalId: 'human', name: 'Human', kind: 'human', active: true },
        provenance: {
          actorPrincipalId: 'human',
          executionMode: 'human',
          source: 'web',
          grantId: null,
        },
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        editedAt: null,
        capabilities: { canEdit: true },
      },
    ],
  });
}
function collaborationInput(b, mode) {
  return b.container.querySelector(
    `#${mode === 'checklist-add' ? 'collab-checklist-add' : mode === 'checklist-edit' ? 'checklist-edit-item' : mode === 'comment-add' ? 'collab-comment-body' : mode === 'comment-edit' ? 'comment-edit-comment' : 'collab-child-title'}`,
  );
}
async function openCollaboration(b, mode) {
  if (mode.endsWith('edit')) {
    await act(async () =>
      b.container
        .querySelector(
          mode === 'checklist-edit' ? '[data-checklist-edit=item]' : '[data-comment-edit=comment]',
        )
        .click(),
    );
    await b.flush();
  } else {
    await act(async () => collaborationInput(b, mode).focus());
  }
  return collaborationInput(b, mode);
}
async function sendCollaboration(b, mode) {
  await act(async () =>
    collaborationInput(b, mode)
      .closest('form')
      .dispatchEvent(new b.window.Event('submit', { bubbles: true, cancelable: true })),
  );
  await b.flush();
}
for (const mode of collaborationModes)
  test(`Collab fields ${mode}`, async (t) => {
    const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', collaborationData, true);
    const input = await openCollaboration(b, mode);
    assert.ok(input, 'actual form target mounts');
    const defaults =
      mode === 'checklist-edit'
        ? 'Original item'
        : mode === 'comment-edit'
          ? 'Original **comment**'
          : '';
    assert.equal(input.value, defaults);
    await b.input(input, ' ');
    await act(async () => input.blur());
    await sendCollaboration(b, mode);
    assert.equal(b.posts().length, 0);
    assert.equal(input.getAttribute('aria-invalid'), 'true');
    assert.equal(b.observation.content.collaborationFormState.errors.value.type, 'required');
    assert.equal(b.observation.content.collaborationFormState.touchedFields.value, true);
    assert.equal(b.observation.content.collaborationFormState.defaults.value, defaults);
    const raw = mode.startsWith('comment') ? '  **Raw**\nMarkdown  ' : '  Raw value  ';
    await b.input(input, raw);
    assert.equal(input.getAttribute('aria-invalid'), 'false');
    assert.equal(b.observation.hook.draft, null);
    assert.equal(b.observation.hook.collaborationDraft, null, 'typing never stages command fields');
    b.server.mutate = () =>
      Response.json(mode === 'child' ? { ...task(3), parentTaskId: 't1' } : task(1, 'a', 'p', 2), {
        status: 201,
      });
    await sendCollaboration(b, mode);
    assert.equal(b.posts().length, 1);
    const posted = JSON.parse(b.posts()[0].options.body);
    const expected =
      mode === 'child'
        ? { title: raw, parentTaskId: 't1', expectedParentVersion: 1 }
        : mode === 'checklist-add'
          ? { expectedVersion: 1, text: raw, beforeItemId: null }
          : mode === 'checklist-edit'
            ? { expectedVersion: 1, text: raw }
            : mode === 'comment-add'
              ? { expectedVersion: 1, body: raw }
              : { expectedVersion: 1, expectedCommentVersion: 3, body: raw };
    assert.deepEqual(posted, expected);
    assert.equal(b.observation.hook.taskForm, null);
    assert.equal(b.observation.content.collaborationFormState, null);
    assert.equal(b.observation.hook.outcome, 'success');
  });

// A text input retains an embedded tab; rejection must happen before command staging.
test('Child raw tab rejects before stage and correction submits once', async (t) => {
  const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', collaborationData, true);
  const input = await openCollaboration(b, 'child');
  const raw = 'Child\ttitle';
  await b.input(input, raw);
  assert.equal(input.value, raw, 'embedded tab survives the real text control');
  await sendCollaboration(b, 'child');
  assert.equal(input.value, raw);
  assert.equal(b.observation.content.collaborationForm.value, raw);
  assert.equal(input.getAttribute('aria-invalid'), 'true');
  assert.equal(b.observation.content.collaborationFormState.errors.value.type, 'singleLine');
  assert.deepEqual(b.observation.stages, []);
  assert.deepEqual(b.observation.submits, []);
  assert.equal(b.observation.hook.draft, null);
  assert.equal(b.observation.hook.collaborationDraft, null);
  assert.equal(b.observation.hook.retryTarget, null);
  assert.equal(b.posts().length, 0);
  await b.input(input, 'Corrected child');
  assert.equal(input.getAttribute('aria-invalid'), 'false');
  assert.deepEqual(b.observation.content.collaborationFormState.errors, {});
  b.server.mutate = () =>
    Response.json({ ...task(3), title: 'Corrected child', parentTaskId: 't1' }, { status: 201 });
  await sendCollaboration(b, 'child');
  const fields = { title: 'Corrected child', parentTaskId: 't1', expectedParentVersion: 1 };
  assert.deepEqual(b.observation.stages, [
    { type: 'create-task', workspaceId: 'a', projectId: 'p', fields },
  ]);
  assert.equal(b.observation.submits.length, 1);
  assert.equal(b.posts().length, 1);
  assert.equal(b.posts()[0].url, '/api/v1/workspaces/a/projects/p/tasks');
  assert.deepEqual(JSON.parse(b.posts()[0].options.body), fields);
  assert.equal(b.observation.hook.outcome, 'success');
  assert.equal(b.observation.hook.taskForm, null);
  assert.equal(b.observation.content.collaborationFormState, null);
});

for (const mode of collaborationModes)
  test(`Collab retry ${mode}`, async (t) => {
    const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', collaborationData, true);
    const input = await openCollaboration(b, mode);
    await b.input(input, '  Retained raw  ');
    await act(async () => input.blur());
    const fields = globalThis.structuredClone(b.observation.content.collaborationFormState);
    const originalOwner = b.observation.hook.taskForm;
    b.server.mutate = () => {
      throw new Error('response lost');
    };
    await sendCollaboration(b, mode);
    const original = b.posts()[0];
    const command = globalThis.structuredClone(
      b.observation.hook.collaborationRetryTarget ?? b.observation.hook.retryTarget,
    );
    assert.equal(b.observation.hook.outcome, 'error');
    assert.equal(collaborationInput(b, mode).disabled, true);
    const old = b.observation.content.collaborationForm;
    await act(async () => b.observation.hook.selectTask('t2'));
    await b.flush();
    assert.equal(b.observation.content.collaborationForm.editor, null);
    for (const candidate of b.container.querySelectorAll('input,textarea'))
      assert.notEqual(candidate.value, '  Retained raw  ');
    await act(async () => {
      old.change(originalOwner, 'Foreign');
      old.submit(originalOwner);
    });
    assert.equal(b.posts().length, 1);
    await b.click('Return to draft');
    assert.equal(b.observation.hook.selection.taskId, 't1');
    const restored = collaborationInput(b, mode);
    assert.equal(restored.value, '  Retained raw  ');
    assert.ok(
      b.document.activeElement === restored.closest('form'),
      `Return focus is ${b.document.activeElement?.tagName}#${b.document.activeElement?.id}`,
    );
    assert.deepEqual(b.observation.content.collaborationFormState, fields);
    assert.deepEqual(b.observation.hook.taskForm, originalOwner);
    assert.deepEqual(
      b.observation.hook.collaborationRetryTarget ?? b.observation.hook.retryTarget,
      command,
    );
    assert.equal(b.posts().length, 1, 'Return never sends a command');
    b.server.mutate = () =>
      Response.json(mode === 'child' ? { ...task(3), parentTaskId: 't1' } : task(1, 'a', 'p', 2));
    await b.click('Retry save');
    assert.equal(b.posts().length, 2);
    assert.equal(b.posts()[1].options.body, original.options.body);
    assert.equal(
      b.posts()[1].options.headers['Idempotency-Key'],
      original.options.headers['Idempotency-Key'],
    );
    assert.equal(b.observation.hook.taskForm, null);
    assert.equal(b.observation.content.collaborationFormState, null);
  });

for (const mode of collaborationModes)
  test(`Collab versions ${mode}`, async (t) => {
    const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', collaborationData, true);
    await openCollaboration(b, mode);
    // Opening/focusing captures version1 before any edit, including pristine adds.
    b.server.version = 2;
    b.server.checklist = {
      ...b.server.checklist,
      revision: 2,
      items: b.server.checklist.items.map((item) => ({ ...item, text: 'Remote checklist' })),
    };
    const comments = b.server.responses.get(`${collaborationPath}/comments`);
    b.server.responses.set(`${collaborationPath}/comments`, {
      ...comments,
      revision: 2,
      items: comments.items.map((comment) => ({ ...comment, body: 'Remote comment', version: 4 })),
    });
    await act(async () => b.observation.hook.refresh());
    await b.input(collaborationInput(b, mode), '  Local raw  ');
    await act(async () => collaborationInput(b, mode).blur());
    const fields = globalThis.structuredClone(b.observation.content.collaborationFormState);
    assert.equal(
      fields.defaults.value,
      mode === 'checklist-edit'
        ? 'Original item'
        : mode === 'comment-edit'
          ? 'Original **comment**'
          : '',
    );
    b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
    await sendCollaboration(b, mode);
    assert.equal(b.observation.hook.outcome, 'invalid');
    assert.equal(
      JSON.parse(b.posts()[0].options.body)[
        mode === 'child' ? 'expectedParentVersion' : 'expectedVersion'
      ],
      1,
    );
    assert.deepEqual(b.observation.content.collaborationFormState, fields);
    const owner = b.observation.hook.taskForm;
    const submitted = b.observation.hook.collaborationDraft ?? b.observation.hook.draft;
    const mismatches = [
      { ...submitted, workspaceId: 'foreign' },
      { ...submitted, projectId: 'foreign' },
      mode === 'child'
        ? { ...submitted, fields: { ...submitted.fields, parentTaskId: 't2' } }
        : { ...submitted, taskId: 't2' },
      mode === 'child'
        ? { ...submitted, fields: { ...submitted.fields, expectedParentVersion: 2 } }
        : { ...submitted, expectedVersion: 2 },
      {
        type: 'remove-checklist-item',
        workspaceId: 'a',
        projectId: 'p',
        taskId: 't1',
        expectedVersion: 1,
        itemId: 'item',
      },
    ];
    if (mode === 'checklist-edit')
      mismatches.push(
        { ...submitted, itemId: 'other' },
        { ...submitted, text: undefined, completed: true },
      );
    if (mode === 'comment-edit')
      mismatches.push(
        { ...submitted, commentId: 'other' },
        { ...submitted, expectedCommentVersion: 4 },
      );
    await act(async () => {
      for (const command of mismatches)
        assert.equal(b.observation.hook.stage(command, owner), false);
    });
    assert.equal(b.observation.hook.collaborationDraft ?? b.observation.hook.draft, submitted);
    assert.equal(b.posts().length, 1);
    b.server.mutate = () =>
      Response.json({ code: 'VERSION_CONFLICT', current: task(1, 'a', 'p', 2) }, { status: 409 });
    await sendCollaboration(b, mode);
    assert.equal(b.observation.hook.outcome, 'conflict');
    assert.equal(b.posts().length, 2);
    assert.deepEqual(b.observation.content.collaborationFormState, fields);
    if (mode === 'comment-edit' || mode.startsWith('checklist')) {
      b.server.responses.set(`${collaborationPath}/comments/comment`, {
        task: task(1, 'a', 'p', 2),
        comment: { ...comments.items[0], body: 'Remote comment', version: 4 },
      });
      await b.click('Review current version');
      await b.click(
        mode === 'comment-edit'
          ? 'Use my text on the current version'
          : 'Use my change on the current version',
      );
      assert.equal(b.observation.hook.taskForm.version, 2);
      if (mode === 'comment-edit') assert.equal(b.observation.hook.taskForm.commentVersion, 4);
      assert.deepEqual(b.observation.content.collaborationFormState, fields);
      assert.equal(collaborationInput(b, mode).value, '  Local raw  ');
      b.server.mutate = () => Response.json(task(1, 'a', 'p', 3));
      await sendCollaboration(b, mode);
      const body = JSON.parse(b.posts()[2].options.body);
      assert.equal(body.expectedVersion, 2);
      if (mode === 'comment-edit') assert.equal(body.expectedCommentVersion, 4);
    } else {
      await b.click('Discard and refresh');
      assert.equal(b.observation.hook.taskForm, null);
    }
  });

for (const [index, mode] of collaborationModes.entries())
  test(`Collab lifetime ${mode}`, async (t) => {
    const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', collaborationData, true);
    const input = await openCollaboration(b, mode);
    await b.input(input, ' ');
    await act(async () => input.blur());
    await sendCollaboration(b, mode);
    const fields = globalThis.structuredClone(b.observation.content.collaborationFormState);
    const owner = b.observation.hook.taskForm;
    const old = b.observation.content.collaborationForm;
    const held = b.server.holdNext('/api/v1/identity/session');
    let refresh;
    await act(async () => {
      refresh = b.observation.hook.refresh();
    });
    assert.equal(b.observation.hook.taskForm, null);
    assert.equal(b.observation.content.collaborationFormState, null);
    assert.equal(b.observation.content.collaborationForm.value, '');
    await act(async () => {
      old.change(owner, 'No');
      old.submit(owner);
    });
    await act(async () => b.observation.hook.selectTask(null));
    await act(async () => {
      held.resolve(Response.json(b.server.session));
      await refresh;
    });
    await b.click('Return to draft');
    assert.equal(collaborationInput(b, mode).value, ' ');
    assert.deepEqual(b.observation.content.collaborationFormState, fields);
    assert.equal(b.posts().length, 0);
    const stale = b.observation.content.collaborationForm;
    if (index === 3) {
      await b.clock.advance(Date.parse(b.observation.hook.privateLifetime.expiresAt) - Date.now());
    } else if (index === 4) {
      b.server.session = null;
      await act(async () => b.observation.hook.refresh());
    } else {
      const terminal = b.server.holdNext('/api/v1/identity/session');
      let terminalRead;
      await act(async () => {
        terminalRead = b.observation.hook.refresh();
      });
      const response =
        index === 2
          ? Response.json({
              ...b.server.session,
              user: { ...b.server.session.user, id: 'replacement' },
              session: { ...b.server.session.session, id: 'replacement-session' },
            })
          : Response.json({ code: 'DENIED' }, { status: index === 0 ? 401 : 403 });
      await act(async () => {
        terminal.resolve(response);
        await terminalRead;
      });
    }
    assert.equal(b.observation.hook.taskForm, null);
    assert.equal(b.observation.content.collaborationFormState, null);
    await act(async () => {
      stale.begin(owner, 'Old');
      stale.change(owner, 'Old');
      stale.submit(owner);
      stale.blur();
      stale.discard();
      stale.returnToForm();
    });
    assert.equal(b.posts().length, 0);
  });

test('Collab successor', async (t) => {
  const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', collaborationData, true);
  const input = await openCollaboration(b, 'comment-edit');
  await b.input(input, 'Origin');
  const old = b.observation.content.collaborationForm;
  const target = b.observation.hook.taskForm;
  await b.click('Cancel comment');
  const next = await openCollaboration(b, 'checklist-edit');
  await b.input(next, 'Successor');
  const fields = globalThis.structuredClone(b.observation.content.collaborationFormState);
  await act(async () => {
    old.begin(target, 'Old');
    old.change(target, 'Old');
    old.submit(target);
    old.blur();
    old.discard();
    old.returnToForm();
    old.rebase();
  });
  await b.flush();
  assert.equal(next.value, 'Successor');
  assert.deepEqual(b.observation.content.collaborationFormState, fields);
  assert.equal(b.observation.hook.taskForm.form, 'checklist-edit');
  assert.equal(b.posts().length, 0);
  await b.click('Cancel edit');
  await b.flush();
  assert.ok(b.document.activeElement === b.container.querySelector('[data-checklist-edit=item]'));
});

test('Collab pristine and shared intents', async (t) => {
  const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', collaborationData, true);
  await openCollaboration(b, 'comment-edit');
  await act(async () => b.observation.hook.selectTask('t2'));
  await b.flush();
  const child = collaborationInput(b, 'child');
  await b.input(child, 'New child');
  assert.equal(b.observation.hook.taskForm.taskId, 't2');
  assert.equal(b.observation.hook.taskForm.form, 'child');
  assert.equal(b.observation.content.collaborationFormState.defaults.value, '');
  assert.equal(getByRole(b.container, 'button', { name: 'Edit', exact: true }).disabled, true);
  const old = b.observation.content.collaborationForm;
  await act(async () => old.discard());
  await b.click('Edit');
  const dialog = getByRole(b.container, 'dialog');
  await b.input(getByRole(dialog, 'textbox', { name: /^Title/ }), 'Task editor');
  const retained = b.observation.hook.taskForm;
  await act(async () =>
    old.begin({
      kind: 'collaboration',
      form: 'child',
      workspaceId: 'a',
      projectId: 'p',
      taskId: 't2',
      version: 1,
    }),
  );
  assert.deepEqual(b.observation.hook.taskForm, retained);
  assert.equal(b.observation.content.taskValue.title, 'Task editor');
  assert.equal(b.posts().length, 0);
});

for (const mode of collaborationModes)
  test(`Collab denied ${mode}`, async (t) => {
    const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', collaborationData, true);
    const input = await openCollaboration(b, mode);
    await b.input(input, 'Private');
    const owner = b.observation.hook.taskForm;
    const old = b.observation.content.collaborationForm;
    await act(async () =>
      old.change(
        owner,
        'x'.repeat(mode === 'child' ? 301 : mode.startsWith('checklist') ? 501 : 10001),
      ),
    );
    await sendCollaboration(b, mode);
    assert.equal(b.posts().length, 0);
    assert.equal(b.observation.content.collaborationFormState.errors.value.type, 'maxLength');
    await b.input(collaborationInput(b, mode), 'Private');
    b.server.mutate = () => Response.json({ code: 'FORBIDDEN' }, { status: 403 });
    await sendCollaboration(b, mode);
    assert.equal(b.posts().length, 1);
    assert.equal(b.observation.hook.outcome, 'forbidden');
    assert.equal(b.observation.hook.taskForm, null);
    assert.equal(b.observation.content.collaborationFormState, null);
    await act(async () => {
      old.change(owner, 'Old');
      old.submit(owner);
      old.discard();
    });
    assert.equal(b.posts().length, 1);
  });

test('Collab capability and section recovery', async (t) => {
  const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', collaborationData, true);
  const input = await openCollaboration(b, 'comment-edit');
  await b.input(input, 'Retained author draft');
  const old = b.observation.content.collaborationForm;
  const owner = b.observation.hook.taskForm;
  const comments = b.server.responses.get(`${collaborationPath}/comments`);
  const denied = {
    ...comments,
    items: comments.items.map((comment) => ({ ...comment, capabilities: { canEdit: false } })),
  };
  b.server.responses.set(`${collaborationPath}/comments`, denied);
  await act(async () => b.observation.hook.refresh());
  assert.equal(collaborationInput(b, 'comment-edit').disabled, true);
  assert.equal(
    getByRole(b.container, 'button', { name: 'Save comment', exact: true }).disabled,
    true,
  );
  assert.equal(b.observation.content.canResumeDraft, false);
  await act(async () => old.submit(owner));
  assert.equal(b.posts().length, 0);
  b.server.responses.set(`${collaborationPath}/comments`, comments);
  await act(async () => b.observation.hook.refresh());
  const failed = b.server.holdNext(`${collaborationPath}/comments`);
  let refresh;
  await act(async () => {
    refresh = b.observation.hook.refresh();
  });
  await act(async () => {
    failed.resolve(Response.json({ code: 'UNAVAILABLE' }, { status: 503 }));
    await refresh;
  });
  assert.equal(collaborationInput(b, 'comment-edit').disabled, true);
  assert.equal(b.observation.content.collaborationForm.value, 'Retained author draft');
  assert.equal(b.observation.content.canResumeDraft, false);
  await b.click(
    'Retry section',
    b.container.querySelector('[aria-labelledby=collab-comments-heading]'),
  );
  assert.equal(collaborationInput(b, 'comment-edit').disabled, false);
  assert.equal(b.observation.content.canResumeDraft, true);
  assert.equal(b.posts().length, 0);
});

test('Collab delayed target Return', async (t) => {
  const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', collaborationData, true);
  const input = await openCollaboration(b, 'comment-edit');
  await b.input(input, 'Delayed draft');
  const comments = b.server.responses.get(`${collaborationPath}/comments`);
  await act(async () => b.observation.hook.selectTask('t2'));
  const held = b.server.holdNext(`${collaborationPath}/comments`);
  await b.click('Return to draft');
  assert.ok(held.request);
  assert.equal(b.observation.content.resumeDraftOnReady, true);
  assert.equal(collaborationInput(b, 'comment-edit'), null);
  await act(async () => held.resolve(Response.json(comments)));
  await b.flush();
  const restored = collaborationInput(b, 'comment-edit');
  assert.equal(restored.value, 'Delayed draft');
  assert.ok(b.document.activeElement === restored);
  assert.equal(b.observation.content.resumeDraftOnReady, false);
  const queued = b.observation.content.collaborationForm;
  await act(async () => {
    queued.returnToForm();
    queued.discard();
  });
  const successor = await openCollaboration(b, 'checklist-edit');
  await b.input(successor, 'Successor');
  await b.flush();
  assert.ok(b.document.activeElement === successor);
  assert.equal(b.posts().length, 0);
});

test('Collab blank recovery and pristine controls', async (t) => {
  const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', collaborationData, true);
  const add = await openCollaboration(b, 'checklist-add');
  const toggle = b.container.querySelector('input[type=checkbox]');
  assert.equal(toggle.disabled, false, 'focusing an empty field cannot strand non-form controls');
  await b.input(add, ' ');
  assert.equal(toggle.disabled, true);
  await b.click('Discard draft');
  assert.equal(b.observation.hook.taskForm, null);
  assert.equal(collaborationInput(b, 'checklist-add').value, '');
  await openCollaboration(b, 'checklist-add');
  b.server.mutate = () => Response.json(task(1, 'a', 'p', 2));
  await act(async () => toggle.click());
  assert.equal(b.posts().length, 1);
  assert.deepEqual(JSON.parse(b.posts()[0].options.body), { expectedVersion: 1, completed: true });
  assert.equal(b.observation.content.collaborationForm.editor, null);
  await openCollaboration(b, 'child');
  assert.equal(b.container.querySelector('[data-collab-link-opener]').disabled, false);
  await b.input(collaborationInput(b, 'child'), ' ');
  await b.click('Discard draft');
  assert.equal(collaborationInput(b, 'child').value, '');
  assert.equal(b.posts().length, 1);
});

test('Collab raw character validation', async (t) => {
  const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', collaborationData, true);
  await openCollaboration(b, 'checklist-add');
  for (const value of ['line\nbreak', 'tab\tbreak', 'nul\0break']) {
    const target = b.observation.content.collaborationForm.editor;
    await act(async () => b.observation.content.collaborationForm.change(target, value));
    await sendCollaboration(b, 'checklist-add');
    assert.equal(b.observation.content.collaborationFormState.errors.value.type, 'singleLine');
  }
  await b.click('Discard draft');
  await openCollaboration(b, 'comment-add');
  const target = b.observation.content.collaborationForm.editor;
  await act(async () => b.observation.content.collaborationForm.change(target, 'nul\0comment'));
  await sendCollaboration(b, 'comment-add');
  assert.equal(b.observation.content.collaborationFormState.errors.value.type, 'invalid');
  assert.equal(b.posts().length, 0);
});

// Native QA observed heading focus after closing a submitted child form and
// returning through the global collaboration banner (the inline banner is unmounted).
test('Collab child global Return', async (t) => {
  const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', collaborationData, true);
  await openCollaboration(b, 'child');
  await b.input(collaborationInput(b, 'child'), '  Child native witness  ');
  b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
  await sendCollaboration(b, 'child');
  const command = b.observation.hook.draft;
  const fields = globalThis.structuredClone(b.observation.content.collaborationFormState);
  await b.click('Close task detail');
  assert.equal(b.observation.hook.task, null);
  await b.click('Return to draft');
  const field = collaborationInput(b, 'child');
  assert.equal(b.observation.hook.selection.taskId, 't1');
  assert.equal(field.value, '  Child native witness  ');
  assert.ok(
    b.document.activeElement === field,
    `actual focus ${b.document.activeElement?.tagName}#${b.document.activeElement?.id}`,
  );
  assert.deepEqual(b.observation.content.collaborationFormState, fields);
  assert.equal(b.observation.hook.draft, command);
  assert.equal(b.posts().length, 1);
});

// Controller-only checklist commands retain their original recovery path. A
// focused pristine field can yield, and Return/Discard never invent field data.
test('Collab remove global recovery', async (t) => {
  const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', collaborationData, true);
  await openCollaboration(b, 'child');
  assert.equal(b.observation.content.collaborationFormState.dirty, false);
  b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
  await b.click('Remove item: Original item');
  await b.click('Remove');
  assert.equal(b.posts().length, 1);
  const first = b.posts()[0];
  assert.equal(first.url, `${collaborationPath}/checklist/item/remove`);
  assert.deepEqual(JSON.parse(first.options.body), { expectedVersion: 1 });
  const command = b.observation.hook.collaborationDraft;
  assert.equal(command.type, 'remove-checklist-item');
  assert.equal(b.observation.hook.taskForm, null);
  assert.equal(b.observation.content.collaborationFormState, null);
  const blocked = b.observation.collaboration;
  await act(async () => {
    blocked.onStage({ ...command, type: 'edit-checklist-item', completed: true });
    blocked.onSubmit();
    b.observation.content.collaborationForm.change(
      {
        kind: 'collaboration',
        form: 'comment-add',
        workspaceId: 'a',
        projectId: 'p',
        taskId: 't1',
        version: 1,
      },
      'Must not replace a controller command',
    );
  });
  assert.equal(b.observation.hook.collaborationDraft, command);
  assert.equal(b.observation.content.collaborationForm.editor, null);
  assert.equal(b.posts().length, 1);
  await b.click('Close task detail');
  assert.equal(b.observation.hook.selection.taskId, null);
  await b.click('Return to draft');
  assert.equal(b.observation.hook.selection.taskId, 't1');
  assert.equal(b.observation.hook.collaborationDraft, command);
  assert.equal(b.observation.hook.taskForm, null);
  assert.equal(collaborationInput(b, 'child').value, '');
  assert.equal(b.document.activeElement, b.container.querySelector('[data-detail-heading]'));
  const dismissed = b.observation.collaboration;
  await b.click('Close task detail');
  const recovery = b.observation.recovery;
  await b.click('Discard draft');
  assert.equal(b.observation.hook.collaborationDraft, null);
  assert.equal(b.observation.hook.draftGuard.kind, 'none');
  assert.equal(b.observation.content.collaborationForm.editor, null);
  assert.equal(b.document.activeElement.isConnected, true);
  await act(async () => b.observation.hook.selectTask('t1'));
  await b.flush();
  const successor = await openCollaboration(b, 'comment-add');
  await b.input(successor, '  Successor private **raw**  ');
  const successorOwner = b.observation.hook.taskForm;
  const successorFields = globalThis.structuredClone(b.observation.content.collaborationFormState);
  await act(async () => {
    recovery.discardCollaboration();
    dismissed.onDiscard();
    dismissed.onStage(command);
    dismissed.onSubmit();
  });
  await b.flush();
  assert.equal(b.observation.hook.taskForm, successorOwner);
  assert.equal(successor.value, '  Successor private **raw**  ');
  assert.deepEqual(b.observation.content.collaborationFormState, successorFields);
  assert.equal(b.document.activeElement, successor);
  assert.equal(b.observation.hook.collaborationDraft, null);
  assert.equal(b.posts().length, 1);
  assert.equal(b.posts()[0].options.body, first.options.body);
  assert.equal(
    b.posts()[0].options.headers['Idempotency-Key'],
    first.options.headers['Idempotency-Key'],
  );
});

// Retained public component callbacks can arrive after fields activate or a
// successor opens. Both the stage and paired submit must acknowledge that owner.
test('Collab nonform stale ports', async (t) => {
  const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', collaborationData, true);
  const stale = b.observation.collaboration;
  const input = await openCollaboration(b, 'comment-add');
  await b.input(input, '  Current **raw**\nbody  ');
  const fields = globalThis.structuredClone(b.observation.content.collaborationFormState);
  const owner = b.observation.hook.taskForm;
  const command = {
    type: 'edit-checklist-item',
    workspaceId: 'a',
    projectId: 'p',
    taskId: 't1',
    expectedVersion: 1,
    itemId: 'item',
    completed: true,
  };
  const current = b.observation.collaboration;
  assert.equal(b.container.querySelector('input[type=checkbox]').disabled, true);
  await act(async () => {
    stale.onStage(command);
    stale.onSubmit();
    stale.onDiscard();
    current.onStage(command);
    current.onSubmit();
  });
  await b.flush();
  assert.equal(b.observation.hook.taskForm, owner);
  assert.equal(input.value, '  Current **raw**\nbody  ');
  assert.deepEqual(b.observation.content.collaborationFormState, fields);
  assert.equal(b.document.activeElement, input);
  assert.equal(b.observation.hook.collaborationDraft, null);
  assert.equal(b.observation.stages.length, 0);
  assert.equal(b.posts().length, 0);
});

// Discard's queued opener focus belongs to its retired generation. A real edit
// opened before that frame runs owns both focus and RHF fields instead.
test('Collab queued discard focus', async (t) => {
  const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', collaborationData, true);
  await b.input(await openCollaboration(b, 'comment-add'), 'Discarded raw');
  await act(async () => b.observation.content.collaborationForm.discard());
  await act(async () => b.container.querySelector('[data-checklist-edit=item]').click());
  const successor = collaborationInput(b, 'checklist-edit');
  await b.input(successor, '  Successor raw  ');
  const owner = b.observation.hook.taskForm;
  const fields = globalThis.structuredClone(b.observation.content.collaborationFormState);
  await b.flush();
  assert.equal(b.document.activeElement, successor);
  assert.equal(successor.value, '  Successor raw  ');
  assert.equal(b.observation.hook.taskForm, owner);
  assert.deepEqual(b.observation.content.collaborationFormState, fields);
  assert.equal(fields.defaults.value, 'Original item');
  assert.equal(b.posts().length, 0);
});

// The existing parent picker remains a non-form command. Opening it from a
// pristine child capture must yield that field owner without inventing a title.
test('Collab parent command ownership', async (t) => {
  const b = await mount(
    t,
    '?workspace=a&project=p&task=t1',
    'en',
    (browser) => {
      collaborationData(browser);
      browser.server.responses.set(`${collaborationPath}/parent-candidates`, {
        workspaceId: 'a',
        projectId: 'p',
        taskId: 't1',
        revision: 1,
        total: 1,
        nextCursor: null,
        capabilities: { canSelect: true },
        items: [task(2, 'a', 'p', 4)],
      });
    },
    true,
  );
  await openCollaboration(b, 'child');
  await act(async () => b.container.querySelector('[data-collab-link-opener]').click());
  await b.flush();
  const select = b.container.querySelector('#collab-parent-select');
  assert.equal(b.document.activeElement, select);
  await act(async () => {
    select.value = 't2';
    select.dispatchEvent(new b.window.Event('change', { bubbles: true }));
  });
  b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
  await b.click('Link');
  assert.equal(b.posts().length, 1);
  assert.deepEqual(JSON.parse(b.posts()[0].options.body), {
    expectedVersion: 1,
    parentTaskId: 't2',
    expectedParentVersion: 4,
  });
  assert.equal(b.observation.hook.collaborationDraft.type, 'set-task-parent');
  assert.equal(b.observation.hook.taskForm, null);
  assert.equal(b.observation.content.collaborationFormState, null);
  assert.equal(collaborationInput(b, 'child').value, '');
  const command = b.observation.hook.collaborationDraft;
  const old = b.observation.collaboration;
  const held = b.server.holdNext('/api/v1/identity/session');
  let refresh;
  await act(async () => {
    refresh = b.observation.hook.refresh();
  });
  assert.equal(b.observation.hook.collaborationDraft, null);
  await act(async () => {
    old.onDiscard();
    old.onSubmit();
  });
  await act(async () => {
    held.resolve(Response.json(b.server.session));
    await refresh;
  });
  await b.flush();
  assert.equal(b.observation.hook.collaborationDraft, command);
  assert.equal(b.posts().length, 1);
  const authority = b.server.holdNext('/api/v1/workspaces/a/projects/p');
  await act(async () => {
    refresh = b.observation.hook.refresh();
  });
  assert.ok(authority.request, 'identity is verified while project authority remains held');
  assert.equal(b.observation.hook.collaborationDraft, null);
  await act(async () => {
    old.onDiscard();
    old.onSubmit();
  });
  await act(async () => {
    authority.resolve(Response.json(project('p')));
    await refresh;
  });
  await b.flush();
  assert.equal(b.observation.hook.collaborationDraft, command);
  assert.equal(b.posts().length, 1);
  await b.click('Discard');
  assert.equal(b.observation.hook.collaborationDraft, null);
  assert.equal(b.observation.hook.draftGuard.kind, 'none');
  assert.equal(b.posts().length, 1);
});

// The recovery adapter also accepts controller-only child commands without a
// mounted field owner. This finite adapter contract cannot hydrate an RHF store;
// its Return must use the captured parent, never a guessed task or form opener.
test('Collab controller-only Return adapter', async (t) => {
  const b = await mount(t, '?workspace=a&project=p', 'en', collaborationData, true);
  const ports = b.observation.recovery;
  const { createProjectRecoveryView } = await import('../../src/app/projects/project-recovery.tsx');
  const command = Object.freeze({
    type: 'create-task',
    workspaceId: 'a',
    projectId: 'p',
    fields: Object.freeze({
      title: 'Captured controller command',
      parentTaskId: 't1',
      expectedParentVersion: 7,
    }),
  });
  const actions = [];
  const unexpected = () => assert.fail('controller-only recovery cannot invoke form or save ports');
  const view = createProjectRecoveryView({
    ...ports,
    draft: command,
    taskForm: null,
    task: null,
    lastCommandRef: { current: command },
    draftGuard: { kind: 'draft', atTarget: false, canReturn: true, canDiscard: true },
    collabCommandLabel: (value) => value.fields.title,
    selectTask: async (id) => actions.push(['select', id]),
    discardCollaboration: () => actions.push(['discard']),
    resumeCurrentDraft: unexpected,
    returnToDraft: unexpected,
    submit: unexpected,
    retrySave: unexpected,
  });
  await b.render(view.recoveryBlock);
  await b.click('Return to draft');
  assert.deepEqual(actions, [['select', 't1']]);
  await b.click('Discard draft');
  assert.deepEqual(actions, [['select', 't1'], ['discard']]);
  assert.equal(queryByRole(b.container, 'textbox'), null);
  assert.equal(command.fields.title, 'Captured controller command');
  assert.equal(command.fields.expectedParentVersion, 7);
  assert.equal(ports.taskForm, null);
  assert.equal(b.posts().length, 0);
});

// The other two controller-only checklist actions use the same dismissal path.
// A captured toggle callback must not discard the later ordering command.
test('Collab toggle move exact dismissal', async (t) => {
  const b = await mount(
    t,
    '?workspace=a&project=p&task=t1',
    'en',
    (browser) => {
      collaborationData(browser);
      const item = browser.server.checklist.items[0];
      item.capabilities.canMoveDown = true;
      browser.server.checklist.items.push({
        ...item,
        id: 'second',
        text: 'Second item',
        position: 2,
        capabilities: { ...item.capabilities, canMoveDown: false, canMoveUp: true },
        moveUpBeforeItemId: 'item',
      });
      browser.server.checklist.total = 2;
    },
    true,
  );
  b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
  await act(async () => b.container.querySelector('input[type=checkbox]').click());
  await b.flush();
  const toggle = b.observation.hook.collaborationDraft;
  const stale = b.observation.collaboration;
  assert.deepEqual(JSON.parse(b.posts()[0].options.body), { expectedVersion: 1, completed: true });
  await b.click('Discard');
  assert.equal(b.observation.hook.collaborationDraft, null);
  assert.equal(b.observation.hook.draftGuard.kind, 'none');
  await b.click('Move down: Original item');
  const moved = b.observation.hook.collaborationDraft;
  assert.equal(moved.type, 'move-checklist-item');
  assert.notEqual(moved, toggle);
  assert.deepEqual(JSON.parse(b.posts()[1].options.body), {
    expectedVersion: 1,
    beforeItemId: null,
  });
  assert.notEqual(
    b.posts()[0].options.headers['Idempotency-Key'],
    b.posts()[1].options.headers['Idempotency-Key'],
  );
  const receipt = b.observation.hook.getTaskFormReceipt();
  assert.equal(
    b.observation.hook.taskFormCallbackCurrent(receipt, null, b.observation.hook.selection, {
      ...moved,
    }),
    false,
  );
  await act(async () => {
    stale.onDiscard();
    stale.onStage(toggle);
    stale.onSubmit();
  });
  assert.equal(b.observation.hook.collaborationDraft, moved);
  assert.equal(b.posts().length, 2);
  await b.click('Close task detail');
  await b.click('Discard draft');
  assert.equal(b.observation.hook.collaborationDraft, null);
  assert.equal(b.observation.hook.draftGuard.kind, 'none');
  assert.equal(b.observation.content.collaborationForm.editor, null);
  assert.equal(b.posts().length, 2);
});

// Text edit and completed-only toggle share a public command type. Losing a
// text field owner cannot turn its retained command into a non-form dismissal.
test('Collab text command missing owner', async (t) => {
  const b = await mount(t, '?workspace=a&project=p&task=t1', 'en', collaborationData, true);
  await b.input(await openCollaboration(b, 'checklist-edit'), '  Private raw text  ');
  b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
  await sendCollaboration(b, 'checklist-edit');
  const command = b.observation.hook.collaborationDraft;
  const first = b.posts()[0];
  assert.equal(command.text, '  Private raw text  ');
  let release;
  await act(async () => {
    release = b.observation.hook.registerTaskForm({ current: () => null, retire() {} });
  });
  assert.equal(b.observation.hook.taskForm, null);
  assert.equal(b.observation.content.collaborationForm.editor, null);
  assert.equal(
    b.observation.hook.taskFormCallbackCurrent(
      b.observation.hook.getTaskFormReceipt(),
      null,
      b.observation.hook.selection,
      command,
    ),
    false,
  );
  await act(async () => b.observation.content.discardCurrentDraft());
  assert.equal(b.observation.hook.collaborationDraft, command);
  assert.equal(b.posts().length, 1);
  assert.equal(JSON.parse(first.options.body).text, '  Private raw text  ');
  assert.equal(
    b.posts()[0].options.headers['Idempotency-Key'],
    first.options.headers['Idempotency-Key'],
  );
  await act(async () => release());
});
