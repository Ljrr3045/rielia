import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import {
  act,
  createElement,
  getByRole,
  queryByRole,
  identitySession,
  fixedNow,
} from './dom-harness.mjs';
import { sprintIntegrationBrowser } from './sprint-integration-harness.mjs';
import {
  plannedSprint,
  deferred,
  closeResult,
  preview,
  fields,
  observeSprintReads,
} from './sprint-client-fixtures.mjs';
import { createDraft } from './project-hook-harness.mjs';

const styles = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'next/link') return next('next/link.js', context);
    if (specifier.endsWith('.module.css'))
      return { url: new URL(specifier, context.parentURL).href, shortCircuit: true };
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url.endsWith('.module.css'))
      return { format: 'module', source: 'export default {};', shortCircuit: true };
    return next(url, context);
  },
});
const { ProjectsView } = await import('../../src/app/projects/projects-view.tsx');
const { SprintIntegrationTask } =
  await import('../../src/app/projects/sprints/sprint-integration-view.tsx');
styles.deregister();
const posts = (b) => b.sprintServer.requests.filter((r) => r.init.method === 'POST');
const dialog = (b) => getByRole(b.container, 'dialog');

test('F11 real blur and raw conversion', async (t) => {
  const b = await openScreen(t);
  await b.click('Planning settings');
  await b.select('Planning mode', 'kanban', dialog(b));
  await b.select('Planning mode', 'scrum', dialog(b));
  const zone = getByRole(dialog(b), 'textbox', { name: 'Project time zone' });
  await b.input(zone, ' America/Caracas ');
  await act(async () => zone.blur());
  b.sprintServer.post = ({ init }) => {
    const input = JSON.parse(init.body);
    assert.deepEqual(input, {
      expectedVersion: 2,
      mode: 'scrum',
      timeZone: 'America/Caracas',
      pointScale: [0, 1, 2, 5],
    });
    b.sprintServer.planning = {
      ...b.sprintServer.planning,
      timeZone: input.timeZone,
      projectVersion: 3,
    };
    return Response.json(b.sprintServer.planning);
  };
  await b.click('Save changes', dialog(b));
  await b.clock.advance(500);
  await b.flush();
  await b.click('Edit sprint');
  const end = dialog(b).querySelectorAll('input[type=date]')[1];
  await b.input(end, '2026-12-10');
  await act(async () => end.blur());
  b.sprintServer.post = ({ init }) => {
    const input = JSON.parse(init.body);
    assert.deepEqual(input, { expectedVersion: 2, ...fields, endDateExclusive: '2026-12-10' });
    return Response.json({
      ...b.sprintServer.sprint,
      endDateExclusive: input.endDateExclusive,
      version: 3,
    });
  };
  await b.click('Save changes', dialog(b));
  assert.equal(posts(b).length, 2);
});

test('F12 real blur and cancel', async (t) => {
  const b = await openScreen(t, { search: '?workspace=a&project=p&task=t1' });
  for (const [action, label, attribute] of [
    ['Edit estimate', 'Estimate', 'estimate-task'],
    ['Change participation', 'Sprint participation', 'set-task-sprint'],
  ]) {
    await b.click(action);
    const control = getByRole(b.container, 'combobox', { name: label });
    await act(async () => control.blur());
    await b.click('Cancel editing');
    assert.equal(b.container.querySelector('[data-sprint-task-planning] form'), null);
    assert.equal(b.document.activeElement?.getAttribute('data-sprint-action'), attribute);
    assert.equal(posts(b).length, 0);
  }
});

test('F rendered pending cancellation', async (t) => {
  const b = await openScreen(t);
  const held = deferred();
  b.sprintServer.post = () => held.promise;
  await b.click('Edit sprint');
  await b.input(getByRole(dialog(b), 'textbox', { name: 'Goal' }), '  Exact canceled intent  ');
  await b.click('Save changes', dialog(b));
  await b.click('Stop waiting and recover the outcome', dialog(b));
  const original = posts(b)[0];
  assert.equal(original.init.signal.aborted, true);
  assert.equal(
    getByRole(dialog(b), 'textbox', { name: 'Goal' }).value,
    '  Exact canceled intent  ',
  );
  b.sprintServer.post = () => Response.json(b.sprintServer.sprint);
  await b.click('Retry the same operation', dialog(b));
  await b.clock.advance(500);
  await b.flush();
  assert.equal(posts(b).length, 2);
  assert.equal(posts(b)[1].init.body, original.init.body);
  assert.equal(
    posts(b)[1].init.headers['Idempotency-Key'],
    original.init.headers['Idempotency-Key'],
  );
  await b.click('Edit sprint');
  await b.input(getByRole(dialog(b), 'textbox', { name: 'Goal' }), 'Successor after cancellation');
  await act(async () => held.resolve(Response.json(b.sprintServer.sprint)));
  assert.equal(
    getByRole(dialog(b), 'textbox', { name: 'Goal' }).value,
    'Successor after cancellation',
  );
});

test('F unopened reviews stay inert', async (t) => {
  const b = await sprintIntegrationBrowser(t);
  const h = await b.owners();
  await act(async () => {
    await h.state.confirmStart();
    await h.state.confirmClose();
    await h.state.previewClose();
    h.state.rebase();
  });
  assert.equal(h.state.editing, null);
  assert.equal(h.state.sprints.draft, null);
  assert.equal(h.state.sprints.resources.preview.data, null);
  assert.equal(posts(b).length, 0);
});

test('F12 focus waits for fresh confirmation reads', async (t) => {
  const b = await sprintIntegrationBrowser(t, { search: '?workspace=a&project=p&task=t1' });
  const held = deferred();
  const h = await b.owners({
    beforeRefresh: () => held.promise,
    render: (integration) => createElement(SprintIntegrationTask, { integration }),
  });
  await act(async () => h.state.begin('estimate-task'));
  await b.flush();
  b.sprintServer.post = () => Response.json(b.sprintServer.task);
  let saving;
  await act(async () => {
    saving = h.state.submitForm();
  });
  assert.equal(h.state.sprints.mutation.status, 'confirmed');
  assert.equal(h.state.sprints.resources.task.stale, true);
  await b.flush();
  assert.notEqual(b.document.activeElement?.getAttribute('data-sprint-action'), 'estimate-task');
  await act(async () => {
    held.resolve();
    await saving;
  });
  await b.clock.advance(500);
  await b.flush();
  assert.equal(h.state.sprints.resources.task.stale, false);
  assert.equal(b.document.activeElement?.getAttribute('data-sprint-action'), 'estimate-task');
});

// A callback from an earlier opening must not mutate or discard a successor,
// including another opening of the same template in the same selection/session.
test('F11 successor callbacks', async (t) => {
  const b = await sprintIntegrationBrowser(t);
  const h = await b.owners();
  await act(async () => h.state.begin('edit-sprint'));
  const old = h.state;
  await act(async () => h.state.discard());
  await act(async () => h.state.begin('edit-sprint'));
  await act(async () => h.state.changeField('goal', 'Successor raw goal'));
  await act(async () => old.changeField('goal', 'Obsolete edit'));
  assert.equal(h.state.editing.form.fields.goal, 'Successor raw goal');
  await act(async () => old.submitForm());
  assert.equal(posts(b).length, 0);
  await act(async () => old.discard());
  assert.equal(h.state.editing.form.fields.goal, 'Successor raw goal');
});

test('F sibling openings and same-event parent guard', async (t) => {
  const b = await sprintIntegrationBrowser(t);
  const h = await b.owners();
  await act(async () => {
    const owner = h.state;
    owner.parent.stage(createDraft());
    owner.begin('edit-sprint');
  });
  assert.equal(h.state.editing, null);
  assert.equal(h.state.sprints.formCapture, null);
  assert.equal(h.state.parent.draft.fields.title, 'Retained intent');
  await act(async () => h.state.parent.discardDraft());
  await act(async () => {
    const owner = h.state;
    owner.begin('edit-sprint');
    owner.beginClose();
    owner.beginStart();
  });
  assert.equal(h.state.editing.form.type, 'edit-sprint');
  assert.equal(h.state.editing.start, null);
  assert.equal(h.state.editing.close, null);
  assert.equal(posts(b).length + b.posts().length, 0);
});

test('F unknown successor retry fence', async (t) => {
  const b = await sprintIntegrationBrowser(t);
  const h = await b.owners();
  b.sprintServer.post = () => {
    throw new Error('Lost response');
  };
  await act(async () => h.state.begin('edit-sprint'));
  await act(async () => h.state.submitForm());
  const old = h.state;
  assert.equal(posts(b).length, 1);
  await act(async () => h.state.discard());
  await act(async () => h.state.begin('edit-sprint'));
  await act(async () => h.state.changeField('name', 'Successor unknown command'));
  await act(async () => h.state.submitForm());
  const recovery = h.state.sprints.recovery;
  assert.equal(posts(b).length, 2);
  await act(async () => {
    await old.retrySave();
    old.cancelPending();
    old.discard();
  });
  assert.equal(posts(b).length, 2);
  assert.equal(h.state.sprints.recovery, recovery);
  assert.equal(h.state.editing.form.fields.name, 'Successor unknown command');
  b.sprintServer.post = () => Response.json(b.sprintServer.sprint);
  await act(async () => h.state.retrySave());
  assert.equal(posts(b).length, 3);
  assert.equal(posts(b)[2].init.body, posts(b)[1].init.body);
  assert.equal(
    posts(b)[2].init.headers['Idempotency-Key'],
    posts(b)[1].init.headers['Idempotency-Key'],
  );
  assert.equal(h.state.sprints.mutation.status, 'confirmed');
});

for (const [type, field, invalid] of [
  ['configure-planning', 'pointScale', '0,,1'],
  ['create-sprint', 'name', ' '],
  ['edit-sprint', 'goal', ''],
  ['estimate-task', 'estimate', '1e2'],
  ['set-task-sprint', 'destination', 'bad/id'],
])
  // RHF is the only field/default/dirty/touched/error owner, including an update
  // in the opening event and an equal-to-default change before the next render.
  test(`F fields ${type}`, async (t) => {
    const b = await sprintIntegrationBrowser(t, {
      search: '?workspace=a&project=p&projectView=sprints&sprint=s&task=t1',
    });
    const h = await b.owners();
    const open = h.state;
    await act(async () => open.begin(type));
    const defaults = globalThis.structuredClone(h.state.editing.form.fields);
    assert.equal(h.state.formState.dirty, false);
    assert.deepEqual(h.state.formState.dirtyFields, {});
    const capture = h.state.sprints.formCapture;
    assert.equal(h.state.sprints.draft, capture);
    assert.equal('fields' in capture || 'settings' in capture, false);
    if (type === 'estimate-task') assert.equal('estimatePoints' in capture.input, false);
    await act(async () => h.state.changeField(field, defaults[field]));
    assert.equal(h.state.formState.dirty, false);
    await act(async () => h.state.blurField(field));
    assert.equal(h.state.formState.touchedFields[field], true);
    await act(async () => {
      h.state.changeField(field, invalid);
      await h.state.submitForm();
    });
    assert.equal(h.state.formState.dirty, invalid !== defaults[field]);
    assert.ok(h.state.formState.errors[field]);
    assert.equal(posts(b).length, 0);
    assert.deepEqual(h.state.sprints.formCapture, capture);
    await act(async () => h.state.changeField(field, defaults[field]));
    assert.deepEqual(h.state.formState.errors, {});
    assert.equal(h.state.formState.dirty, false);
    assert.equal(h.state.formState.touchedFields[field], true);
    await act(async () => h.state.discard());
    assert.equal(h.state.formState, null);
    await act(async () => {
      const owner = h.state;
      owner.begin(type);
      owner.changeField(field, invalid);
    });
    assert.equal(h.state.editing.form.fields[field], invalid);
    assert.equal(h.state.formState.dirty, invalid !== defaults[field]);
    assert.deepEqual(h.state.formState.touchedFields, {});
    assert.deepEqual(h.state.formState.errors, {});
  });

