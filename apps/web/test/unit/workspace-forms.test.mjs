import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { useWorkspaces } from '../../src/lib/use-workspaces.ts';
import { createWorkspaceController } from '../../src/lib/workspace-controller.ts';
import { createWorkspaceTransport } from '../../src/lib/workspace-client.ts';
import { createIdentityTransport } from '../../src/lib/identity-client.ts';
import { useWorkspaceScreenActions } from '../../src/app/workspaces/use-workspace-screen-actions.ts';
import {
  act,
  browserFixture,
  createElement,
  deferred,
  getByRole,
  identitySession,
  page,
  workspace,
} from './dom-harness.mjs';
import { workspaceInvitation, workspaceMember } from './workspace-screen-fixtures.mjs';

// Only CSS and HTTP/browser boundaries are doubled. The forms, RHF, hooks,
// controller, Query, validation and transport execute as production code.
const css = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'next/link') return next('next/link.js', context);
    if (specifier === './workspace.module.css')
      return { url: new URL(specifier, context.parentURL).href, shortCircuit: true };
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url.endsWith('/workspace.module.css'))
      return { format: 'module', source: 'export default {};', shortCircuit: true };
    return next(url, context);
  },
});
const { CreateWorkspaceForm, WorkspaceChooser } =
  await import('../../src/app/workspaces/workspace-entry.tsx');
const { InvitationsSection } = await import('../../src/app/workspaces/workspace-invitations.tsx');
const { AgentsSection } = await import('../../src/app/workspaces/workspace-agents.tsx');
const { MembersSection } = await import('../../src/app/workspaces/workspace-members.tsx');
const { OperationPanel } = await import('../../src/app/workspaces/workspace-feedback.tsx');
const { LocaleProvider } = await import('../../src/app/workspaces/workspace-ui.tsx');
const { WorkspaceView } = await import('../../src/app/workspaces/workspace-view.tsx');
css.deregister();

const templates = {
  workspace: {
    label: 'Workspace name',
    button: 'Create workspace',
    field: 'name',
    raw: '  Private workspace  ',
    expected: { name: 'Private workspace' },
    type: 'create-workspace',
  },
  invitation: {
    label: 'Invitee email address',
    button: 'Create invitation',
    field: 'email',
    raw: 'person@example.test',
    expected: { recipientEmail: 'person@example.test', role: 'member' },
    type: 'invite',
  },
  agent: {
    label: 'Agent name',
    button: 'Register agent',
    field: 'name',
    raw: '  Private agent  ',
    expected: { name: 'Private agent', role: 'member', custodianPrincipalId: 'human' },
    type: 'register-agent',
  },
};
const posts = (b) => b.requests.filter(({ options }) => options.method === 'POST');
const body = (r) => JSON.parse(r.options.body);
const key = (r) => new globalThis.Headers(r.options.headers).get('Idempotency-Key');

