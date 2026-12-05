import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRequire } from 'node:module';
const tools = createRequire(new URL('../../../scripts/unit/tools/package.json', import.meta.url));
const fc = tools('fast-check');
import {
  createProjectInputSchema,
  projectTaskVersionSchema,
  editTaskInputSchema,
} from '../dist/project-task-input-schemas.js';
import { workspaceMemberSchema } from '../dist/workspace-schemas.js';
const opts = { seed: 381205, numRuns: 80 };
const name = fc.oneof(
  fc.constantFrom(
    '😀'.repeat(100),
    '😀'.repeat(101),
    'a'.repeat(200),
    'a'.repeat(201),
    '  x  ',
    '\ud800',
  ),
  fc
    .array(fc.constantFrom('a', 'Z', 'é', '😀', ' ', '\t', '\n', '\0'), { maxLength: 210 })
    .map((a) => a.join('')),
);
test('request name uses raw UTF-16 bounds and rejects controls before trim', () =>
  fc.assert(
    fc.property(name, (n) => {
      const expected = n.length <= 200 && n.trim().length > 0 && !/[\r\n\t\0]/.test(n);
      const r = createProjectInputSchema.safeParse({ name: n, key: 'AB' });
      assert.equal(r.success, expected);
      if (expected) assert.equal(r.data.name, n.trim());
    }),
    opts,
  ));
test('request exact presence, null and strict key rules', () =>
  fc.assert(
    fc.property(fc.constantFrom('absent', 'undefined', 'null', 'valid', 'extra'), (mode) => {
      const v = { expectedVersion: 1 };
      if (mode !== 'absent')
        v.title = mode === 'undefined' ? undefined : mode === 'null' ? null : 'a';
      if (mode === 'extra') v.foreign = true;
      assert.equal(editTaskInputSchema.safeParse(v).success, mode === 'valid');
    }),
    opts,
  ));
test('request version safe positive integer boundary', () =>
  fc.assert(
    fc.property(
      fc.oneof(
        fc.integer({ min: -3, max: 3 }),
        fc.constantFrom(
          Number.MAX_SAFE_INTEGER,
          Number.MAX_SAFE_INTEGER + 1,
          NaN,
          Infinity,
          1.5,
          null,
          '1',
        ),
      ),
      (n) => {
        assert.equal(
          projectTaskVersionSchema.safeParse(n).success,
          typeof n === 'number' && Number.isSafeInteger(n) && n > 0,
        );
      },
    ),
    opts,
  ));
const member = {
  principalId: 'a',
  kind: 'human',
  name: 'A',
  role: 'member',
  state: 'active',
  principalState: 'active',
  custodianPrincipalId: null,
  version: 1,
};
test('response scalar kind and safe version with loose additive key contract', () =>
  fc.assert(
    fc.property(
      fc.constantFrom('human', 'agent', null, ['human'], {}, 'system'),
      fc.constantFrom(1, 0, 1.5, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER + 1),
      (kind, version) => {
        assert.equal(
          workspaceMemberSchema.safeParse({ ...member, kind, version, additive: true }).success,
          (kind === 'human' || kind === 'agent') && Number.isSafeInteger(version) && version > 0,
        );
      },
    ),
    opts,
  ));