test('F11 retained errors and reviewed metadata', async (t) => {
  const b = await sprintIntegrationBrowser(t);
  const h = await b.owners();
  await act(async () => h.state.begin('edit-sprint'));
  await act(async () => h.state.changeField('name', ' '));
  await act(async () => h.state.blurField('name'));
  await act(async () => h.state.submitForm());
  const form = globalThis.structuredClone(h.state.formState);
  const verification = b.server.holdNext('/api/v1/identity/session');
  let refreshing;
  await act(async () => {
    refreshing = h.state.parent.refresh();
  });
  assert.equal(h.state.editing, null);
  assert.equal(h.state.formState, null);
  await act(async () => {
    verification.resolve(Response.json(identitySession('human')));
    await refreshing;
  });
  await b.clock.advance(500);
  assert.equal(h.state.editing.form.fields.name, ' ');
  assert.deepEqual(h.state.formState, form);
  await act(async () => h.state.rebase());
  assert.equal(h.state.editing.form.fields.name, ' ');
  assert.deepEqual(h.state.formState, form);
  b.sprintServer.post = ({ init }) =>
    Response.json({ ...b.sprintServer.sprint, ...JSON.parse(init.body), version: 3 });
  await act(async () => {
    h.state.changeField('name', '  Same event command  ');
    await h.state.submitForm();
  });
  assert.equal(JSON.parse(posts(b)[0].init.body).name, 'Same event command');
  assert.equal(h.state.sprints.mutation.status, 'confirmed');
  assert.equal(h.state.formState, null);
});

test('F12 retained off-scale value', async (t) => {
  const b = await openScreen(t, {
    search: '?workspace=a&project=p&projectView=sprints&sprint=s&task=t1',
    configure(_b, server) {
      server.task.snapshot.estimatePoints = 13;
    },
  });
  await b.click('Edit estimate');
  const estimate = getByRole(b.container, 'combobox', { name: 'Estimate' });
  assert.equal(estimate.value, '13');
  b.sprintServer.task.snapshot.estimatePoints = 5;
  b.sprintServer.task.snapshot.version++;
  await act(async () => b.server.streams.at(-1).emit({ type: 'reset' }));
  await b.clock.advance(500);
  await b.flush();
  assert.equal(getByRole(b.container, 'combobox', { name: 'Estimate' }).value, '13');
  assert.equal(posts(b).length, 0);
});
async function openScreen(t, options) {
  const b = await sprintIntegrationBrowser(t, options);
  await b.screen(ProjectsView);
  return b;
}

for (const [name, taskDetail, planned] of [
  ['Planning settings', false, false],
  ['Create sprint', false, false],
  ['Edit sprint', false, false],
  ['Review start', false, true],
  ['Review closure', false, false],
  ['Edit estimate', true, false],
  ['Change participation', true, false],
])
  test(
    `Escape returns to the current authorized ${name} action after its original DOM lifetime ends`,
    { timeout: 10000 },
    async (t) => {
      const b = await openScreen(t, {
        ...(taskDetail
          ? { search: '?workspace=a&project=p&projectView=sprints&sprint=s&task=t1' }
          : {}),
        configure(_b, server) {
          if (planned) {
            server.sprint = { ...plannedSprint('s'), workspaceId: 'a' };
            server.scope.sprintVersion = 1;
          }
        },
      });
      const opener = getByRole(b.container, 'button', { name, exact: true });
      await act(async () => opener.focus());
      await b.click(name);
      if (name !== 'Review closure')
        assert.equal(
          opener.isConnected,
          false,
          'the actual production action is removed while staging',
        );
      assert.equal(b.document.activeElement === opener, false);
      await act(async () =>
        b.document.activeElement.dispatchEvent(
          new b.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        ),
      );
      await b.flush();
      const current = getByRole(b.container, 'button', { name, exact: true });
      assert.equal(current.disabled, false);
      assert.equal(
        b.document.activeElement === current,
        true,
        'return to the recreated logical action, not a remote project heading',
      );
      assert.equal(posts(b).length, 0);
    },
  );

test(
  'logical sprint focus return survives a locale change without matching copy',
  { timeout: 10000 },
  async (t) => {
    const b = await openScreen(t);
    await b.select('Language', 'es');
    const opener = getByRole(b.container, 'button', { name: 'Editar sprint' });
    await act(async () => opener.focus());
    await b.click('Editar sprint');
    assert.equal(opener.isConnected, false);
    await act(async () => {
      const locale = getByRole(b.container, 'combobox', { name: 'Idioma' });
      locale.value = 'en';
      locale.dispatchEvent(new b.window.Event('change', { bubbles: true }));
    });
    await b.click('Back', dialog(b));
    assert.equal(
      b.document.activeElement === getByRole(b.container, 'button', { name: 'Edit sprint' }),
      true,
    );
  },
);

test(
  'confirmed metadata save waits for verified fresh reads before returning to its replacement action',
  { timeout: 10000 },
  async (t) => {
    const b = await openScreen(t);
    const opener = getByRole(b.container, 'button', { name: 'Edit sprint' });
    await act(async () => opener.focus());
    await b.click('Edit sprint');
    const held = deferred();
    let wrote = false;
    const priorGet = b.sprintServer.get;
    b.sprintServer.get = (request) =>
      wrote && request.path.endsWith('/sprints/s')
        ? held.promise.then(() => Response.json(b.sprintServer.sprint))
        : priorGet(request);
    b.sprintServer.post = ({ init }) => {
      wrote = true;
      b.sprintServer.sprint = { ...b.sprintServer.sprint, ...JSON.parse(init.body), version: 2 };
      return Response.json(b.sprintServer.sprint);
    };
    await b.input(getByRole(dialog(b), 'textbox', { name: 'Goal' }), 'Confirmed focus lifetime');
    await b.click('Save changes', dialog(b));
    assert.equal(opener.isConnected, false);
    assert.equal(queryByRole(b.container, 'button', { name: 'Edit sprint' }), null);
    await act(async () => held.resolve());
    await b.clock.advance(500);
    await b.flush();
    assert.equal(
      b.document.activeElement === getByRole(b.container, 'button', { name: 'Edit sprint' }),
      true,
    );
    assert.equal(posts(b).length, 1);
  },
);

for (const operation of ['start', 'close'])
  test(
    `confirmed ${operation} falls back to its current sprint heading when that action no longer exists`,
    { timeout: 10000 },
    async (t) => {
      const b = await openScreen(t, {
        configure(_b, s) {
          if (operation === 'start') {
            s.sprint = { ...plannedSprint('s'), workspaceId: 'a' };
            s.scope.sprintVersion = 1;
          }
        },
      });
      const name = operation === 'start' ? 'Review start' : 'Review closure';
      await act(async () => getByRole(b.container, 'button', { name }).focus());
      await b.click(name);
      if (operation === 'close') {
        await b.select('Pending work destination', 'backlog', dialog(b));
        await b.click('Get preview', dialog(b));
      }
      b.sprintServer.post = () => {
        if (operation === 'start') {
          b.sprintServer.sprint = {
            ...b.sprintServer.sprint,
            state: 'active',
            version: 2,
            startedAt: '2026-11-20T00:00:00.000Z',
            capabilities: { canEdit: true, canStart: false, canClose: true, canChangeScope: true },
          };
          b.sprintServer.scope.sprintVersion = 2;
          return Response.json({
            operation: {
              activityId: 'a',
              type: 'start-sprint',
              sprintId: 's',
              enteredVisitId: null,
              exitedVisitId: null,
            },
            current: b.sprintServer.sprint,
          });
        }
        const result = closeResult(preview('backlog'));
        result.current.workspaceId = 'a';
        result.closure.workspaceId = 'a';
        b.sprintServer.sprint = result.current;
        b.sprintServer.closure = result.closure;
        return Response.json(result);
      };
      await b.click(operation === 'start' ? 'Confirm start' : 'Confirm closure', dialog(b));
      await b.clock.advance(500);
      await b.flush();
      assert.equal(queryByRole(b.container, 'button', { name }), null);
      assert.equal(
        b.document.activeElement ===
          getByRole(b.container, 'heading', { name: b.sprintServer.sprint.name, exact: true }),
        true,
      );
    },
  );

test(
  'capability loss never remounts an edit action for focus; discard uses the authorized sprint heading',
  { timeout: 10000 },
  async (t) => {
    const b = await openScreen(t);
    await act(async () => getByRole(b.container, 'button', { name: 'Edit sprint' }).focus());
    await b.click('Edit sprint');
    b.sprintServer.sprint.capabilities.canEdit = false;
    await act(async () => b.server.streams.at(-1).emit({ type: 'reset' }));
    await b.clock.advance(500);
    await b.flush();
    assert.equal(queryByRole(b.container, 'button', { name: 'Edit sprint' }), null);
    await b.click('Discard local work');
    assert.equal(
      b.document.activeElement ===
        getByRole(b.container, 'heading', { name: b.sprintServer.sprint.name, exact: true }),
      true,
    );
  },
);

for (const unavailable of [
  'disabled',
  'hidden',
  'inert',
  'aria-hidden',
  'aria-disabled',
  'display',
  'visibility',
])
  test(`focus return skips a ${unavailable} replacement control`, { timeout: 10000 }, async (t) => {
    const b = await openScreen(t);
    await act(async () => getByRole(b.container, 'button', { name: 'Edit sprint' }).focus());
    await b.click('Edit sprint');
    await act(async () =>
      b.document.activeElement.dispatchEvent(
        new b.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      ),
    );
    const replacement = getByRole(b.container, 'button', { name: 'Edit sprint' });
    if (unavailable === 'disabled') replacement.disabled = true;
    else if (unavailable === 'display') replacement.style.display = 'none';
    else if (unavailable === 'visibility') replacement.style.visibility = 'hidden';
    else replacement.setAttribute(unavailable, unavailable.startsWith('aria') ? 'true' : '');
    await b.flush();
    assert.equal(b.document.activeElement === replacement, false);
    assert.equal(
      b.document.activeElement ===
        getByRole(b.container, 'heading', { name: b.sprintServer.sprint.name, exact: true }),
      true,
    );
  });

test(
  'canceled focus frames wait through same-session verification and do not target a replaced session',
  { timeout: 10000 },
  async (t) => {
    const b = await openScreen(t);
    await act(async () => getByRole(b.container, 'button', { name: 'Edit sprint' }).focus());
    await b.click('Edit sprint');
    await act(async () =>
      b.document.activeElement.dispatchEvent(
        new b.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      ),
    );
    const held = b.server.holdNext('/api/v1/identity/session');
    await b.event('popstate');
    await b.flush();
    assert.equal(queryByRole(b.container, 'button', { name: 'Edit sprint' }), null);
    await act(async () => held.resolve(Response.json(b.server.session)));
    await b.clock.advance(500);
    await b.flush();
    assert.equal(
      b.document.activeElement === getByRole(b.container, 'button', { name: 'Edit sprint' }),
      true,
    );
    await b.click('Edit sprint');
    await act(async () =>
      b.document.activeElement.dispatchEvent(
        new b.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      ),
    );
    b.server.session = identitySession('replacement');
    await b.event('focus');
    await b.clock.advance(500);
    b.window.history.pushState(
      {},
      '',
      '/projects?workspace=a&project=p&projectView=sprints&sprint=s',
    );
    await b.event('popstate');
    await b.clock.advance(500);
    await b.flush();
    const current = getByRole(b.container, 'button', { name: 'Edit sprint' });
    assert.equal(
      b.document.activeElement === current,
      false,
      'old owner cannot return focus into another verified identity',
    );
  },
);

test(
  'opening another form or accepting guarded navigation cancels the old focus return',
  { timeout: 10000 },
  async (t) => {
    const b = await openScreen(t);
    await b.click('Edit sprint');
    await act(async () =>
      b.document.activeElement.dispatchEvent(
        new b.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      ),
    );
    await b.click('Planning settings');
    assert.equal(dialog(b).contains(b.document.activeElement), true);
    await act(async () => getByRole(b.container, 'link', { name: 'Tasks', exact: true }).click());
    await b.flush();
    assert.match(dialog(b).textContent, /Resolve changes before leaving/);
    await b.click('Stay here', dialog(b));
    assert.equal(dialog(b).contains(b.document.activeElement), true);
    await act(async () => getByRole(b.container, 'link', { name: 'Tasks', exact: true }).click());
    await b.flush();
    await b.click('Discard local work and continue', dialog(b));
    await b.clock.advance(500);
    await b.flush();
    assert.equal(queryByRole(b.container, 'dialog'), null);
    assert.equal(new URL(b.window.location.href).searchParams.has('projectView'), false);
    assert.equal(posts(b).length, 0);
  },
);

