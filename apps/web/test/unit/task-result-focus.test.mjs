import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act } from './dom-harness.mjs';
import { task } from './project-hook-harness.mjs';
import { mountProjectInteractions } from './project-interaction-harness.mjs';

function timerFor(browser, delay) {
  const match = [...browser.timers].find(([, timer]) => timer.delay === delay);
  assert.ok(match, `Expected controlled browser timeout ${delay}`);
  return match[0];
}
async function delayedMove(b) {
  b.server.mutate = () => Response.json({ ...task(1), status: 'todo', orderVersion: 2 });
  await act(async () => {
    b.state.result.setMoveFocusId('t1');
    assert.equal(b.state.canonical.stageMove('t1', 'todo', null), 'ready');
    await b.state.canonical.submit();
  });
  assert.equal(b.state.canonical.outcome, 'success');
  return timerFor(b, 4000);
}

test(
  'move waits for canonical status and page order version before falling back after 4000ms',
  { timeout: 30_000 },
  async (t) => {
    const b = await mountProjectInteractions(t);
    const timer = await delayedMove(b);
    assert.equal(b.state.result.moveFocusId, 't1');
    assert.notEqual(b.document.activeElement.getAttribute('data-task-open'), 'true');
    await b.fireTimer(timer);
    assert.equal(b.document.activeElement.hasAttribute('data-task-view-bar'), true);
    assert.equal(b.state.result.moveFocusId, null);
  },
);

test(
  'deliberate focus outside the moving row cancels delayed restoration',
  { timeout: 30_000 },
  async (t) => {
    const b = await mountProjectInteractions(t);
    const timer = await delayedMove(b);
    const elsewhere = b.document.body.appendChild(b.document.createElement('button'));
    elsewhere.textContent = 'Keep my focus';
    await act(async () => elsewhere.focus());
    await b.fireTimer(timer);
    assert.equal(b.document.activeElement, elsewhere);
    assert.equal(b.state.result.moveFocusId, null);
  },
);

test(
  'a filtered or paginated create result uses the existing 1500ms view-bar fallback',
  { timeout: 30_000 },
  async (t) => {
    const b = await mountProjectInteractions(t);
    await act(async () => b.state.content.stageCapture('Created outside visible page'));
    await act(async () => b.state.content.submitCapture());
    assert.equal(b.state.canonical.result.id, 't115');
    await b.fireTimer(timerFor(b, 1500));
    assert.equal(b.document.activeElement.hasAttribute('data-task-view-bar'), true);
  },
);

test(
  'canonical moved row and page revision restore immediate focus without the 4000ms fallback',
  { timeout: 30_000 },
  async (t) => {
    const b = await mountProjectInteractions(t);
    const previousPage = b.server.taskPage.bind(b.server);
    b.server.mutate = () => {
      b.server.taskPage = (workspaceId, cursor) => {
        const page = previousPage(workspaceId, cursor);
        return {
          ...page,
          items: page.items.map((row) =>
            row.id === 't1'
              ? { ...row, status: 'todo', version: 2, orderVersion: 2 }
              : { ...row, orderVersion: 2 },
          ),
          orderVersion: 2,
          columnCounts: {
            backlog: b.server.rows - 1,
            todo: 1,
            in_progress: 0,
            done: 0,
            canceled: 0,
          },
        };
      };
      return Response.json({ ...task(1, 'a', 'p', 2), status: 'todo', orderVersion: 2 });
    };
    await act(async () => {
      b.state.result.setMoveFocusId('t1');
      assert.equal(b.state.canonical.stageMove('t1', 'todo', null), 'ready');
      await b.state.canonical.submit();
    });
    assert.equal(b.state.canonical.outcome, 'success');
    assert.equal(b.state.canonical.tasks.orderVersion, 2);
    assert.equal(b.state.canonical.tasks.items.find((row) => row.id === 't1').status, 'todo');
    assert.equal(
      b.document.activeElement,
      b.container.querySelector('[data-task-id="t1"] [data-task-open]'),
    );
    assert.equal(b.state.result.moveFocusId, null);
    assert.equal(
      [...b.timers.values()].some((timer) => timer.delay === 4000),
      false,
    );
  },
);

// Successful capture is visible in canonical board pages, but its row is absent
// from the mounted DOM; delayed restoration chooses that task's status heading.
test('Created board heading', async (t) => {
  const b = await mountProjectInteractions(t);
  let created = null;
  b.server.taskPage = () => {
    const status =
      new URL(b.requests.at(-1).url, b.window.location.origin).searchParams.get('status') ??
      'backlog';
    const items = created && status === created.status ? [created] : [];
    return {
      items,
      total: items.length,
      nextCursor: null,
      capabilities: { canCreate: true },
      orderVersion: 1,
      columnCounts: { backlog: 0, todo: items.length, in_progress: 0, done: 0, canceled: 0 },
      selectedAssignee: null,
    };
  };
  await act(async () => b.state.canonical.setTaskLayout('board'));
  const heading = b.document.createElement('h2');
  heading.tabIndex = -1;
  heading.dataset.columnHeading = 'todo';
  b.container.append(heading);
  await act(async () => b.state.content.beginColumnCapture('todo'));
  await act(async () => b.state.content.stageCapture('Created in board'));
  b.server.mutate = () => {
    created = { ...task(115), title: 'Created in board', status: 'todo' };
    b.server.responses.set('/api/v1/workspaces/a/projects/p/tasks/t115', created);
    return Response.json(created, { status: 201 });
  };
  await act(async () => b.state.content.submitColumnCapture());
  assert.equal(b.state.canonical.outcome, 'success');
  assert.equal(b.state.canonical.taskColumns.todo.items[0].id, 't115');
  assert.equal(b.container.querySelector('[data-task-id="t115"]'), null);
  const before = b.document.activeElement;
  assert.notEqual(before, heading);
  await b.fireTimer(timerFor(b, 1500));
  assert.equal(b.document.activeElement, heading);
  assert.equal(b.state.result.createFocusId, null);
  assert.equal(b.posts().length, 1);
});
