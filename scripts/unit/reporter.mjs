import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { boundedText, errorDetails } from './diagnostics.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const countKeys = [
  'tests',
  'passed',
  'failed',
  'cancelled',
  'skipped',
  'todo',
  'suites',
  'topLevel',
];
function location(file) {
  if (typeof file !== 'string') return 'unknown file';
  const relative = path.relative(root, file);
  return relative.startsWith('..')
    ? path.basename(file)
    : relative.replace(/^coverage\/\.unit-[^/]+\/(?:api|web|contracts|prototype)\//, '');
}

export default async function* reporter(source) {
  let summary;
  let tests = 0;
  let suites = 0;
  let failures = 0;
  for await (const { type, data } of source) {
    if (type === 'test:pass' || type === 'test:fail') {
      if (data.details?.type === 'suite') suites++;
      else tests++;
      if (type === 'test:fail') {
        if (!data.todo && !data.skip && data.details?.type !== 'suite') failures++;
        yield boundedText(
          `${data.todo ? 'TODO' : 'FAIL'} ${data.name}\n${location(data.file)}:${data.line ?? '?'}:${data.column ?? '?'}; nesting ${data.nesting}\n${JSON.stringify(errorDetails(data.details), null, 2)}\n`,
        );
      }
    } else if (['test:stdout', 'test:stderr', 'test:diagnostic', 'test:log'].includes(type)) {
      // Node's aggregate diagnostic lines duplicate the structured final summary.
      if (
        type === 'test:diagnostic' &&
        /^(?:tests|suites|pass|fail|cancelled|skipped|todo|duration_ms) [\d.]+$/.test(data.message)
      )
        continue;
      yield boundedText(
        `${type} ${location(data.file)}: ${data.message ?? ''}${data.data === undefined ? '' : ` ${JSON.stringify(errorDetails(data.data))}`}\n`,
      );
    } else if (type === 'test:summary' && data.file === undefined) {
      assert.equal(summary, undefined, 'Duplicate cumulative unit summary');
      const counts = data.counts;
      assert.ok(
        counts &&
          countKeys.every((key) => Number.isSafeInteger(counts[key]) && counts[key] >= 0) &&
          typeof data.success === 'boolean' &&
          Number.isFinite(data.duration_ms) &&
          data.duration_ms >= 0,
        'Malformed cumulative unit summary',
      );
      assert.equal(counts.tests, tests, 'Inconsistent unit test count');
      assert.equal(counts.suites, suites, 'Inconsistent unit suite count');
      assert.ok(counts.topLevel <= counts.tests + counts.suites, 'Inconsistent top-level count');
      assert.equal(
        counts.passed + counts.failed + counts.cancelled + counts.skipped + counts.todo,
        counts.tests,
        'Inconsistent unit result counts',
      );
      assert.equal(counts.failed + counts.cancelled, failures, 'Inconsistent unit failure count');
      assert.equal(
        data.success,
        counts.failed + counts.cancelled === 0,
        'Inconsistent unit summary success',
      );
      summary = data;
    }
  }
  assert.ok(summary, 'Missing cumulative unit summary');
  const labels = {
    tests: 'tests',
    passed: 'pass',
    failed: 'fail',
    cancelled: 'cancelled',
    skipped: 'skipped',
    todo: 'todo',
  };
  for (const [key, label] of Object.entries(labels)) yield `# ${label} ${summary.counts[key]}\n`;
}