test(
  'a task-detail navigation after cancel cannot receive the old sprint return focus',
  { timeout: 10000 },
  async (t) => {
    const b = await openScreen(t);
    await b.click('Edit sprint');
    await act(async () =>
      b.document.activeElement.dispatchEvent(
        new b.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      ),
    );
    b.window.history.pushState(
      {},
      '',
      '/projects?workspace=a&project=p&projectView=sprints&sprint=s&task=t1',
    );
    await b.event('popstate');
    await b.clock.advance(500);
    await b.flush();
    assert.equal(
      b.document.activeElement === b.container.querySelector('[data-detail-heading]'),
      true,
    );
    assert.equal(
      b.document.activeElement === getByRole(b.container, 'button', { name: 'Edit sprint' }),
      false,
    );
  },
);

test(
  'production sprint entry uses one identity/SSE owner, canonical scope/settings and real view hrefs',
  { timeout: 10000 },
  async (t) => {
    const b = await openScreen(t);
    assert.ok(getByRole(b.container, 'heading', { name: 'Sprints' }));
    assert.ok(getByRole(b.container, 'heading', { name: 'Goal' }));
    assert.match(b.container.textContent, /UTC|End date \(exclusive\)|Human/);
    const identityReads = b.reads('/api/v1/identity/session').length;
    assert.ok(identityReads >= 1);
    assert.equal(b.server.streams.filter((s) => !s.request.options.signal.aborted).length, 1);
    const link = getByRole(b.container, 'link', { name: 'Tasks', exact: true });
    assert.equal(new URL(link.href).searchParams.has('projectView'), false);
    const modified = new b.window.MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      ctrlKey: true,
    });
    link.dispatchEvent(modified);
    assert.equal(modified.defaultPrevented, false);
    assert.equal(posts(b).length, 0);
    assert.equal(
      b.reads('/api/v1/identity/session').length,
      identityReads,
      'view rendering/modified link starts no independent identity read',
    );
  },
);

test(
  'planned metadata fields validate/focus without save and explicitly submit captured local dates',
  { timeout: 10000 },
  async (t) => {
    const b = await openScreen(t, {
      configure(_b, s) {
        s.sprint = { ...plannedSprint('s'), workspaceId: 'a' };
        s.scope.sprintVersion = 1;
      },
    });
    await b.click('Edit sprint');
    await b.input(getByRole(dialog(b), 'textbox', { name: 'Name', exact: true }), ' ');
    await b.click('Save changes', dialog(b));
    assert.equal(posts(b).length, 0);
    assert.equal(b.document.activeElement.getAttribute('aria-invalid'), 'true');
    await b.input(
      getByRole(dialog(b), 'textbox', { name: 'Name', exact: true }),
      ' Human revision ',
    );
    await b.input(getByRole(dialog(b), 'textbox', { name: 'Goal', exact: true }), 'Ship safely');
    b.sprintServer.post = ({ init }) => {
      const input = JSON.parse(init.body);
      assert.equal(input.expectedVersion, 1);
      assert.equal(input.name, 'Human revision');
      assert.equal(input.goal, 'Ship safely');
      assert.equal(input.endDateExclusive, '2026-12-03');
      b.sprintServer.sprint = { ...b.sprintServer.sprint, ...input, version: 2 };
      return Response.json(b.sprintServer.sprint);
    };
    await b.click('Save changes', dialog(b));
    await b.clock.advance(500);
    await b.flush();
    assert.equal(queryByRole(b.container, 'dialog'), null);
    assert.match(b.container.textContent, /Change confirmed by the server/);
    assert.match(b.container.textContent, /Human revision/);
    assert.equal(posts(b).length, 1);
  },
);

test(
  'start review captures complete scope, blocks stale confirm and never starts on selection or rebase',
  { timeout: 10000 },
  async (t) => {
    const b = await openScreen(t, {
      configure(_b, s) {
        s.sprint = { ...plannedSprint('s'), workspaceId: 'a' };
        s.scope.sprintVersion = 1;
        s.scope.currentTotals.pending = 103;
      },
    });
    await b.click('Review start');
    assert.match(dialog(b).textContent, /103/);
    assert.equal(posts(b).length, 0);
    b.sprintServer.sprint.version = 2;
    b.sprintServer.scope.sprintVersion = 2;
    b.sprintServer.scope.taskRevision = 7;
    await act(async () => b.server.streams.at(-1).emit({ type: 'reset' }));
    await b.clock.advance(500);
    await b.flush();
    assert.equal(getByRole(dialog(b), 'button', { name: 'Confirm start' }).disabled, true);
    await b.click('Review again before saving', dialog(b));
    assert.equal(posts(b).length, 0);
    b.sprintServer.post = ({ init }) => {
      assert.deepEqual(JSON.parse(init.body), {
        expectedVersion: 2,
        expectedProjectVersion: b.sprintServer.planning.projectVersion,
        expectedTaskRevision: 7,
      });
      b.sprintServer.sprint = {
        ...b.sprintServer.sprint,
        state: 'active',
        version: 3,
        startedAt: '2026-11-20T00:00:00.000Z',
        capabilities: { canEdit: true, canStart: false, canClose: true, canChangeScope: true },
      };
      b.sprintServer.scope.sprintVersion = 3;
      return Response.json({
        operation: {
          activityId: 'a',
          type: 'start-sprint',
          sprintId: 's',
          enteredVisitId: null,
          exitedVisitId: null,
        },
        current: b.sprintServer.sprint,
      });
    };
    await b.click('Confirm start', dialog(b));
    await b.clock.advance(500);
    assert.equal(posts(b).length, 1);
    assert.equal(queryByRole(b.container, 'dialog'), null);
  },
);

test(
  'close confirmation uses the reviewed destination even after the raw select changes',
  { timeout: 10000 },
  async (t) => {
    const b = await openScreen(t);
    await b.click('Review closure');
    await b.select('Pending work destination', 'backlog', dialog(b));
    assert.equal(
      b.sprintServer.requests.some((r) => r.path.endsWith('close-preview')),
      false,
    );
    await b.click('Get preview', dialog(b));
    assert.match(dialog(b).textContent, /Complete server totals/);
    await b.select('Pending work destination', 'target', dialog(b));
    assert.equal(b.sprintServer.requests.filter((r) => r.path.endsWith('close-preview')).length, 1);
    assert.equal(dialog(b).querySelector('select').value, 'target');
    b.sprintServer.post = ({ init }) => {
      const input = JSON.parse(init.body);
      assert.equal(input.destination, 'backlog');
      assert.equal(input.previewHash, 'a'.repeat(64));
      const result = closeResult({ ...preview('backlog'), workspaceId: 'a' });
      result.current.workspaceId = 'a';
      result.closure.workspaceId = 'a';
      b.sprintServer.sprint = result.current;
      b.sprintServer.closure = result.closure;
      return Response.json(result);
    };
    await b.click('Confirm closure', dialog(b));
    await b.clock.advance(500);
    assert.equal(posts(b).length, 1);
    assert.ok(getByRole(b.container, 'heading', { name: 'Results at closure' }));
    assert.equal(queryByRole(b.container, 'button', { name: 'Review closure' }), null);
  },
);

for (const raw of ['', '0', '13'])
  test(
    `Task detail has explicit independent estimate lifetime and submits raw '${raw}' distinctly`,
    { timeout: 10000 },
    async (t) => {
      const b = await openScreen(t, {
        search: '?workspace=a&project=p&task=t1',
        configure(_b, s) {
          s.task.snapshot.estimatePoints = 13;
        },
      });
      const section = getByRole(b.container, 'heading', {
        name: 'Task planning',
        exact: true,
      }).closest('section');
      assert.equal(section.querySelectorAll('form').length, 0);
      await b.click('Edit estimate', section);
      assert.equal(section.querySelectorAll('form').length, 1);
      assert.equal(queryByRole(section, 'button', { name: 'Change participation' }), null);
      assert.equal(b.document.activeElement.tagName, 'SELECT');
      await b.select('Estimate', raw, section);
      assert.equal(posts(b).length, 0);
      b.sprintServer.post = ({ init }) => {
        const input = JSON.parse(init.body);
        assert.deepEqual(input, {
          expectedVersion: 3,
          estimatePoints: raw === '' ? null : Number(raw),
        });
        b.sprintServer.task.snapshot = {
          ...b.sprintServer.task.snapshot,
          estimatePoints: input.estimatePoints,
          version: 4,
        };
        return Response.json(b.sprintServer.task);
      };
      await b.click('Save estimate', section);
      await b.clock.advance(500);
      assert.equal(posts(b).length, 1);
    },
  );

test(
  'read-only canonical Task planning/history has no edit button, mutation form or preview call',
  { timeout: 10000 },
  async (t) => {
    const b = await openScreen(t, {
      search: '?workspace=a&project=p&task=t1',
      configure(_b, s) {
        s.task.capabilities = { canEstimate: false, canChangeScope: false };
      },
    });
    const section = getByRole(b.container, 'heading', {
      name: 'Task planning',
      exact: true,
    }).closest('section');
    assert.equal(section.querySelectorAll('form').length, 0);
    assert.equal(queryByRole(section, 'button', { name: 'Edit estimate' }), null);
    assert.equal(queryByRole(section, 'button', { name: 'Change participation' }), null);
    assert.match(section.textContent, /Planning history|Task planning history/);
    assert.equal(posts(b).length, 0);
    assert.equal(
      b.sprintServer.requests.some((r) => r.path.endsWith('close-preview')),
      false,
    );
  },
);

test(
  'sprint401 fences former project/task/sprint DOM until explicit parent verification',
  { timeout: 10000 },
  async (t) => {
    const b = await openScreen(t);
    await b.click('Edit sprint');
    await b.input(
      getByRole(dialog(b), 'textbox', { name: 'Goal', exact: true }),
      'Private unsaved goal',
    );
    const verifiedReads = b.reads('/api/v1/identity/session').length;
    b.sprintServer.post = () => Response.json({ code: 'signed-out' }, { status: 401 });
    await b.click('Save changes', dialog(b));
    assert.equal(queryByRole(b.container, 'dialog'), null);
    assert.doesNotMatch(b.container.textContent, /Private unsaved goal|Project p|Sprint time zone/);
    assert.equal(b.reads('/api/v1/identity/session').length, verifiedReads);
    await b.click('Verify session');
    await b.clock.advance(500);
    assert.ok(b.reads('/api/v1/identity/session').length > verifiedReads);
    assert.match(b.container.textContent, /Project p/);
    assert.doesNotMatch(b.container.textContent, /Private unsaved goal/);
  },
);

test(
  'composed unknown recovery protects Back/latest intent and retries the original body/key before navigation',
  { timeout: 10000 },
  async (t) => {
    const b = await sprintIntegrationBrowser(t);
    const h = await b.owners();
    await act(async () => h.state.begin('edit-sprint'));
    await act(async () => h.state.changeField('goal', 'Captured goal'));
    b.sprintServer.post = () => {
      throw new Error('Lost response');
    };
    await act(async () => h.state.submitForm());
    const recovery = h.state.sprints.recovery;
    assert.equal(h.state.sprints.mutation.status, 'unknown');
    await act(async () => h.state.parent.selectTask('t1'));
    await act(async () => h.state.selectSprint('target'));
    assert.equal(h.state.parent.selection.taskId, null);
    assert.equal(h.state.parent.sprintLocation.sprintId, 's');
    assert.match(h.state.parent.integratedNavigation.url, /sprint=target/);
    assert.equal(h.state.sprints.recovery, recovery);
    b.sprintServer.post = () => Response.json(b.sprintServer.sprint);
    await act(async () => h.state.sprints.retrySave());
    await b.clock.advance(500);
    assert.equal(posts(b).length, 2);
    assert.equal(posts(b)[1].init.body, posts(b)[0].init.body);
    assert.equal(
      posts(b)[1].init.headers['Idempotency-Key'],
      posts(b)[0].init.headers['Idempotency-Key'],
    );
    assert.equal(h.state.parent.sprintLocation.sprintId, 'target');
    assert.equal(h.state.parent.integratedNavigation, null);
  },
);

test(
  'both owners retain drafts across guarded view navigation; Stay preserves and discard is explicit',
  { timeout: 10000 },
  async (t) => {
    const b = await sprintIntegrationBrowser(t, { search: '?workspace=a&project=p' });
    const h = await b.owners();
    await act(async () => h.state.parent.stage(createDraft()));
    await act(async () => h.state.selectView('sprints'));
    assert.equal(h.state.parent.sprintLocation.view, 'tasks');
    assert.equal(h.state.parent.draft.fields.title, 'Retained intent');
    await act(async () => h.state.parent.resolveIntegratedNavigation('stay'));
    assert.equal(h.state.parent.draft.fields.title, 'Retained intent');
    await act(async () => h.state.selectView('sprints'));
    await act(async () => h.state.parent.resolveIntegratedNavigation('discard'));
    assert.equal(h.state.parent.sprintLocation.view, 'sprints');
    assert.equal(h.state.parent.draft, null);
    await act(async () => h.state.selectSprint('s'));
    await act(async () => h.state.begin('edit-sprint'));
    await act(async () => h.state.parent.stage(createDraft()));
    assert.equal(
      h.state.parent.draft,
      null,
      'task owner cannot replace the sprint editing lifetime',
    );
    assert.ok(h.state.sprints.draft);
    assert.equal(posts(b).length + b.posts().length, 0);
  },
);