async function mount(t, { lang = 'en', empty = false, actualView = false, paging = false } = {}) {
  const b = browserFixture(t, 'https://app.example.test/workspaces');
  const server = {
    session: identitySession(),
    enabled: true,
    configuration: null,
    detail: null,
    readStatus: 200,
    role: 'owner',
    members: page([workspaceMember('human', { role: 'owner' })]),
    workspaces: page(empty ? [] : [workspace('a'), workspace('b')]),
    invitations: page([workspaceInvitation()]),
    mutate: () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 }),
  };
  if (paging) server.members = { ...server.members, total: 2, nextCursor: 'more' };
  b.setFetch(async (r) => {
    if (r.options.method === 'POST') return server.mutate(r);
    if (r.url.includes('?cursor=')) return Response.json({ code: 'UNAVAILABLE' }, { status: 503 });
    if (r.url === '/api/v1/identity/config')
      return server.configuration
        ? server.configuration.promise
        : Response.json({ enabled: server.enabled, providers: [] });
    if (r.url === '/api/v1/identity/session') return Response.json(server.session);
    if (server.readStatus !== 200)
      return Response.json({ code: 'UNAVAILABLE' }, { status: server.readStatus });
    if (r.url === '/api/v1/workspaces') return Response.json(server.workspaces);
    if (r.url.endsWith('/members')) return Response.json(server.members);
    if (r.url.endsWith('/invitations'))
      return Response.json({
        ...server.invitations,
        items: server.invitations.items.map((i) => ({ ...i, workspaceId: r.url.split('/')[4] })),
      });
    if (/\/workspaces\/(a|b|created)$/.test(r.url))
      return server.detail
        ? server.detail.promise
        : Response.json({ ...workspace(r.url.split('/').at(-1)), role: server.role });
    throw new Error('Unexpected forms request');
  });
  const frames = [];
  const restores = [
    b.replace(b.window.HTMLElement.prototype, 'attachEvent', function () {
      this.detachEvent = () => {};
    }),
    b.replace(b.window.HTMLElement.prototype, 'detachEvent', () => {}),
    b.replace(globalThis, 'requestAnimationFrame', (callback) => frames.push(callback)),
  ];
  if (actualView)
    restores.push(
      b.replace(globalThis, 'self', b.window),
      b.replace(b.window, 'setTimeout', globalThis.setTimeout),
      b.replace(b.window, 'clearTimeout', globalThis.clearTimeout),
    );
  let latest;
  let locale = lang;
  let reveal = true;
  function Harness() {
    const ws = useWorkspaces();
    const screen = useWorkspaceScreenActions(ws);
    latest = { ...ws, screen };
    const visible = reveal && ws.privateLifetime?.verified;
    const admin = visible && ws.status === 'ready' && ws.capabilities.canAdminister;
    return createElement(
      LocaleProvider,
      { lang: locale },
      createElement(OperationPanel, {
        ...ws,
        ...screen,
        onCancel: ws.cancelPending,
        onRetry: screen.retry,
        onDiscard: screen.discard,
        onDismiss: screen.dismiss,
        onRefresh: ws.refresh,
        onSwitch: ws.selectWorkspace,
      }),
      visible && ws.workspaces
        ? createElement(WorkspaceChooser, {
            workspaces: ws.workspaces,
            selectedWorkspaceId: ws.selectedWorkspaceId,
            pending: ws.pending,
            onSelect: ws.selectWorkspace,
          })
        : null,
      visible
        ? createElement(CreateWorkspaceForm, {
            empty: ws.status === 'empty',
            disabled: screen.commandsDisabled,
            form: screen.forms.workspace,
            onCommand: screen.runForm,
          })
        : null,
      admin && ws.members
        ? createElement(MembersSection, {
            workspaceId: ws.selectedWorkspaceId,
            members: ws.members,
            canAdminister: true,
            disabled: screen.commandsDisabled,
            busy: screen.busy,
            draft: ws.draft ?? ws.formIntent,
            loadingMore: false,
            onStage: screen.stageDraft,
            onCommand: screen.run,
            onLoadMore() {},
          })
        : null,
      admin && ws.members
        ? createElement(AgentsSection, {
            workspaceId: ws.selectedWorkspaceId,
            members: ws.members,
            custodians: screen.custodians,
            canAdminister: true,
            disabled: screen.commandsDisabled,
            busy: screen.busy,
            draft: ws.draft ?? ws.formIntent,
            form: screen.forms.agent,
            loadingMore: false,
            onStage: screen.stageDraft,
            onCommand: screen.run,
            onFormCommand: screen.runForm,
            onLoadMore() {},
          })
        : null,
      admin && ws.invitations
        ? createElement(InvitationsSection, {
            workspaceId: ws.selectedWorkspaceId,
            invitations: ws.invitations,
            members: ws.members,
            canAdminister: true,
            disabled: screen.commandsDisabled,
            busy: screen.busy,
            form: screen.forms.invitation,
            loadingMore: false,
            onCommand: screen.run,
            onFormCommand: screen.runForm,
            onLoadMore() {},
          })
        : null,
    );
  }
  await b.render(createElement(actualView ? WorkspaceView : Harness));
  t.after(async () => {
    await b.unmount();
    restores.reverse().forEach((restore) => restore());
  });
  function openDisclosure() {
    const disclosure = b.container.querySelector('details');
    if (disclosure) disclosure.open = true;
  }
  openDisclosure();
  return {
    ...b,
    server,
    get state() {
      return latest;
    },
    inputFor(kind) {
      openDisclosure();
      return getByRole(b.container, 'textbox', { name: templates[kind].label });
    },
    async input(element, value) {
      await act(async () => {
        element.focus();
        Object.getOwnPropertyDescriptor(b.window.HTMLInputElement.prototype, 'value').set.call(
          element,
          value,
        );
        element.dispatchEvent(new b.window.KeyboardEvent('keyup', { key: 'a', bubbles: true }));
      });
    },
    async select(label, value) {
      await act(async () => {
        const element = getByRole(b.container, 'combobox', { name: label });
        element.value = value;
        element.dispatchEvent(new b.window.Event('change', { bubbles: true }));
      });
    },
    async click(label) {
      openDisclosure();
      await act(async () => getByRole(b.container, 'button', { name: label, exact: true }).click());
      while (frames.length) await act(async () => frames.shift()(0));
    },
    async submit(kind) {
      const form = this.inputFor(kind).closest('form');
      await act(async () =>
        form.dispatchEvent(new b.window.Event('submit', { bubbles: true, cancelable: true })),
      );
    },
    async fill(kind) {
      await this.input(this.inputFor(kind), templates[kind].raw);
      if (kind === 'agent') await this.select('Custodian', 'human');
    },
    async renderLocale(value) {
      locale = value;
      await b.render(createElement(Harness));
    },
    async disclosure(value) {
      reveal = value;
      await b.render(createElement(Harness));
      openDisclosure();
    },
  };
}

