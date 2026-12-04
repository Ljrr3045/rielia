import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { scopes } from './config.mjs';
import { validateStage } from './diagnostics.mjs';

// Import-only short-clock seams support deterministic witnesses. Production
// budgets come from this module, never an event, argument or environment value.
export function scopeWatchdog(
  selected,
  { scopeMs = 120000, absoluteMs, now = () => performance.now() } = {},
) {
  assert.ok(selected.length > 0 && selected.length <= 4);
  assert.deepEqual(
    selected,
    scopes.filter((scope) => selected.includes(scope)),
  );
  assert.ok(Number.isSafeInteger(scopeMs) && scopeMs > 0 && scopeMs <= 120000);
  absoluteMs ??= scopeMs * selected.length;
  assert.ok(
    Number.isSafeInteger(absoluteMs) && absoluteMs > 0 && absoluteMs <= scopeMs * selected.length,
  );
  const started = now();
  let scopeStarted = started;
  let scopeIndex = 0;
  let phaseIndex = -1;
  let ordinal = 0;
  let elapsed = 0;
  let running = false;
  let commands = 0;
  let failed;
  let timer;
  let stop;
  const phases = [
    'build',
    ...selected.flatMap((scope) =>
      ['prepare', 'instrument', 'tests', 'report'].map((step) => `${scope}:${step}`),
    ),
    'artifacts',
  ];
  function expired() {
    const time = now();
    const absoluteEnd = started + absoluteMs;
    const scopeEnd = scopeStarted + scopeMs;
    if (time >= Math.min(absoluteEnd, scopeEnd))
      return absoluteEnd <= scopeEnd ? 'absolute-timeout' : 'scope-timeout';
  }
  function check() {
    const reason = expired();
    if (reason) stop?.(reason);
    return reason;
  }
  function arm() {
    clearTimeout(timer);
    if (!stop || check()) return;
    timer = setTimeout(
      () => {
        if (!check()) arm();
      },
      Math.max(1, Math.min(started + absoluteMs, scopeStarted + scopeMs) - now()),
    );
  }
  return {
    absoluteMs,
    attach(terminate) {
      stop = terminate;
      arm();
      return () => {
        clearTimeout(timer);
        stop = undefined;
      };
    },
    check,
    receive(message) {
      validateStage(message);
      if (check()) return false;
      assert.ok(message.totalElapsedMs >= elapsed, 'Nonmonotonic unit stage');
      assert.ok(!failed, 'Unit stage after failed command');
      if (message.event === 'phase') {
        assert.ok(
          !running && message.ordinal === ordinal && message.phase === phases[phaseIndex + 1],
          'Unordered unit phase',
        );
        if (phaseIndex >= 0 && /^(?:build|.*:instrument|.*:tests)$/.test(phases[phaseIndex]))
          assert.ok(commands > 0, 'Unit phase missing completed command');
        const nextScope = selected.indexOf(message.phase.split(':')[0]);
        if (nextScope > scopeIndex) {
          assert.equal(nextScope, scopeIndex + 1, 'Skipped unit scope');
          scopeIndex = nextScope;
          scopeStarted = now();
          arm();
        }
        phaseIndex++;
        commands = 0;
      } else {
        assert.equal(message.phase, phases[phaseIndex], 'Unit command outside active phase');
        if (message.event === 'start') {
          assert.ok(!running && message.ordinal === ordinal + 1, 'Unordered unit command start');
          ordinal++;
          running = true;
        } else {
          assert.ok(running && message.ordinal === ordinal, 'Unordered unit command end');
          running = false;
          commands++;
          if (message.reason !== 'complete') failed = message;
        }
      }
      elapsed = message.totalElapsedMs;
      return true;
    },
    snapshot() {
      return {
        activeScope: selected[scopeIndex],
        activeScopeIndex: scopeIndex + 1,
        selectedScopeCount: selected.length,
        scopeLimitMs: scopeMs,
        scopeElapsedMs: Math.ceil(now() - scopeStarted),
        absoluteLimitMs: absoluteMs,
        absoluteElapsedMs: Math.ceil(now() - started),
      };
    },
    get complete() {
      return phaseIndex === phases.length - 1 && !running && !failed;
    },
    get firstFailure() {
      return failed;
    },
  };
}