test(
  'pending cannot be discarded and latest requested navigation releases only after confirmed success',
  { timeout: 10000 },
  async (t) => {
    const b = await sprintIntegrationBrowser(t);
    const h = await b.owners();
    const held = deferred();
    b.sprintServer.post = () => held.promise;
    await act(async () => h.state.begin('edit-sprint'));
    let saving;
    await act(async () => {
      saving = h.state.submitForm();
    });
    await act(async () => h.state.parent.selectTask('t1'));
    await act(async () => h.state.parent.resolveIntegratedNavigation('discard'));
    assert.equal(h.state.sprints.mutation.status, 'pending');
    assert.ok(h.state.editing);
    assert.equal(h.state.parent.selection.taskId, null);
    await act(async () => {
      held.resolve(Response.json(b.sprintServer.sprint));
      await saving;
    });
    await b.clock.advance(500);
    assert.equal(h.state.parent.selection.taskId, 't1');
    assert.equal(posts(b).length, 1);
  },
);

test(
  'temporary verification masks raw fields and private parent projections; replacement cannot restore them',
  { timeout: 10000 },
  async (t) => {
    const b = await sprintIntegrationBrowser(t);
    const h = await b.owners();
    await act(async () => h.state.begin('edit-sprint'));
    await act(async () => h.state.changeField('goal', 'Private local field'));
    const hold = b.server.holdNext('/api/v1/identity/session');
    let checking;
    await act(async () => {
      checking = h.state.parent.refresh();
    });
    assert.equal(h.state.editing, null);
    assert.equal(h.state.model.resources, null);
    assert.equal(h.state.parent.project, null);
    await act(async () => {
      hold.resolve(Response.json(b.server.session));
      await checking;
    });
    assert.equal(h.state.editing.form.fields.goal, 'Private local field');
    b.server.session = identitySession('replacement');
    await act(async () => h.state.parent.refresh());
    assert.equal(h.state.editing, null);
    assert.equal(h.state.sprints.draft, null);
  },
);

test(
  'a pending task write protects every composed navigation intent and unknown retry releases only the latest one',
  { timeout: 10000 },
  async (t) => {
    const b = await sprintIntegrationBrowser(t, { search: '?workspace=a&project=p' });
    const h = await b.owners();
    await act(async () => h.state.parent.stage(createDraft()));
    const held = b.server.holdNext((request) => request.options.method === 'POST');
    let saving;
    await act(async () => {
      saving = h.state.parent.submit();
    });
    const originalURL = h.state.parent.url;
    for (const request of [
      () => h.state.parent.setTaskScope('mine'),
      () => h.state.parent.setSearchQuery('retained search'),
      () => h.state.parent.setDiscoveryProject('p'),
      () => h.state.parent.setTaskLayout('board'),
      () => h.state.parent.setTaskFilters({ status: 'todo' }),
      () => h.state.parent.setTaskColumn('done'),
    ]) {
      await act(async () => request());
      assert.equal(h.state.parent.url, originalURL);
      assert.equal(h.state.parent.mutationPending, 'create-task');
      assert.equal(b.posts().length, 1);
      assert.ok(h.state.parent.integratedNavigation);
    }
    assert.match(h.state.parent.integratedNavigation.url, /column=done/);
    await act(async () => h.state.parent.resolveIntegratedNavigation('discard'));
    assert.equal(h.state.parent.mutationPending, 'create-task');
    await act(async () => {
      held.reject(new Error('Lost task write response'));
      await saving;
    });
    assert.ok(h.state.parent.retryTarget);
    assert.equal(h.state.parent.url, originalURL);
    await act(async () => h.state.parent.retrySave());
    await b.clock.advance(500);
    assert.equal(h.state.parent.taskView.column, 'done');
    assert.equal(h.state.parent.taskScope, 'project');
    assert.equal(h.state.parent.integratedNavigation, null);
    assert.equal(h.state.parent.retryTarget, null);
    const [first, retry] = b.posts();
    assert.equal(b.posts().length, 2);
    assert.equal(retry.options.body, first.options.body);
    assert.equal(
      new globalThis.Headers(retry.options.headers).get('idempotency-key'),
      new globalThis.Headers(first.options.headers).get('idempotency-key'),
    );
  },
);

for (const verification of ['loading', 'error'])
  test(
    `raw integration drafts expire while parent verification is ${verification} and cannot return on same-session renewal`,
    { timeout: 10000 },
    async (t) => {
      const b = await sprintIntegrationBrowser(t);
      const h = await b.owners();
      await act(async () => h.state.begin('edit-sprint'));
      await act(async () => h.state.changeField('goal', 'Expired private buffer'));
      const held = b.server.holdNext('/api/v1/identity/session');
      let refreshing;
      await act(async () => {
        refreshing = h.state.parent.refresh();
      });
      if (verification === 'error')
        await act(async () => {
          held.reject(new Error('Verification unavailable'));
          await refreshing;
        });
      assert.equal(h.state.parent.status, verification);
      assert.equal(h.state.editing, null);
      assert.equal(h.state.parent.navigationProtected(), true);
      await b.clock.advance(60001);
      assert.equal(h.state.sprints.status, 'signed-out');
      assert.equal(
        h.state.parent.navigationProtected(),
        false,
        'expiry must clear the hidden raw buffer as well as the controller draft',
      );
      b.server.session = identitySession('human', fixedNow + 120000);
      if (verification === 'loading')
        await act(async () => {
          held.resolve(Response.json(b.server.session));
          await refreshing;
        });
      if (verification === 'loading')
        assert.equal(
          h.state.model.visible,
          false,
          'the expired verification response cannot reopen a retired lifetime',
        );
      await act(async () => h.state.parent.refresh());
      assert.equal(h.state.model.visible, true);
      assert.equal(
        h.state.editing,
        null,
        'renewal after original expiry cannot revive the private field values',
      );
      assert.equal(h.state.sprints.draft, null);
      assert.equal(posts(b).length, 0);
    },
  );

test(
  'settings and creation are separate explicit commands; malformed scales and empty dates do not save',
  { timeout: 10000 },
  async (t) => {
    const b = await openScreen(t, { search: '?workspace=a&project=p&projectView=sprints' });
    await b.click('Planning settings');
    await b.input(getByRole(dialog(b), 'textbox', { name: 'Point scale' }), '0,,2');
    await b.click('Save changes', dialog(b));
    assert.equal(posts(b).length, 0);
    await b.input(getByRole(dialog(b), 'textbox', { name: 'Point scale' }), '0, 2, 8');
    await b.input(
      getByRole(dialog(b), 'textbox', { name: 'Project time zone' }),
      'America/Caracas',
    );
    b.sprintServer.post = ({ init }) => {
      const input = JSON.parse(init.body);
      assert.deepEqual(input, {
        expectedVersion: 2,
        mode: 'scrum',
        timeZone: 'America/Caracas',
        pointScale: [0, 2, 8],
      });
      b.sprintServer.planning = { ...b.sprintServer.planning, ...input, projectVersion: 3 };
      return Response.json(b.sprintServer.planning);
    };
    await b.click('Save changes', dialog(b));
    await b.clock.advance(500);
    await b.click('Create sprint');
    await b.click('Create sprint', dialog(b));
    assert.equal(posts(b).length, 1);
    await b.input(getByRole(dialog(b), 'textbox', { name: 'Name' }), 'Next sprint');
    await b.input(getByRole(dialog(b), 'textbox', { name: 'Goal' }), 'Complete the next slice');
    await b.input(dialog(b).querySelector('input[type="date"]'), '2026-12-04');
    await b.input(dialog(b).querySelectorAll('input[type="date"]')[1], '2026-12-18');
    b.sprintServer.post = ({ init }) => {
      const input = JSON.parse(init.body);
      assert.equal(input.expectedProjectVersion, 3);
      assert.equal(input.endDateExclusive, '2026-12-18');
      const sprint = {
        ...plannedSprint('next'),
        ...input,
        workspaceId: 'a',
        timeZone: 'America/Caracas',
      };
      b.sprintServer.list.items.push(sprint);
      b.sprintServer.list.total++;
      return Response.json(sprint);
    };
    await b.click('Create sprint', dialog(b));
    await b.clock.advance(500);
    assert.equal(posts(b).length, 2);
    assert.match(b.container.textContent, /Next sprint/);
  },
);

test(
  'participation loads a paged destination before explicit save and retries an unknown result only through the rendered control',
  { timeout: 10000 },
  async (t) => {
    const b = await openScreen(t, {
      search: '?workspace=a&project=p&task=t1',
      configure(_browser, server) {
        server.list.items = [server.sprint];
        server.list.nextCursor = 'destination-tail';
        const get = server.get;
        server.get = (request) =>
          request.path.endsWith('/sprints') && request.query.get('cursor') === 'destination-tail'
            ? Response.json({ ...server.list, items: [server.target], nextCursor: null })
            : get(request);
      },
    });
    const section = () =>
      getByRole(b.container, 'heading', { name: 'Task planning', exact: true }).closest('section');
    const participation = () => getByRole(section(), 'combobox', { name: 'Sprint participation' });
    await b.click('Change participation', section());
    assert.equal(
      [...participation().options].some((option) => option.value === 'target'),
      false,
    );
    assert.equal(participation().value, 's');
    assert.equal(posts(b).length, 0);
    const beforePage = b.sprintServer.requests.length;
    await b.click('Load more', section());
    assert.deepEqual(
      b.sprintServer.requests
        .slice(beforePage)
        .map(({ path, query, init }) => [init.method, path, query.toString()]),
      [['GET', '/api/v1/workspaces/a/projects/p/sprints', 'cursor=destination-tail']],
    );
    assert.equal(
      [...participation().options].some((option) => option.value === 'target'),
      true,
    );
    assert.equal(queryByRole(section(), 'button', { name: 'Load more' }), null);
    const beforeTarget = b.sprintServer.requests.length;
    await b.select('Sprint participation', 'target', section());
    assert.deepEqual(
      b.sprintServer.requests
        .slice(beforeTarget)
        .map(({ path, query, init }) => [init.method, path, query.toString()]),
      [['GET', '/api/v1/workspaces/a/projects/p/sprints/target', '']],
    );
    assert.equal(participation().value, 'target');
    assert.equal(posts(b).length, 0);
    const expectedInput = {
      expectedTaskVersion: 3,
      expectedCurrentParticipationId: 'visit',
      expectedSourceVersion: 2,
      targetSprintId: 'target',
      expectedTargetVersion: 1,
    };
    b.sprintServer.post = ({ init }) => {
      assert.deepEqual(JSON.parse(init.body), expectedInput);
      throw new Error('Committed response lost');
    };
    await b.click('Save participation', section());
    assert.equal(posts(b).length, 1);
    assert.equal(
      getByRole(section(), 'button', { name: 'Retry the same operation' }).disabled,
      false,
    );
    const original = posts(b)[0].init;
    b.sprintServer.task.snapshot.version = 12;
    b.sprintServer.task.currentParticipation = null;
    b.sprintServer.target.version = 9;
    await act(async () => b.server.streams.at(-1).emit({ type: 'reset' }));
    await b.clock.advance(500);
    await b.flush();
    assert.equal(posts(b).length, 1, 'new server reads never retry an unknown write');
    b.sprintServer.post = ({ init }) => {
      assert.equal(init.body, original.body);
      assert.equal(init.headers['Idempotency-Key'], original.headers['Idempotency-Key']);
      return Response.json({
        operation: {
          type: 'set-task-sprint',
          activityId: 'a',
          sprintId: 'target',
          enteredVisitId: 'new',
          exitedVisitId: 'visit',
        },
        current: b.sprintServer.task,
      });
    };
    assert.equal(
      queryByRole(b.container, 'heading', { name: 'Task planning', exact: true }),
      null,
      'invalidated planning is hidden while exact unknown recovery remains reachable',
    );
    await b.click('Retry the same operation');
    await b.clock.advance(500);
    await b.flush();
    assert.equal(posts(b).length, 2);
    assert.deepEqual(JSON.parse(posts(b)[1].init.body), expectedInput);
    assert.equal(queryByRole(section(), 'button', { name: 'Retry the same operation' }), null);
    assert.match(section().textContent, /Change confirmed by the server/);
    assert.equal(section().querySelectorAll('form').length, 0);
    await b.click('Edit estimate', section());
    await act(async () =>
      b.document.activeElement.dispatchEvent(
        new b.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      ),
    );
    await b.flush();
    assert.equal(section().querySelectorAll('form').length, 0);
    assert.equal(posts(b).length, 2);
  },
);