for (const kind of Object.keys(templates)) {
  test(`F ${kind} fields and submits`, async (t) => {
    const b = await mount(t);
    const initialFocus = b.document.activeElement;
    await b.submit(kind);
    await b.submit(kind);
    assert.equal(posts(b).length, 0);
    const editor = b.state.screen.forms[kind];
    assert.ok(editor.errors[templates[kind].field]);
    assert.equal(editor.state.dirty, false);
    assert.equal(
      b.document.activeElement,
      initialFocus,
      'manual validation retains existing focus',
    );
    assert.equal(b.inputFor(kind).getAttribute('aria-invalid'), 'true');
    await b.fill(kind);
    await act(async () => b.inputFor(kind).blur());
    assert.deepEqual(b.state.screen.forms[kind].errors, {});
    assert.equal(b.state.screen.forms[kind].state.dirty, true);
    assert.equal(b.state.screen.forms[kind].state.touchedFields[templates[kind].field], true);
    assert.equal(b.state.draft, null, 'keystrokes do not capture commands');
    assert.deepEqual(b.state.formIntent, {
      type: templates[kind].type,
      workspaceId: kind === 'workspace' ? null : 'a',
    });
    assert.ok(!JSON.stringify(b.state.formIntent).includes(templates[kind].raw));
    await b.submit(kind);
    assert.equal(posts(b).length, 1);
    assert.deepEqual(body(posts(b)[0]), templates[kind].expected);
    const first = b.state.draft;
    assert.ok(Object.isFrozen(first));
    assert.equal(b.state.screen.forms[kind].value[templates[kind].field], templates[kind].raw);
    await b.submit(kind);
    assert.equal(
      posts(b).length,
      2,
      'a rejected known result allows another explicit unchanged submit',
    );
    assert.deepEqual(body(posts(b)[1]), body(posts(b)[0]));
    assert.notEqual(key(posts(b)[1]), key(posts(b)[0]));
    assert.notEqual(b.state.draft, first);
    await act(async () => b.state.screen.discard());
    assert.equal(b.state.screen.forms[kind].state.dirty, false);
    assert.deepEqual(b.state.screen.forms[kind].state.touchedFields, {});
    await b.submit(kind);
    assert.equal(posts(b).length, 2, 'discard clears RHF defaults as well as values');
  });

  test(`F ${kind} pending and exact retry`, async (t) => {
    const b = await mount(t);
    await b.fill(kind);
    const before = b.state.screen.forms[kind];
    const held = deferred();
    b.server.mutate = () => held.promise;
    await b.submit(kind);
    const submitted = b.state.draft;
    await act(async () => {
      before.field(templates[kind].field).onChange({ currentTarget: { value: 'stale' } });
      before.invalid(templates[kind].field);
      b.state.screen.discard();
      b.state.screen.runForm({ type: 'create-workspace', name: 'Pending duplicate' });
    });
    assert.equal(b.state.draft, submitted);
    assert.equal(b.state.pending, templates[kind].type);
    assert.equal(getByRole(b.container, 'button', { name: templates[kind].button }).disabled, true);
    assert.equal(posts(b).length, 1);
    await act(async () => held.reject(new Error('Lost response')));
    assert.equal(b.state.retryTarget.type, templates[kind].type);
    const raw = { ...b.state.screen.forms[kind].value };
    await b.submit(kind);
    assert.equal(posts(b).length, 1);
    await act(async () => b.state.selectWorkspace('b'));
    await act(async () => b.state.screen.retry());
    assert.equal(posts(b).length, kind === 'workspace' ? 2 : 1);
    await act(async () => b.state.selectWorkspace('a'));
    assert.deepEqual(b.state.screen.forms[kind].value, raw);
    b.server.mutate = () => Response.json({ code: 'INVALID_INPUT' }, { status: 400 });
    await act(async () => b.state.screen.retry());
    for (const request of posts(b).slice(1)) {
      assert.equal(request.url, posts(b)[0].url);
      assert.equal(request.options.body, posts(b)[0].options.body);
      assert.equal(key(request), key(posts(b)[0]));
    }
    assert.equal(b.state.retryTarget, null);
  });

  test(`F ${kind} masked restoration and expiry`, async (t) => {
    const b = await mount(t);
    await b.fill(kind);
    const raw = { ...b.state.screen.forms[kind].value };
    const fields = globalThis.structuredClone(b.state.screen.forms[kind].state);
    const expiry = b.state.memoryExpiresAt;
    const old = b.state.screen;
    b.server.configuration = deferred();
    let refresh;
    await act(async () => {
      refresh = b.state.refresh();
    });
    assert.equal(b.container.querySelectorAll('input').length, 0);
    assert.equal(b.state.screen.forms[kind].read(), null);
    assert.equal(b.state.screen.forms[kind].state, null);
    await act(async () => {
      old.forms[kind].field(templates[kind].field).onChange({ currentTarget: { value: 'late' } });
      old.runForm({ type: 'create-workspace', name: 'Late' });
    });
    await act(async () => b.server.configuration.reject(new Error('Offline verification')));
    await refresh;
    assert.equal(b.state.status, 'error');
    assert.equal(b.state.screen.forms[kind].read(), null);
    b.server.configuration = null;
    b.server.session = identitySession('human', Date.parse(expiry) + 60_000);
    await act(async () => b.state.refresh());
    assert.deepEqual(b.state.screen.forms[kind].value, raw);
    assert.deepEqual(b.state.screen.forms[kind].state, fields);
    assert.equal(b.state.memoryExpiresAt, expiry, 'renewal cannot extend original edited memory');
    b.setNow(Date.parse(expiry) + 1);
    await act(async () => b.state.screen.forms[kind].field(templates[kind].field).onBlur());
    assert.equal(b.state.privateLifetime, null);
    assert.equal(b.state.formIntent, null);
    await act(async () => b.state.refresh());
    assert.equal(b.state.screen.forms[kind].value[templates[kind].field], '');
    assert.equal(b.state.screen.forms[kind].state.dirty, false);
    assert.deepEqual(b.state.screen.forms[kind].state.touchedFields, {});
    assert.equal(posts(b).length, 0);
  });
}

