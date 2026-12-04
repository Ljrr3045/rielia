import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { boundedText, diagnosticField, errorDetails } from './diagnostics.mjs';
import { utf16Window } from './process.mjs';
import { reporterProgress } from './progress.mjs';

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
  const window = utf16Window(file, 2048);
  if (window.length < file.length) return '[location truncated]';
  const relative = path.relative(root, window);
  return boundedText(
    relative.startsWith('..')
      ? path.basename(file)
      : relative.replace(/^coverage\/\.unit-[^/]+\/(?:api|web|contracts|prototype)\//, ''),
    1024,
  );
}
const number = (value) => (Number.isSafeInteger(value) && value >= 0 ? String(value) : '?');

export default async function* reporter(source) {
  const progress = reporterProgress(
    process.env.RIELIA_UNIT_PROGRESS_DIRECTORY,
    process.env.RIELIA_UNIT_PROGRESS_SCOPE,
    process.env.RIELIA_UNIT_PROGRESS_BEFORE === '1',
  );
  try {
    let summary;
    let tests = 0;
    let suites = 0;
    let failures = 0;
    for await (const { type, data } of source) {
      progress?.observe(
        type,
        diagnosticField(data, 'file'),
        diagnosticField(diagnosticField(data, 'details'), 'type') === 'suite',
        diagnosticField(data, 'duration_ms'),
      );
      if (type === 'test:pass' || type === 'test:fail') {
        const details = diagnosticField(data, 'details');
        const suite = diagnosticField(details, 'type') === 'suite';
        if (suite) suites++;
        else tests++;
        if (type === 'test:fail') {
          if (!diagnosticField(data, 'todo') && !diagnosticField(data, 'skip') && !suite)
            failures++;
          const name = boundedText(diagnosticField(data, 'name'), 1024);
          const file = location(diagnosticField(data, 'file'));
          const line = number(diagnosticField(data, 'line'));
          const column = number(diagnosticField(data, 'column'));
          const nesting = number(diagnosticField(data, 'nesting'));
          yield boundedText(
            `${diagnosticField(data, 'todo') ? 'TODO' : 'FAIL'} ${name}\n${file}:${line}:${column}; nesting ${nesting}\n${JSON.stringify(errorDetails(details), null, 2)}\n`,
          );
        }
      } else if (['test:stdout', 'test:stderr', 'test:diagnostic', 'test:log'].includes(type)) {
        // Node's aggregate diagnostic lines duplicate the structured final summary.
        const message = diagnosticField(data, 'message');
        if (
          type === 'test:diagnostic' &&
          typeof message === 'string' &&
          message.length < 128 &&
          /^(?:tests|suites|pass|fail|cancelled|skipped|todo|duration_ms) [\d.]+$/.test(message)
        )
          continue;
        const body = boundedText(message ?? '');
        const payload = diagnosticField(data, 'data');
        yield boundedText(
          `${type} ${location(diagnosticField(data, 'file'))}: ${body}${payload === undefined ? '' : ` ${JSON.stringify(errorDetails(payload))}`}\n`,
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
    progress?.finish(summary.success);
    const labels = {
      tests: 'tests',
      passed: 'pass',
      failed: 'fail',
      cancelled: 'cancelled',
      skipped: 'skipped',
      todo: 'todo',
    };
    for (const [key, label] of Object.entries(labels)) yield `# ${label} ${summary.counts[key]}\n`;
  } finally {
    progress?.close();
  }
}