test(
  '409 comparison retains human fields separately and requires reload/rebase plus a separate save',
  { timeout: 10000 },
  async (t) => {
    const b = await openScreen(t);
    await b.click('Edit sprint');
    await b.input(getByRole(dialog(b), 'textbox', { name: 'Goal' }), 'My retained goal');
    b.sprintServer.sprint.goal = 'Another author goal';
    b.sprintServer.sprint.version = 7;
    b.sprintServer.post = () =>
      Response.json({ code: 'version-conflict', current: b.sprintServer.sprint }, { status: 409 });
    await b.click('Save changes', dialog(b));
    assert.match(dialog(b).textContent, /My retained goal/);
    assert.match(dialog(b).textContent, /Another author goal/);
    assert.equal(
      queryByRole(dialog(b), 'button', { name: 'Keep my changes on the reviewed data' }),
      null,
    );
    await b.click('Reload', dialog(b));
    await b.click('Keep my changes on the reviewed data', dialog(b));
    assert.equal(posts(b).length, 1);
    assert.equal(getByRole(dialog(b), 'textbox', { name: 'Goal' }).value, 'My retained goal');
    b.sprintServer.post = ({ init }) => {
      const input = JSON.parse(init.body);
      assert.equal(input.expectedVersion, 7);
      assert.equal(input.goal, 'My retained goal');
      b.sprintServer.sprint = { ...b.sprintServer.sprint, ...input, version: 8 };
      return Response.json(b.sprintServer.sprint);
    };
    await b.click('Save changes', dialog(b));
    await b.clock.advance(500);
    assert.equal(posts(b).length, 2);
  },
);

test(
  'complete pending preview and changed continuation cannot confirm an obsolete close decision',
  { timeout: 10000 },
  async (t) => {
    const b = await openScreen(t);
    const original = b.sprintServer.get;
    b.sprintServer.get = (request) => {
      if (!request.path.endsWith('/close-preview')) return original(request);
      const page = {
        ...preview('backlog'),
        workspaceId: 'a',
        total: 103,
        pendingParticipants: 103,
        nextCursor: 'tail',
      };
      page.items = [{ ...page.items[0], taskId: 't1' }];
      if (request.query.has('cursor'))
        return Response.json({
          ...page,
          previewHash: 'b'.repeat(64),
          items: [{ ...page.items[0], participationId: 'second' }],
          nextCursor: null,
        });
      return Response.json(page);
    };
    await b.click('Review closure');
    await b.select('Pending work destination', 'backlog', dialog(b));
    await b.click('Get preview', dialog(b));
    assert.match(dialog(b).textContent, /103/);
    const before = b.sprintServer.requests.filter((r) => r.path.endsWith('close-preview')).length;
    await b.click('Load more', getByRole(dialog(b), 'region', { name: 'Closure consequences' }));
    assert.equal(getByRole(dialog(b), 'button', { name: 'Confirm closure' }).disabled, true);
    assert.match(dialog(b).textContent, /needs refreshing|no longer current/);
    assert.equal(
      b.sprintServer.requests.filter((r) => r.path.endsWith('close-preview')).length,
      before + 1,
    );
    assert.equal(posts(b).length, 0);
    await b.click('Get preview', dialog(b));
    assert.equal(getByRole(dialog(b), 'button', { name: 'Confirm closure' }).disabled, false);
  },
);

function historyEntry(id, kind = 'entry') {
  return {
    id,
    sprintId: 's',
    taskId: 't1',
    participationId: 'visit',
    ordinal: Number(id.slice(1)),
    kind,
    action: 'set-task-sprint',
    occurredAt: '2026-11-20T00:00:00.000Z',
    before: null,
    after: { version: 1, status: 'todo', estimatePoints: 0, parentTaskId: null, archivedAt: null },
    actor: {
      principalId: 'agent',
      kind: 'agent',
      name: 'Builder from public history',
      active: false,
    },
    provenance: {
      actorPrincipalId: 'agent',
      executionMode: 'autonomous',
      source: 'mcp',
      grantId: 'grant',
    },
  };
}
test(
  'canonical history paging retains actor/provenance and changed pages require a deliberate first-page reload',
  { timeout: 10000 },
  async (t) => {
    let changed = true;
    const b = await openScreen(t, {
      configure(_b, s) {
        const original = s.get;
        s.history = { ...s.history, items: [historyEntry('h1')], total: 2, nextCursor: 'tail' };
        s.get = (request) => {
          if (!request.path.endsWith('/history')) return original(request);
          if (request.query.has('cursor'))
            return Response.json({
              ...s.history,
              taskRevision: changed ? 99 : s.history.taskRevision,
              items: [historyEntry('h2', 'task-change')],
              nextCursor: null,
            });
        };
      },
    });
    let section = getByRole(b.container, 'heading', {
      name: 'Sprint history',
      exact: true,
    }).closest('section');
    assert.match(section.textContent, /Builder from public history|Agent|MCP/);
    await b.click('Load more', section);
    assert.match(section.textContent, /History changed/);
    assert.equal(section.querySelectorAll('ol > li').length, 1);
    changed = false;
    await b.click('Reload', section);
    await b.click('Load more', section);
    assert.equal(section.querySelectorAll('ol > li').length, 2);
    assert.equal(posts(b).length, 0);
  },
);

test(
  'read-only closed results page frozen outcomes independently of live Task changes',
  { timeout: 10000 },
  async (t) => {
    const b = await openScreen(t, {
      configure(_b, s) {
        const closed = closeResult(preview('target'));
        s.sprint = { ...closed.current, workspaceId: 'a' };
        s.closure = { ...closed.closure, workspaceId: 'a', total: 2 };
        s.outcomes = {
          ...s.outcomes,
          total: 2,
          items: [
            {
              ...s.outcomes.items[0],
              disposition: 'done',
              snapshot: { ...s.task.snapshot, status: 'done', estimatePoints: 0 },
            },
          ],
          nextCursor: 'tail',
        };
        s.task.snapshot = { ...s.task.snapshot, status: 'in_progress', estimatePoints: 13 };
        const original = s.get;
        s.get = (request) =>
          request.path.endsWith('/outcomes') && request.query.has('cursor')
            ? Response.json({
                ...s.outcomes,
                items: [
                  {
                    ...s.outcomes.items[0],
                    id: 'outcome2',
                    taskId: 't2',
                    participationId: 'visit2',
                    disposition: 'carried',
                    targetSprintId: 'target',
                    targetParticipationId: 'target-visit',
                    snapshot: { ...s.task.snapshot, status: 'todo' },
                  },
                ],
                nextCursor: null,
              })
            : original(request);
      },
    });
    const section = getByRole(b.container, 'heading', { name: 'Results at closure' }).closest(
      'section',
    );
    assert.match(section.textContent, /Done/);
    await b.click('Load more', section);
    assert.match(section.textContent, /Carried to another sprint/);
    assert.equal(section.querySelectorAll('ul > li').length, 2);
    assert.equal(queryByRole(b.container, 'button', { name: 'Edit sprint' }), null);
    assert.equal(queryByRole(b.container, 'button', { name: 'Review start' }), null);
    assert.equal(queryByRole(b.container, 'button', { name: 'Review closure' }), null);
    assert.equal(
      b.sprintServer.requests.some((r) => r.path.endsWith('close-preview')),
      false,
    );
  },
);

test(
  'capability loss removes an open mutation form; restored authority does not remount it until explicit review',
  { timeout: 10000 },
  async (t) => {
    const b = await openScreen(t);
    await b.click('Edit sprint');
    await b.input(getByRole(dialog(b), 'textbox', { name: 'Goal' }), 'Retained private decision');
    b.sprintServer.sprint.capabilities.canEdit = false;
    await act(async () => b.server.streams.at(-1).emit({ type: 'reset' }));
    await b.clock.advance(500);
    assert.equal(queryByRole(b.container, 'dialog'), null);
    assert.doesNotMatch(b.container.textContent, /Retained private decision/);
    b.sprintServer.sprint.capabilities.canEdit = true;
    await act(async () => b.server.streams.at(-1).emit({ type: 'reset' }));
    await b.clock.advance(500);
    assert.equal(queryByRole(b.container, 'dialog'), null);
    await b.click('Review again before saving');
    assert.equal(
      getByRole(dialog(b), 'textbox', { name: 'Goal' }).value,
      'Retained private decision',
    );
    assert.equal(posts(b).length, 0);
  },
);

test(
  'Back and beforeunload protect a raw close-review lifetime before any preview/write',
  { timeout: 10000 },
  async (t) => {
    const b = await sprintIntegrationBrowser(t);
    const h = await b.owners();
    await act(async () => h.state.beginClose());
    const before = new b.window.Event('beforeunload', { cancelable: true });
    b.window.dispatchEvent(before);
    assert.equal(before.defaultPrevented, true);
    b.window.history.pushState({}, '', '/projects?workspace=a&project=p&task=t1');
    await b.event('popstate');
    assert.equal(h.state.parent.selection.taskId, null);
    assert.match(b.window.location.search, /projectView=sprints/);
    await act(async () => h.state.parent.resolveIntegratedNavigation('stay'));
    assert.ok(h.state.editing.close);
    await act(async () => h.state.discard());
    const after = new b.window.Event('beforeunload', { cancelable: true });
    b.window.dispatchEvent(after);
    assert.equal(after.defaultPrevented, false);
    assert.equal(posts(b).length, 0);
  },
);

test(
  'production guarded links mount one reachable decision and discard performs only the reviewed navigation',
  { timeout: 10000 },
  async (t) => {
    const b = await openScreen(t);
    await b.click('Edit sprint');
    await b.input(getByRole(dialog(b), 'textbox', { name: 'Goal' }), 'Keep until a decision');
    const tasks = getByRole(b.container, 'link', { name: 'Tasks', exact: true });
    await act(async () => tasks.click());
    await b.flush();
    assert.equal(dialog(b).getAttribute('aria-modal'), 'true');
    assert.match(dialog(b).textContent, /Resolve changes before leaving|unsaved draft/);
    assert.equal(dialog(b).contains(b.document.activeElement), true);
    assert.equal(b.container.querySelectorAll('[role="dialog"]').length, 1);
    assert.equal(b.container.querySelector('main').hasAttribute('inert'), true);
    await b.click('Stay here', dialog(b));
    assert.equal(getByRole(dialog(b), 'textbox', { name: 'Goal' }).value, 'Keep until a decision');
    const external = b.document.createElement('a');
    external.href = 'https://help.example.test/projects?workspace=a&project=p#sprint-guide';
    b.document.body.append(external);
    await act(async () => external.click());
    await b.flush();
    assert.ok(
      dialog(b).textContent.includes(external.href),
      'external review identifies its actual origin and full destination',
    );
    await b.click('Stay here', dialog(b));
    external.remove();
    assert.equal(getByRole(dialog(b), 'textbox', { name: 'Goal' }).value, 'Keep until a decision');
    for (const key of ['ctrlKey', 'metaKey', 'shiftKey', 'altKey']) {
      const event = new b.window.MouseEvent('click', {
        [key]: true,
        bubbles: true,
        cancelable: true,
      });
      tasks.dispatchEvent(event);
      assert.equal(event.defaultPrevented, false);
    }
    await act(async () => tasks.click());
    await b.flush();
    await b.click('Discard local work and continue', dialog(b));
    await b.clock.advance(500);
    await b.flush();
    assert.equal(queryByRole(b.container, 'dialog'), null);
    assert.equal(new URL(b.window.location.href).searchParams.has('projectView'), false);
    assert.equal(posts(b).length, 0);
  },
);