test('F coexistence, last intent and disclosure', async (t) => {
  const b = await mount(t);
  for (const kind of Object.keys(templates)) await b.fill(kind);
  assert.equal(b.state.formIntent.type, 'register-agent');
  assert.equal(b.state.screen.forms.workspace.value.name, templates.workspace.raw);
  assert.equal(b.state.screen.forms.invitation.value.email, templates.invitation.raw);
  const disclosure = b.container.querySelector('details');
  await act(async () => {
    disclosure.open = false;
  });
  assert.equal(b.state.screen.forms.workspace.value.name, templates.workspace.raw);
  await act(async () => b.state.refresh());
  assert.equal(b.state.screen.forms.workspace.value.name, '');
  assert.equal(b.state.screen.forms.invitation.value.email, '');
  assert.equal(b.state.screen.forms.agent.value.name, templates.agent.raw);
  await act(async () => b.state.selectWorkspace('b'));
  assert.equal(b.state.screen.draftMismatch, true);
  assert.equal(b.state.screen.forms.agent.value.name, '');
  await b.submit('workspace');
  assert.equal(posts(b).length, 0);
  await act(async () => b.state.selectWorkspace('a'));
  assert.equal(b.state.screen.forms.agent.value.name, templates.agent.raw);
  await b.disclosure(false);
  await b.disclosure(true);
  assert.equal(b.state.screen.forms.agent.value.name, templates.agent.raw);
});

