import assert from 'node:assert/strict';
import { scopes } from './config.mjs';

export const scopeLimitsMs = Object.freeze({
  api: 120000,
  web: 240000,
  contracts: 120000,
  prototype: 120000,
});

export function selectedScopeBudgets(selected, shortClock) {
  assert.ok(Array.isArray(selected) && selected.length > 0 && selected.length <= scopes.length);
  assert.deepEqual(
    selected,
    scopes.filter((scope) => selected.includes(scope)),
    'Invalid ordered unit selection',
  );
  if (shortClock !== undefined && typeof shortClock !== 'number')
    assert.deepEqual(Object.keys(shortClock).sort(), [...selected].sort());
  return Object.fromEntries(
    selected.map((scope) => {
      const limit =
        shortClock === undefined
          ? scopeLimitsMs[scope]
          : typeof shortClock === 'number'
            ? shortClock
            : shortClock[scope];
      assert.ok(Number.isSafeInteger(limit) && limit > 0 && limit <= scopeLimitsMs[scope]);
      return [scope, limit];
    }),
  );
}

// Only import-based witnesses may reduce this clock; the pipeline supplies no override.
export function childDeadlineMs(phase, shortClock = 110000) {
  assert.ok(Number.isSafeInteger(shortClock) && shortClock > 0 && shortClock <= 110000);
  return phase === 'web:tests' ? shortClock * 2 : shortClock;
}