for (const owner of ['task', 'sprint'])
  test(
    `an external projects-shaped link retains its full destination and the ${owner} owner's work`,
    { timeout: 10000 },
    async (t) => {
      const b = await sprintIntegrationBrowser(
        t,
        owner === 'task' ? { search: '?workspace=a&project=p' } : {},
      );
      const h = await b.owners();
      await act(async () =>
        owner === 'task' ? h.state.parent.stage(createDraft()) : h.state.beginClose(),
      );
      const link = b.document.createElement('a');
      link.href = 'https://help.example.test/projects?workspace=a&project=p#sprint-guide';
      link.textContent = 'External planning guide';
      b.document.body.append(link);
      const click = new b.window.MouseEvent('click', { bubbles: true, cancelable: true });
      await act(async () => link.dispatchEvent(click));
      assert.equal(click.defaultPrevented, true);
      assert.equal(h.state.parent.integratedNavigation?.url, link.href);
      await act(async () => h.state.parent.resolveIntegratedNavigation('stay'));
      assert.equal(h.state.parent.integratedNavigation, null);
      assert.ok(owner === 'task' ? h.state.parent.draft : h.state.editing.close);
      assert.equal(b.posts().length + posts(b).length, 0);
      link.remove();
    },
  );

test(
  'discarded Back and invalid latest URL cannot submit or restore an old sprint draft',
  { timeout: 10000 },
  async (t) => {
    const b = await sprintIntegrationBrowser(t);
    const h = await b.owners();
    await act(async () => h.state.begin('edit-sprint'));
    b.window.history.pushState({}, '', '/projects?workspace=a&project=p&task=t1');
    await b.event('popstate');
    assert.equal(h.state.parent.selection.taskId, null);
    await act(async () => h.state.parent.resolveIntegratedNavigation('discard'));
    assert.equal(h.state.parent.selection.taskId, 't1');
    assert.equal(h.state.sprints.draft, null);
    await act(async () => h.state.selectView('sprints'));
    await act(async () => h.state.selectSprint('s'));
    await act(async () => h.state.begin('edit-sprint'));
    b.window.history.pushState(
      {},
      '',
      '/projects?workspace=a&project=p&projectView=sprints&sprint=../invalid',
    );
    await b.event('popstate');
    assert.ok(h.state.parent.integratedNavigation);
    await act(async () => h.state.parent.resolveIntegratedNavigation('discard'));
    assert.equal(h.state.parent.status, 'error');
    assert.equal(h.state.parent.project, null);
    assert.equal(h.state.model.resources, null);
    assert.equal(posts(b).length, 0);
  },
);

test(
  'narrow sprint modal and sidebar keep their existing independent focus and scroll ownership',
  { timeout: 10000 },
  async (t) => {
    const b = await openScreen(t, {
      configure(browser) {
        browser.replace(browser.window, 'matchMedia', (media) => ({
          media,
          matches: media.includes('max-width'),
          addEventListener() {},
          removeEventListener() {},
        }));
      },
    });
    await b.click('Planning settings');
    assert.equal(dialog(b).contains(b.document.activeElement), true);
    assert.equal(b.document.body.style.overflow, 'hidden');
    await b.click('Back', dialog(b));
    assert.equal(b.document.body.style.overflow, '');
    await b.click('Open navigation');
    assert.equal(b.document.activeElement.closest('aside') !== null, true);
    await b.click('Close navigation', b.container.querySelector('aside'));
    assert.equal(b.container.querySelector('main').hasAttribute('inert'), false);
  },
);

test('round-one: accepted task Back cancels an obsolete sprint departure without losing the task draft', async (t) => {
  const b = await sprintIntegrationBrowser(t, { search: '?workspace=a&project=p&task=t1' });
  const h = await b.owners();
  await act(async () => h.state.parent.stage(createDraft()));
  await act(async () => h.state.selectView('sprints'));
  assert.ok(h.state.parent.integratedNavigation);
  b.window.history.pushState({}, '', '/projects?workspace=a&project=p&task=t2');
  await b.event('popstate');
  assert.equal(h.state.parent.selection.taskId, 't2');
  assert.equal(h.state.parent.draft.fields.title, 'Retained intent');
  assert.equal(h.state.parent.integratedNavigation, null);
  await act(async () => h.state.parent.discardDraft());
  await b.clock.advance(500);
  assert.equal(h.state.parent.selection.taskId, 't2');
  assert.equal(h.state.parent.sprintLocation.view, 'tasks');
  assert.equal(h.state.parent.integratedNavigation, null);
  assert.equal(posts(b).length + b.posts().length, 0);
});

test('round-one: a newer workspace decision replaces the integrated departure and keeps the original task guard', async (t) => {
  const b = await sprintIntegrationBrowser(t, { search: '?workspace=a&project=p' });
  const h = await b.owners();
  await act(async () => h.state.parent.stage(createDraft()));
  await act(async () => h.state.selectView('sprints'));
  b.window.history.pushState({}, '', '/projects?workspace=b');
  await b.event('popstate');
  assert.equal(h.state.parent.selection.workspaceId, 'a');
  assert.equal(h.state.parent.workspaceNavigation.workspaceId, 'b');
  assert.equal(h.state.parent.integratedNavigation, null);
  await act(async () => h.state.parent.resolveWorkspaceNavigation('stay'));
  assert.equal(h.state.parent.draft.fields.title, 'Retained intent');
  await act(async () => h.state.parent.selectWorkspace('b'));
  await act(async () => h.state.parent.resolveWorkspaceNavigation('discard'));
  await b.clock.advance(500);
  assert.equal(h.state.parent.selection.workspaceId, 'b');
  assert.equal(h.state.parent.sprintLocation.view, 'tasks');
  assert.equal(h.state.parent.integratedNavigation, null);
  assert.equal(h.state.parent.workspaceNavigation, null);
  assert.equal(posts(b).length + b.posts().length, 0);
});

test('round-one: the latest integrated departure replaces a workspace decision rather than leaving two choices armed', async (t) => {
  const b = await sprintIntegrationBrowser(t, { search: '?workspace=a&project=p' });
  const h = await b.owners();
  let departures = 0;
  await act(async () => h.state.parent.stage(createDraft()));
  await act(async () => h.state.parent.selectWorkspace('b'));
  assert.ok(h.state.parent.workspaceNavigation);
  await act(async () => h.state.parent.navigateAway('/workspaces', () => departures++));
  assert.equal(h.state.parent.workspaceNavigation, null);
  assert.equal(h.state.parent.integratedNavigation.url, '/workspaces');
  await act(async () => h.state.parent.resolveIntegratedNavigation('stay'));
  await act(async () => h.state.parent.resolveWorkspaceNavigation('discard'));
  assert.ok(h.state.parent.draft);
  assert.equal(h.state.parent.selection.workspaceId, 'a');
  assert.equal(departures, 0);
  await act(async () => h.state.parent.navigateAway('/workspaces', () => departures++));
  await act(async () => h.state.parent.resolveIntegratedNavigation('discard'));
  assert.equal(departures, 1);
  assert.equal(h.state.parent.draft, null);
});

for (const current of ['s', null])
  test(`round-one: unchanged participation ${current ?? 'backlog'} cannot submit but the destination remains editable`, async (t) => {
    const b = await openScreen(t, {
      search: '?workspace=a&project=p&task=t1',
      configure(_b, s) {
        if (current === null) s.task.currentParticipation = null;
      },
    });
    const section = getByRole(b.container, 'heading', {
      name: 'Task planning',
      exact: true,
    }).closest('section');
    await b.click('Change participation', section);
    const select = getByRole(section, 'combobox', { name: 'Sprint participation' });
    const submit = () => getByRole(section, 'button', { name: 'Save participation' });
    assert.equal(select.value, current ?? '');
    assert.equal(select.disabled, false);
    assert.equal(submit().disabled, true);
    await act(async () =>
      section
        .querySelector('form')
        .dispatchEvent(new b.window.Event('submit', { bubbles: true, cancelable: true })),
    );
    assert.equal(posts(b).length, 0, 'submit handler also rejects the unchanged decision');
    await b.select('Sprint participation', 'target', section);
    assert.equal(submit().disabled, false);
    await b.select('Sprint participation', current ?? '', section);
    assert.equal(submit().disabled, true);
    assert.equal(select.disabled, false);
    await act(async () =>
      section
        .querySelector('form')
        .dispatchEvent(new b.window.Event('submit', { bubbles: true, cancelable: true })),
    );
    assert.equal(posts(b).length, 0);
    await b.select('Sprint participation', 'target', section);
    b.sprintServer.post = ({ init }) => {
      const input = JSON.parse(init.body);
      assert.equal(input.expectedCurrentParticipationId, current === null ? null : 'visit');
      assert.equal(input.targetSprintId, 'target');
      b.sprintServer.task.currentParticipation = { id: 'new', sprint: b.sprintServer.target };
      return Response.json({
        operation: {
          type: 'set-task-sprint',
          activityId: 'a',
          sprintId: 'target',
          enteredVisitId: 'new',
          exitedVisitId: current === null ? null : 'visit',
        },
        current: b.sprintServer.task,
      });
    };
    await b.click('Save participation', section);
    await b.clock.advance(500);
    assert.equal(posts(b).length, 1);
    assert.equal(
      getByRole(b.container, 'heading', { name: 'Task planning', exact: true })
        .closest('section')
        .querySelector('form'),
      null,
    );
  });

test('round-one: a retained participation decision that becomes canonical after conflict/rebase cannot resubmit', async (t) => {
  const b = await sprintIntegrationBrowser(t, { search: '?workspace=a&project=p&task=t1' });
  const h = await b.owners();
  await act(async () => h.state.begin('set-task-sprint'));
  await act(async () => h.state.changeField('destination', 'target'));
  b.sprintServer.post = () => {
    b.sprintServer.task.snapshot.version++;
    b.sprintServer.task.currentParticipation = { id: 'other', sprint: b.sprintServer.target };
    return Response.json(
      { code: 'version-conflict', current: b.sprintServer.task },
      { status: 409 },
    );
  };
  await act(async () => h.state.submitForm());
  assert.equal(h.state.sprints.mutation.status, 'conflict');
  await act(async () => h.state.sprints.refresh());
  await act(async () => h.state.rebase());
  assert.equal(h.state.editing.form.fields.destination, 'target');
  assert.equal(posts(b).length, 1);
  await act(async () => h.state.submitForm());
  assert.equal(
    posts(b).length,
    1,
    'rebase and explicit submit cannot repeat an unchanged transition',
  );
  assert.ok(h.state.editing.form, 'the retained form stays editable for a different decision');
});

for (const scope of ['mine', 'search'])
  test(`round-one: ${scope} has a reachable parent-only leave review with Stay and explicit discard`, async (t) => {
    const b = await openScreen(t, { search: '?workspace=a&project=p&task=t1' });
    b.server.responses.set('/api/v1/workspaces/a/task-discovery', {
      workspaceId: 'a',
      principalId: 'human',
      query: { scope, q: '', view: 'active', filters: {} },
      revision: 'a'.repeat(64),
      items: [],
      total: 0,
      nextCursor: null,
    });
    await b.click('Edit');
    await b.input(
      getByRole(dialog(b), 'textbox', { name: /^Title/ }),
      'Private retained task decision',
    );
    b.window.history.pushState({}, '', `/projects?workspace=a&taskScope=${scope}`);
    await b.event('popstate');
    await b.flush();
    assert.equal(queryByRole(b.container, 'dialog'), null);
    assert.doesNotMatch(b.container.textContent, /Private retained task decision|Task planning/);
    await act(async () => b.container.querySelector('a[href="/workspaces"]').click());
    await b.flush();
    assert.equal(dialog(b).contains(b.document.activeElement), true);
    assert.equal(b.container.querySelector('main').hasAttribute('inert'), true);
    assert.equal(b.container.querySelectorAll('[role="dialog"]').length, 1);
    assert.match(dialog(b).textContent, /Workspaces|Task work/);
    assert.doesNotMatch(dialog(b).textContent, /Private retained task decision|Sprint work/);
    await b.click('Stay here', dialog(b));
    assert.equal(queryByRole(b.container, 'dialog'), null);
    assert.equal(b.container.querySelector('main').hasAttribute('inert'), false);
    const link = b.document.createElement('a');
    link.href = '/projects?workspace=a&project=p&projectView=sprints&sprint=s';
    b.document.body.append(link);
    await act(async () => link.click());
    await b.flush();
    assert.ok(dialog(b));
    await b.click('Discard local work and continue', dialog(b));
    await b.clock.advance(500);
    await b.flush();
    assert.equal(queryByRole(b.container, 'dialog'), null);
    assert.equal(new URL(b.window.location.href).searchParams.get('projectView'), 'sprints');
    assert.equal(getByRole(b.container, 'combobox', { name: 'Choose sprint' }).value, 's');
    assert.equal(posts(b).length + b.posts().length, 0);
    link.remove();
  });