test('F replaced intent rejects prior discard and edits', async (t) => {
  const b = await mount(t);
  await b.fill('workspace');
  const old = b.state.screen;
  await b.fill('agent');
  const current = globalThis.structuredClone(b.state.screen.forms.agent.state);
  await act(async () => {
    b.state.screen.runForm({
      type: 'manage-agent',
      workspaceId: 'a',
      principalId: 'agent',
      version: 4,
      state: 'revoked',
    });
    old.discard();
    old.forms.workspace.field('name').onChange({ currentTarget: { value: 'Old editor' } });
    old.forms.workspace.field('name').onBlur();
    old.runForm({ type: 'create-workspace', name: 'Old command' });
  });
  assert.deepEqual(b.state.screen.forms.agent.state, current);
  assert.equal(b.state.screen.forms.workspace.value.name, templates.workspace.raw);
  assert.equal(b.state.formIntent.type, 'register-agent');
  assert.equal(posts(b).length, 0);
});

test('F captured submission rejects a reentrant context change', async (t) => {
  const b = await mount(t);
  const controller = createWorkspaceController({
    identity: createIdentityTransport(),
    transport: createWorkspaceTransport(),
  });
  const unregister = controller.registerForms({ clear() {}, retain() {} });
  let changed = false;
  let selection;
  const stop = controller.subscribe(() => {
    if (!changed && controller.getState().draft?.type === 'invite') {
      changed = true;
      selection = controller.selectWorkspace('b');
    }
  });
  t.after(() => {
    stop();
    unregister();
    controller.dispose();
  });
  await act(async () => controller.refresh());
  const receipt = controller.getState().formReceipt;
  let accepted;
  await act(async () => {
    accepted = controller.submitForm(receipt, {
      type: 'invite',
      workspaceId: 'a',
      recipientEmail: 'fenced@example.test',
      role: 'member',
    });
    await selection;
  });
  assert.equal(changed, true);
  assert.equal(accepted, false);
  assert.equal(controller.getState().selectedWorkspaceId, 'b');
  assert.equal(controller.getState().pending, null);
  assert.equal(controller.formChanged(receipt, { type: 'invite', workspaceId: 'a' }), false);
  assert.equal(posts(b).length, 0);
});