for (const reason of ['signed-out', 'forbidden'])
  test(`round-one: parent-only navigation review cannot survive ${reason} with former private work`, async (t) => {
    const b = await openScreen(t, { search: '?workspace=a&project=p&task=t1' });
    await b.click('Edit');
    await b.input(
      getByRole(dialog(b), 'textbox', { name: /^Title/ }),
      'Do not remount private work',
    );
    b.window.history.pushState({}, '', '/projects?workspace=a&taskScope=mine');
    await b.event('popstate');
    await act(async () => b.container.querySelector('a[href="/workspaces"]').click());
    await b.flush();
    assert.ok(dialog(b));
    await act(async () => b.server.streams.at(-1).emit({ type: 'denied', reason }));
    await b.flush();
    assert.equal(queryByRole(b.container, 'dialog'), null);
    assert.doesNotMatch(
      b.container.textContent,
      /Do not remount private work|Task planning|Resolve changes before leaving/,
    );
    assert.equal(posts(b).length + b.posts().length, 0);
  });

test('round-one: an authorized deep-linked sprint outside the first100 options stays selected without inflating page counts', async (t) => {
  const b = await openScreen(t, {
    configure(_b, s) {
      s.list.items = Array.from({ length: 100 }, (_, index) => ({
        ...plannedSprint(`page${index}`),
        workspaceId: 'a',
      }));
      s.list.total = 101;
      s.list.nextCursor = 'tail';
      s.sprint.capabilities = {
        canEdit: false,
        canStart: false,
        canClose: false,
        canChangeScope: false,
      };
      s.planning.capabilities = { canConfigurePlanning: false, canCreateSprint: false };
    },
  });
  let chooser = getByRole(b.container, 'combobox', { name: 'Choose sprint' });
  assert.equal(chooser.value, 's');
  assert.equal([...chooser.options].filter((option) => option.value === 's').length, 1);
  assert.match(b.container.textContent, /Loaded 100 of 101/);
  assert.equal(queryByRole(b.container, 'button', { name: 'Edit sprint' }), null);
  b.sprintServer.list.items[99] = b.sprintServer.sprint;
  await act(async () => b.server.streams.at(-1).emit({ type: 'reset' }));
  await b.clock.advance(500);
  chooser = getByRole(b.container, 'combobox', { name: 'Choose sprint' });
  assert.equal(chooser.value, 's');
  assert.equal([...chooser.options].filter((option) => option.value === 's').length, 1);
  assert.match(b.container.textContent, /Loaded 100 of 101/);
  assert.equal(posts(b).length, 0);
});

test('round-one: scope paging respects loading/changed/error state while authorized task links stay available', async (t) => {
  let tail = deferred();
  const b = await openScreen(t, {
    configure(_b, s) {
      s.scope.total = 2;
      s.scope.nextCursor = 'tail';
      const original = s.get;
      s.get = (request) =>
        request.path.endsWith('/scope') && request.query.has('cursor')
          ? tail.promise
          : original(request);
    },
  });
  const section = () =>
    getByRole(b.container, 'heading', { name: 'Scope', exact: true }).closest('section');
  const taskLink = () => getByRole(section(), 'button', { name: /QA-1/ });
  const pager = () => getByRole(section(), 'button', { name: /Load(ing)? more/ });
  assert.equal(pager().disabled, false);
  await b.click('Load more', section());
  assert.equal(pager().disabled, true);
  assert.equal(taskLink().disabled, false);
  await act(async () =>
    tail.resolve(Response.json({ ...b.sprintServer.scope, taskRevision: 99, nextCursor: null })),
  );
  assert.equal(pager().disabled, true, 'changed first page must be reloaded before paging');
  assert.equal(taskLink().disabled, false);
  const reads = b.sprintServer.requests.length;
  await b.click('Load more', section());
  assert.equal(b.sprintServer.requests.length, reads);
  await b.click('Reload');
  assert.equal(pager().disabled, false);
  tail = deferred();
  await b.click('Load more', section());
  await act(async () => tail.reject(new Error('Scope continuation unavailable')));
  assert.equal(pager().disabled, true, 'error with retained rows cannot offer a dead continuation');
  assert.equal(taskLink().disabled, false);
  await b.click('Reload');
  assert.equal(pager().disabled, false);
  await b.click('Edit sprint');
  const pending = deferred();
  b.sprintServer.post = () => pending.promise;
  await b.click('Save changes', dialog(b));
  assert.equal(pager().disabled, true);
  assert.equal(
    taskLink().disabled,
    true,
    'existing pending mutation guard still protects task navigation',
  );
  await act(async () => pending.resolve(Response.json({ ...b.sprintServer.sprint, version: 3 })));
  await b.clock.advance(500);
  assert.equal(taskLink().disabled, false);
  await act(async () => taskLink().click());
  await b.flush();
  await b.clock.advance(500);
  assert.equal(new URL(b.window.location.href).searchParams.get('task'), 't1');
});

test('round-one: retained participation Backlog is distinct from an unselected close destination', async (t) => {
  const b = await openScreen(t, {
    search: '?workspace=a&project=p&projectView=sprints&sprint=s&task=t1',
  });
  await b.click('Review closure');
  assert.equal(getByRole(dialog(b), 'combobox', { name: 'Pending work destination' }).value, '');
  await b.click('Get preview', dialog(b));
  assert.match(dialog(b).textContent, /No sprint selected/);
  assert.equal(getByRole(dialog(b), 'button', { name: 'Confirm closure' }).disabled, true);
  await b.click('Back', dialog(b));
  const section = getByRole(b.container, 'heading', { name: 'Task planning', exact: true }).closest(
    'section',
  );
  await b.click('Change participation', section);
  await b.select('Sprint participation', '', section);
  b.sprintServer.post = () =>
    Response.json({ code: 'version-conflict', current: b.sprintServer.task }, { status: 409 });
  await b.click('Save participation', section);
  const currentSection = getByRole(b.container, 'heading', {
    name: 'Review conflicting changes',
    exact: true,
  }).closest('section');
  const comparison = currentSection.querySelector('[data-sprint-conflict]') ?? currentSection;
  assert.match(comparison.textContent, /Backlog \(no sprint\)/);
  assert.doesNotMatch(comparison.textContent, /No sprint selected/);
  assert.equal(posts(b).length, 1);
  await b.click('Discard this decision', currentSection);
  assert.equal(posts(b).length, 1);
});

for (const lang of ['es', 'en'])
  test(`round-one: ${lang} creation and edit history use the imported neutral metadata wording`, async (t) => {
    const b = await openScreen(t, {
      configure(_b, s) {
        s.history.items = ['create-sprint', 'edit-sprint'].map((action, index) => ({
          ...historyEntry(`h${index + 1}`, 'metadata'),
          taskId: null,
          participationId: null,
          action,
          before: null,
          after: null,
        }));
        s.history.total = 2;
      },
    });
    if (lang === 'es') await b.select('Language', 'es');
    const history = getByRole(b.container, 'heading', {
      name: lang === 'es' ? 'Historial del sprint' : 'Sprint history',
      exact: true,
    }).closest('section');
    const rows = [...history.querySelectorAll('ol > li')];
    assert.equal(rows.length, 2);
    for (const row of rows) {
      assert.ok(
        row.textContent.includes(
          lang === 'es' ? 'Datos del sprint registrados' : 'Sprint details recorded',
        ),
      );
      assert.doesNotMatch(
        row.textContent,
        /Sprint details updated|Detalles del sprint actualizados/,
      );
    }
    assert.equal(posts(b).length, 0);
  });

test('round-one: parent-only leave review is hidden during verification, restored only for the same session and cleared on replacement', async (t) => {
  const b = await sprintIntegrationBrowser(t, { search: '?workspace=a&project=p' });
  b.server.responses.set('/api/v1/workspaces/a/task-discovery', {
    workspaceId: 'a',
    principalId: 'human',
    query: { scope: 'mine', q: '', view: 'active', filters: {} },
    revision: 'a'.repeat(64),
    items: [],
    total: 0,
    nextCursor: null,
  });
  const h = await b.owners();
  let departures = 0;
  await act(async () => h.state.parent.stage(createDraft()));
  await act(async () => h.state.parent.setTaskScope('mine'));
  await act(async () => h.state.parent.navigateAway('/workspaces', () => departures++));
  assert.equal(h.state.model.visible, false);
  assert.equal(h.state.modalOpen, true);
  const held = b.server.holdNext('/api/v1/identity/session');
  let checking;
  await act(async () => {
    checking = h.state.parent.refresh();
  });
  assert.equal(h.state.modalOpen, false);
  assert.equal(h.state.model.resources, null);
  await act(async () => {
    held.resolve(Response.json(b.server.session));
    await checking;
  });
  assert.equal(h.state.modalOpen, true);
  assert.equal(h.state.parent.draft.fields.title, 'Retained intent');
  b.server.session = identitySession('replacement');
  await act(async () => h.state.parent.refresh());
  assert.equal(h.state.modalOpen, false);
  assert.equal(h.state.parent.integratedNavigation, null);
  assert.equal(h.state.parent.draft, null);
  assert.equal(departures, 0);
  assert.equal(posts(b).length + b.posts().length, 0);
});

test('Query ownership composes one SSE lifetime and one confirmed drain for a pending create hint burst', async (t) => {
  const b = await sprintIntegrationBrowser(t);
  const h = await b.owners();
  const pair = () =>
    b.sprintServer.requests.filter(
      (r) =>
        r.init.method !== 'POST' && (r.path.endsWith('/planning') || r.path.endsWith('/sprints')),
    );
  const initial = pair().length;
  assert.equal(b.server.streams.filter((s) => !s.request.options.signal.aborted).length, 1);
  await act(async () => {
    b.server.streams.at(-1).emit({ type: 'heartbeat' });
    b.server.streams
      .at(-1)
      .emit({ type: 'invalidate', entity: 'project', id: 'other', projectId: 'other', version: 9 });
  });
  await b.clock.advance(500);
  assert.equal(pair().length, initial);
  const held = deferred();
  b.sprintServer.post = () => held.promise;
  await act(async () => h.state.begin('create-sprint'));
  for (const [key, value] of Object.entries({
    name: 'Created',
    goal: 'Goal',
    startDate: '2026-11-19',
    endDateExclusive: '2026-12-03',
  }))
    await act(async () => h.state.changeField(key, value));
  let saving;
  await act(async () => {
    saving = h.state.submitForm();
  });
  const draft = h.state.sprints.recovery;
  await act(async () => {
    for (let n = 0; n < 3; n++) b.server.streams.at(-1).emit({ type: 'reset' });
  });
  assert.equal(
    h.state.sprints.mutation.status,
    'pending',
    'same-session parent verification cannot cancel an in-flight sprint command',
  );
  assert.equal(
    posts(b)[0].init.signal.aborted,
    false,
    'read verification must preserve the native write signal',
  );
  assert.equal(pair().length, initial);
  assert.equal(h.state.sprints.resources.planning.stale, true);
  assert.equal(h.state.sprints.resources.preview.stale, true);
  assert.equal(h.state.sprints.recovery, draft);
  await act(async () => {
    held.resolve(Response.json({ ...b.sprintServer.sprint, id: 'created' }));
    await saving;
  });
  await b.clock.advance(500);
  assert.equal(h.state.sprints.mutation.status, 'confirmed');
  assert.equal(h.state.sprints.recovery, null);
  assert.equal(posts(b).length, 1);
  assert.equal(
    pair().length,
    initial + 2,
    'parent verification/resume and write completion share one drain',
  );
  await act(async () => b.server.streams.at(-1).emit({ type: 'reset' }));
  await b.clock.advance(500);
  assert.equal(pair().length, initial + 4, 'a later event gets its own authorized refresh');
});

test('real parent verification failure after Query create hides private data and defers reads until verified recovery', async (t) => {
  const b = await sprintIntegrationBrowser(t);
  const h = await b.owners();
  const pair = () =>
    b.sprintServer.requests.filter(
      (r) =>
        r.init.method !== 'POST' && (r.path.endsWith('/planning') || r.path.endsWith('/sprints')),
    ).length;
  const verification = b.server.holdNext('/api/v1/identity/session');
  b.sprintServer.post = () => Response.json({ ...b.sprintServer.sprint, id: 'created' });
  await act(async () => h.state.begin('create-sprint'));
  for (const [key, value] of Object.entries({
    name: 'Created',
    goal: 'Goal',
    startDate: '2026-11-19',
    endDateExclusive: '2026-12-03',
  }))
    await act(async () => h.state.changeField(key, value));
  let saving;
  await act(async () => {
    saving = h.state.submitForm();
  });
  assert.ok(verification.request);
  assert.equal(h.state.sprints.status, 'verifying');
  for (const value of Object.values(h.state.sprints.resources)) assert.equal(value.data, null);
  const count = pair();
  await act(async () => {
    verification.reject(new Error('verification unavailable'));
    await saving;
  });
  await b.clock.advance(500);
  assert.equal(pair(), count);
  assert.equal(h.state.sprints.status, 'verifying');
  assert.equal(posts(b).length, 1);
  await act(async () => h.state.parent.refresh());
  await b.clock.advance(500);
  assert.equal(h.state.sprints.status, 'ready');
  assert.equal(h.state.sprints.mutation.status, 'confirmed');
  assert.equal(pair(), count + 2);
  assert.equal(posts(b).length, 1);
});

for (const closed of [false, true]) {
  test(`all Query resources share one real-parent confirmation drain for an ${closed ? 'closed' : 'active'} selection`, async (t) => {
    let reads;
    const b = await sprintIntegrationBrowser(t, {
      search: '?workspace=a&project=p&projectView=sprints&sprint=s&task=t1',
      configure(_browser, server) {
        if (closed)
          server.sprint = {
            ...server.sprint,
            state: 'closed',
            version: 3,
            closedAt: closeResult().closure.closedAt,
            capabilities: {
              canEdit: false,
              canStart: false,
              canChangeScope: false,
              canClose: false,
            },
          };
        reads = observeSprintReads(server);
      },
    });
    const h = await b.owners();
    await act(async () => h.state.sprints.selectTarget('target'));
    if (!closed) await act(async () => h.state.sprints.preview('backlog'));
    assert.equal(h.state.sprints.resources.task.status, 'ready');
    assert.equal(h.state.sprints.resources.scope.status, 'ready');
    if (closed) assert.equal(h.state.sprints.resources.outcomes.status, 'ready');
    else assert.equal(h.state.sprints.resources.preview.status, 'ready');
    const initial = reads.length;
    await act(async () => {
      b.server.streams.at(-1).emit({ type: 'heartbeat' });
      b.server.streams
        .at(-1)
        .emit({ type: 'invalidate', entity: 'task', id: 'other', projectId: 'other', version: 9 });
    });
    await b.clock.advance(500);
    assert.equal(reads.length, initial);
    const held = deferred();
    b.sprintServer.post = () => held.promise;
    await act(async () => h.state.sprints.stage({ type: 'create-sprint', fields }));
    let saving;
    await act(async () => {
      saving = h.state.sprints.submit();
    });
    const recovery = h.state.sprints.recovery;
    await act(async () => {
      for (let n = 0; n < 3; n++) b.server.streams.at(-1).emit({ type: 'reset' });
    });
    // Let the parent's independent hint verification settle before measuring confirmation.
    await b.clock.advance(500);
    assert.equal(reads.length, initial);
    assert.equal(h.state.sprints.resources.scope.stale, true);
    assert.equal(h.state.sprints.resources.preview.stale, true);
    assert.equal(h.state.sprints.recovery, recovery);
    const sessions = b.requests.filter((r) => r.url.endsWith('/identity/session')).length;
    const configurations = b.requests.filter((r) => r.url.endsWith('/identity/config')).length;
    await act(async () => {
      held.resolve(Response.json({ ...b.sprintServer.target, id: 'created' }));
      await saving;
    });
    await b.clock.advance(500);
    assert.equal(h.state.sprints.mutation.status, 'confirmed');
    assert.equal(posts(b).length, 1);
    assert.equal(
      b.requests.filter((r) => r.url.endsWith('/identity/config')).length,
      configurations + 1,
    );
    const sessionReads =
      b.requests.filter((r) => r.url.endsWith('/identity/session')).length - sessions;
    assert.equal(
      sessionReads,
      1,
      'one full parent verification while the same opaque SSE lifetime remains connected',
    );
    const drain = reads.slice(initial);
    const eligible = [
      '/planning',
      '/sprints',
      '/sprints/s',
      '/sprints/target',
      '/tasks/t/planning',
      '/sprints/s/scope',
      '/sprints/s/history',
      '/tasks/t/sprint-history',
      ...(closed ? ['/sprints/s/closure', '/sprints/s/closure/outcomes'] : []),
    ];
    assert.equal(drain.length, eligible.length);
    for (const suffix of eligible)
      assert.equal(
        drain.filter((r) => r.path === `/api/v1/workspaces/a/projects/p${suffix}`).length,
        1,
        suffix,
      );
    assert.ok(drain.every((r) => !r.aborted && r.body === 'completed'));
    assert.equal(
      drain.some((r) => r.path.endsWith('/close-preview')),
      false,
    );
    assert.equal(b.server.streams.filter((s) => !s.request.options.signal.aborted).length, 1);
    t.diagnostic(
      JSON.stringify({
        selection: closed ? 'closed' : 'active',
        initial: {
          starts: initial,
          bodyCompletions: reads.slice(0, initial).filter((r) => r.body === 'completed').length,
          abortedSignals: reads.slice(0, initial).filter((r) => r.aborted).length,
        },
        confirmation: {
          starts: drain.length,
          bodyCompletions: drain.filter((r) => r.body === 'completed').length,
          abortedSignals: drain.filter((r) => r.aborted).length,
          parentFullRefreshes: 1,
          parentSessionReads: sessionReads,
          posts: posts(b).length,
        },
      }),
    );
  });
}

test('resource correction: pending and unknown raw edits preserve actual fields and the original command until explicit retry', async (t) => {
  const b = await sprintIntegrationBrowser(t);
  const h = await b.owners();
  await act(async () => h.state.begin('edit-sprint'));
  await act(async () => h.state.changeField('goal', 'Retained raw edit'));
  const held = deferred();
  b.sprintServer.post = () => held.promise;
  let saving;
  await act(async () => {
    saving = h.state.submitForm();
  });
  assert.equal(h.state.sprints.mutation.status, 'pending');
  const recovery = h.state.sprints.recovery;
  const command = JSON.stringify(recovery.command);
  const first = posts(b)[0];
  assert.equal(recovery.command.expectedVersion, 2);
  assert.equal(recovery.command.fields.goal, 'Retained raw edit');
  await act(async () => h.state.changeField('goal', 'Discarded pending input'));
  assert.equal(h.state.editing.form.fields.goal, 'Retained raw edit');
  assert.equal(h.state.sprints.recovery, recovery);
  assert.equal(JSON.stringify(h.state.sprints.recovery.command), command);
  await act(async () => {
    held.reject(new Error('committed response lost'));
    await saving;
  });
  assert.equal(h.state.sprints.mutation.status, 'unknown');
  b.sprintServer.sprint.version = 3;
  await act(async () => h.state.sprints.reload('sprint'));
  await act(async () => h.state.changeField('goal', 'Discarded recovery input'));
  assert.equal(h.state.sprints.resources.sprint.data.version, 3);
  assert.equal(h.state.editing.form.fields.goal, 'Retained raw edit');
  assert.equal(h.state.sprints.recovery, recovery);
  assert.equal(JSON.stringify(h.state.sprints.recovery.command), command);
  assert.equal(posts(b).length, 1, 'read recovery and later input cannot repeat the write');
  b.sprintServer.post = () => Response.json(b.sprintServer.sprint);
  await act(async () => h.state.sprints.retrySave());
  assert.equal(h.state.sprints.mutation.status, 'confirmed');
  assert.equal(posts(b).length, 2);
  assert.equal(posts(b)[1].init.body, first.init.body);
  assert.equal(posts(b)[1].init.headers['Idempotency-Key'], first.init.headers['Idempotency-Key']);
  assert.equal(first.init.headers['Idempotency-Key'], recovery.key);
});

test('resource correction: pending and unknown raw close destinations retain exact versions body and key until explicit retry', async (t) => {
  const b = await sprintIntegrationBrowser(t);
  const h = await b.owners();
  await act(async () => h.state.beginClose());
  await act(async () => h.state.changeCloseDestination('target'));
  await act(async () => h.state.previewClose());
  const held = deferred();
  b.sprintServer.post = () => held.promise;
  let saving;
  await act(async () => {
    saving = h.state.confirmClose();
  });
  assert.equal(h.state.sprints.mutation.status, 'pending');
  const recovery = h.state.sprints.recovery;
  const command = JSON.stringify(recovery.command);
  const first = posts(b)[0];
  assert.equal(recovery.command.input.destination, 'target');
  assert.equal(recovery.command.input.expectedVersion, 2);
  assert.equal(recovery.command.input.expectedTargetVersion, 1);
  await act(async () => h.state.changeCloseDestination('backlog'));
  assert.equal(h.state.editing.close.destination, 'target');
  assert.equal(h.state.sprints.recovery, recovery);
  assert.equal(JSON.stringify(h.state.sprints.recovery.command), command);
  await act(async () => {
    held.reject(new Error('close response lost'));
    await saving;
  });
  assert.equal(h.state.sprints.mutation.status, 'unknown');
  await act(async () => h.state.sprints.reload('scope'));
  await act(async () => h.state.changeCloseDestination('backlog'));
  assert.equal(h.state.editing.close.destination, 'target');
  assert.equal(h.state.sprints.resources.preview.stale, true);
  assert.equal(h.state.sprints.recovery, recovery);
  assert.equal(JSON.stringify(h.state.sprints.recovery.command), command);
  assert.equal(posts(b).length, 1, 'stale preview and destination input cannot repeat closing');
  b.sprintServer.post = () => {
    const result = closeResult(preview('target'));
    result.current.workspaceId = 'a';
    result.closure.workspaceId = 'a';
    b.sprintServer.sprint = result.current;
    b.sprintServer.closure = result.closure;
    b.sprintServer.outcomes.items = b.sprintServer.outcomes.items.map((item) => ({
      ...item,
      disposition: 'carried',
      targetSprintId: 'target',
      targetParticipationId: 'carried-visit',
    }));
    return Response.json(result);
  };
  await act(async () => h.state.sprints.retrySave());
  assert.equal(h.state.sprints.mutation.status, 'confirmed');
  assert.equal(h.state.sprints.mutation.result.closure.destination, 'target');
  assert.equal(posts(b).length, 2);
  assert.equal(posts(b)[1].init.body, first.init.body);
  assert.equal(posts(b)[1].init.headers['Idempotency-Key'], first.init.headers['Idempotency-Key']);
  assert.equal(first.init.headers['Idempotency-Key'], recovery.key);
});

test('sprint leave review labels workspace-wide and selected-project destinations without authorizing navigation or a write', async (t) => {
  const b = await openScreen(t);
  const departures = [];
  const push = b.window.history.pushState.bind(b.window.history);
  const restore = b.replace(b.window.history, 'pushState', (...args) => {
    const result = push(...args);
    departures.push(b.window.location.href);
    return result;
  });
  t.after(restore);
  const originalURL = b.window.location.href;
  b.window.history.pushState({}, '', `${originalURL}#navigation-observer-proof`);
  assert.equal(
    departures.length,
    1,
    'the observer records a real same-document URL/history change',
  );
  assert.equal(b.window.location.hash, '#navigation-observer-proof');
  b.window.history.replaceState({}, '', originalURL);
  departures.length = 0;
  await b.click('Edit sprint');
  await b.input(getByRole(dialog(b), 'textbox', { name: 'Goal' }), 'Retained destination review');
  for (const destination of [
    '/projects?workspace=a&taskScope=search',
    '/projects?workspace=a&project=p',
  ]) {
    const link = b.document.createElement('a');
    link.href = destination;
    link.textContent = 'Requested destination';
    b.container.append(link);
    const click = new b.window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
    await act(async () => link.dispatchEvent(click));
    assert.equal(
      click.defaultPrevented,
      true,
      'the real attached-link event must cancel native departure',
    );
    assert.match(dialog(b).textContent, /Workspace a/);
    link.remove();
    const stay = [...dialog(b).querySelectorAll('button')].find((el) =>
      /Stay|Keep working/.test(el.textContent),
    );
    assert.ok(stay);
    await act(async () => stay.click());
    await b.flush();
    assert.equal(
      getByRole(dialog(b), 'textbox', { name: 'Goal' }).value,
      'Retained destination review',
    );
  }
  assert.equal(departures.length, 0);
  assert.equal(b.window.location.href, originalURL);
  assert.equal(posts(b).length, 0);
});