test('F real workspace view keeps form and non-form composition', async (t) => {
  const b = await mount(t, { actualView: true });
  await b.select('Idioma', 'en');
  b.container.querySelector('details').open = true;
  await b.fill('workspace');
  await b.submit('workspace');
  assert.equal(posts(b).length, 1);
  assert.deepEqual(body(posts(b)[0]), templates.workspace.expected);
  assert.equal(b.inputFor('workspace').value, templates.workspace.raw);
  await b.fill('agent');
  await b.submit('agent');
  assert.equal(posts(b).length, 2);
  assert.deepEqual(body(posts(b)[1]), templates.agent.expected);
  await b.fill('invitation');
  await b.submit('invitation');
  assert.equal(posts(b).length, 3);
  assert.deepEqual(body(posts(b)[2]), templates.invitation.expected);
  await b.select('Workspace', 'b');
  assert.equal(getByRole(b.container, 'button', { name: 'Register agent' }).disabled, true);
  assert.match(
    getByRole(b.container, 'alert').textContent,
    /another workspace|different workspace|belongs to/i,
  );
  await b.click('Discard draft');
  assert.equal(b.inputFor('invitation').value, '');
  assert.equal(getByRole(b.container, 'button', { name: 'Register agent' }).disabled, false);
  assert.equal(posts(b).length, 3);
});

test('F failed paging retains only the last editor', async (t) => {
  const b = await mount(t, { actualView: true, paging: true });
  await b.select('Idioma', 'en');
  for (const kind of Object.keys(templates)) await b.fill(kind);
  const members = getByRole(b.container, 'region', { name: 'Members' });
  await act(async () => getByRole(members, 'button', { name: 'Load more members' }).click());
  assert.match(b.container.textContent, /could not|couldn’t|unavailable/i);
  assert.equal(
    b.inputFor('workspace').value,
    '',
    'error remount retires the non-last create editor',
  );
  await b.click('Refresh');
  assert.equal(b.inputFor('workspace').value, '');
  assert.equal(b.inputFor('invitation').value, '');
  assert.equal(b.inputFor('agent').value, templates.agent.raw);
  assert.equal(getByRole(b.container, 'combobox', { name: 'Custodian' }).value, 'human');
  assert.equal(posts(b).length, 0);
});

test('F cancellation ignores late confirmation and explicit retry clears every owner', async (t) => {
  const b = await mount(t);
  for (const kind of Object.keys(templates)) await b.fill(kind);
  const held = deferred();
  b.server.mutate = () => held.promise;
  await b.submit('agent');
  await act(async () => b.state.cancelPending());
  assert.equal(b.state.retryTarget.type, 'register-agent');
  await act(async () =>
    held.resolve(
      Response.json(workspaceMember('agent', { kind: 'agent', custodianPrincipalId: 'human' })),
    ),
  );
  assert.equal(b.state.outcome, 'error');
  assert.equal(b.state.screen.forms.agent.value.name, templates.agent.raw);
  b.server.mutate = () =>
    Response.json(workspaceMember('agent', { kind: 'agent', custodianPrincipalId: 'human' }));
  await act(async () => b.state.screen.retry());
  assert.equal(b.state.outcome, 'success');
  assert.equal(posts(b).length, 2);
  assert.equal(posts(b)[1].options.body, posts(b)[0].options.body);
  assert.equal(key(posts(b)[1]), key(posts(b)[0]));
  for (const kind of Object.keys(templates)) {
    assert.equal(b.state.screen.forms[kind].value[templates[kind].field], '');
    assert.equal(b.state.screen.forms[kind].state.dirty, false);
    assert.deepEqual(b.state.screen.forms[kind].state.touchedFields, {});
    assert.deepEqual(b.state.screen.forms[kind].errors, {});
  }
});

for (const terminal of ['logout', 'disabled', 'replacement', '401', '403', 'role'])
  test(`F terminal ${terminal}`, async (t) => {
    const b = await mount(t);
    await b.fill('agent');
    await b.submit('agent');
    const old = b.state.screen;
    if (terminal === 'logout') b.server.session = null;
    if (terminal === 'disabled') b.server.enabled = false;
    if (terminal === 'replacement')
      b.server.session = {
        ...identitySession(),
        session: { ...identitySession().session, id: 'replacement' },
      };
    if (terminal === '401' || terminal === '403') b.server.readStatus = Number(terminal);
    if (terminal === 'role') b.server.role = 'viewer';
    await act(async () => b.state.refresh());
    assert.equal(b.state.draft, null);
    assert.equal(b.state.formIntent, null);
    await act(async () => {
      old.forms.agent.field('name').onChange({ currentTarget: { value: 'Retired' } });
      old.runForm({ type: 'create-workspace', name: 'Retired' });
      old.discard();
    });
    b.server.session = identitySession();
    b.server.enabled = true;
    b.server.readStatus = 200;
    b.server.role = 'owner';
    await act(async () => b.state.refresh());
    assert.deepEqual(b.state.screen.forms.agent.value, { name: '', role: 'member', custodian: '' });
    assert.equal(b.state.screen.forms.agent.state.dirty, false);
    assert.deepEqual(b.state.screen.forms.agent.state.touchedFields, {});
    assert.deepEqual(b.state.screen.forms.agent.errors, {});
    await b.submit('agent');
    assert.equal(posts(b).length, 1);
  });

for (const status of [401, 403, 503])
  test(`F confirmation survives read ${status}`, async (t) => {
    const b = await mount(t, { empty: true });
    await b.fill('workspace');
    b.server.mutate = () => {
      b.server.readStatus = status;
      return Response.json(workspace('created'));
    };
    await b.submit('workspace');
    assert.equal(b.state.outcome, 'success');
    assert.equal(b.state.draft, null);
    assert.equal(b.state.retryTarget, null);
    b.server.readStatus = 200;
    await act(async () => b.state.refresh());
    await b.submit('workspace');
    assert.equal(posts(b).length, 1, 'confirmation erased the raw values and default baseline');
    assert.equal(b.state.screen.forms.workspace.state.dirty, false);
  });

test('F agent required custodian and role defaults', async (t) => {
  const b = await mount(t);
  await b.input(b.inputFor('agent'), '  Builder  ');
  const originalFocus = b.document.activeElement;
  await b.submit('agent');
  assert.equal(posts(b).length, 0);
  assert.ok(b.state.screen.forms.agent.errors.custodian);
  assert.equal(
    b.document.activeElement,
    originalFocus,
    'manual custodian validation retains focus',
  );
  await b.select('Agent role', 'viewer');
  await b.select('Custodian', 'human');
  await b.submit('agent');
  assert.deepEqual(body(posts(b)[0]), {
    name: 'Builder',
    role: 'viewer',
    custodianPrincipalId: 'human',
  });
  await act(async () => b.state.screen.discard());
  assert.deepEqual(b.state.screen.forms.agent.value, { name: '', role: 'member', custodian: '' });
  await b.select('Invitation role', 'admin');
  await b.input(b.inputFor('invitation'), 'person@example.test');
  await b.submit('invitation');
  assert.deepEqual(body(posts(b)[1]), { recipientEmail: 'person@example.test', role: 'admin' });
});

test('F normalization and public validation', async (t) => {
  const b = await mount(t);
  for (const kind of ['workspace', 'agent']) {
    await b.input(b.inputFor(kind), '   ');
    await b.submit(kind);
    assert.equal(posts(b).length, 0);
    assert.ok(b.state.screen.forms[kind].errors.name);
  }
  await b.input(b.inputFor('invitation'), 'invalid');
  await b.click('Create invitation');
  assert.equal(posts(b).length, 0, 'native email validity still blocks ordinary submission');
  await b.submit('invitation');
  assert.equal(posts(b).length, 1, 'the server remains authoritative for a bypassed native check');
  assert.deepEqual(body(posts(b)[0]), { recipientEmail: 'invalid', role: 'member' });
  assert.equal(b.state.outcome, 'invalid');
  assert.equal(b.state.screen.forms.invitation.value.email, 'invalid');
  await act(async () => b.state.screen.discard());
  await act(async () =>
    b.state.screen.forms.invitation
      .field('email')
      .onChange({ currentTarget: { value: '  raw@example.test  ' } }),
  );
  await b.submit('invitation');
  assert.deepEqual(body(posts(b)[1]), { recipientEmail: 'raw@example.test', role: 'member' });
  assert.equal(b.state.screen.forms.invitation.value.email, '  raw@example.test  ');
});

test('F controls preserve locale, chooser and revoke focus', async (t) => {
  const b = await mount(t);
  await b.fill('workspace');
  await b.renderLocale('es');
  b.container.querySelector('details').open = true;
  assert.equal(
    getByRole(b.container, 'textbox', { name: 'Nombre del espacio' }).value,
    templates.workspace.raw,
  );
  assert.equal(getByRole(b.container, 'button', { name: 'Crear espacio' }).type, 'submit');
  await b.renderLocale('en');
  await b.click('Revoke invitation');
  await b.click('Cancel');
  assert.equal(
    b.document.activeElement,
    getByRole(b.container, 'button', { name: 'Revoke invitation' }),
  );
  await b.click('Revoke invitation');
  const confirmation = getByRole(b.container, 'group', { name: 'Revoke invitation' });
  await act(async () => getByRole(confirmation, 'button', { name: 'Revoke invitation' }).click());
  assert.deepEqual(body(posts(b)[0]), {});
  assert.match(posts(b)[0].url, /\/invitations\/invite-1\/revoke$/);
  await b.select('Workspace', 'b');
  assert.equal(b.state.selectedWorkspaceId, 'b');
});

test('F cleanup rejects retained handlers', async (t) => {
  const b = await mount(t);
  await b.fill('workspace');
  const old = b.state.screen;
  await b.unmount();
  assert.equal(old.forms.workspace.read(), null);
  old.forms.workspace.field('name').onChange({ currentTarget: { value: 'late' } });
  old.forms.workspace.invalid('name');
  old.runForm({ type: 'create-workspace', name: 'late' });
  assert.equal(posts(b).length, 0);
});

test('F discarded errors cannot move later focus', async (t) => {
  const b = await mount(t);
  const callbacks = [];
  // Hold the browser scheduling boundary while an invalid submit is discarded.
  // Draining it afterwards must respect the person's newer focus choice.
  const restore = b.replace(globalThis, 'setTimeout', (callback) => {
    callbacks.push(callback);
    return callbacks.length;
  });
  t.after(restore);
  const field = b.inputFor('workspace');
  const next = getByRole(b.container, 'combobox', { name: 'Invitation role' });
  await act(async () => {
    field
      .closest('form')
      .dispatchEvent(new b.window.Event('submit', { bubbles: true, cancelable: true }));
    b.state.screen.discard();
    next.focus();
  });
  restore();
  await act(async () => callbacks.forEach((callback) => callback()));
  assert.equal(b.document.activeElement?.id, next.id);
  assert.deepEqual(b.state.screen.forms.workspace.errors, {});
  assert.equal(posts(b).length, 0);
});

test('F typing preserves non-form member and agent selections', async (t) => {
  const b = await mount(t);
  b.server.members = page([
    workspaceMember('human', { role: 'owner' }),
    workspaceMember('admin', { role: 'admin' }),
    workspaceMember('agent', { kind: 'agent', custodianPrincipalId: 'human' }),
  ]);
  await act(async () => b.state.refresh());
  for (const disclosure of b.container.querySelectorAll('details')) disclosure.open = true;
  await b.select('Member role', 'viewer');
  await b.select('New custodian', 'admin');
  assert.equal(b.state.draft.type, 'manage-agent');
  await b.fill('workspace');
  assert.equal(b.state.draft, null);
  assert.equal(getByRole(b.container, 'combobox', { name: 'Member role' }).value, 'viewer');
  assert.equal(getByRole(b.container, 'combobox', { name: 'New custodian' }).value, 'admin');
  await act(async () => b.state.screen.discard());
  assert.equal(getByRole(b.container, 'combobox', { name: 'Member role' }).value, 'admin');
  assert.equal(getByRole(b.container, 'combobox', { name: 'New custodian' }).value, '');
  assert.equal(posts(b).length, 0);
});
