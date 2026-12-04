import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { Buffer } from 'node:buffer';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setImmediate } from 'node:timers/promises';
import { scopes, metrics, zeroUnits } from './config.mjs';
import { tree, inventory, write, json, freshOutput } from './files.mjs';
import { assertGate, baselineFor, normalizeReport, assertComparable } from './report.mjs';
import { packageArtifacts } from './artifacts.mjs';
import { runProcess, utf8Prefix } from './process.mjs';
import reporter from './reporter.mjs';
import {
  boundedText,
  errorDetails,
  privateLog,
  processMetadata,
  validateFailure,
  validateStage,
} from './diagnostics.mjs';
import { runUnits } from './run.mjs';
import { fixtureTests } from './watchdog-fixtures.mjs';

const root = fs.realpathSync(fileURLToPath(new URL('../../', import.meta.url)));
const tools = createRequire(path.join(root, 'scripts/unit/tools/package.json'));
const nyc = tools.resolve('nyc/bin/nyc.js');
const coverage = createRequire(nyc)('istanbul-lib-coverage');
const ts = createRequire(path.join(root, 'package.json'))('typescript');
const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const scratch = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'rielia-unit-proof-')));
const clone = (value) => JSON.parse(JSON.stringify(value));

test(
  'actual four-scope reports pass all gates, preserve unexecuted inputs and reject each raised metric',
  { timeout: 5000 },
  () => {
    const inputs = inventory(root);
    for (const scope of scopes) {
      const summary = read(`coverage/unit/${scope}/summary.json`);
      const baseline = read(`scripts/unit/baselines/${scope}.json`);
      const published = read(`coverage/unit/${scope}/manifest.json`);
      assert.deepEqual(
        published.tests,
        baseline.manifest.tests,
        'Published manifest must retain exact selected test/helper fingerprints',
      );
      assert.ok(Array.isArray(published.selectedTests) && published.selectedTests.length > 0);
      assert.deepEqual(Object.keys(summary.files).sort(), inputs[scope]);
      assertGate(summary, baseline);
      for (const metric of metrics) {
        const raised = clone(baseline);
        const units = summary.total[metric];
        if (units.covered === units.total) {
          // A saturated real metric cannot have a valid higher floor. Exercise
          // a valid 100% threshold against a well-formed partial synthetic report.
          const partial = clone(summary);
          const file = Object.keys(partial.files).find(
            (name) => partial.files[name][metric].covered > 0,
          );
          partial.total[metric].covered--;
          partial.files[file][metric].covered--;
          const comparable = baselineFor(partial, baseline.manifest);
          comparable.floors[metric] = 10000;
          assert.throws(
            () => assertGate(partial, comparable),
            new RegExp(`${metric} floor failed`),
          );
        } else {
          raised.floors[metric] = Math.floor((units.covered * 10000) / units.total) + 1;
          assert.ok(raised.floors[metric] <= 10000);
          assert.throws(
            () => assertGate(summary, raised),
            new RegExp(`${metric} floor failed`),
            `${scope} ${metric} valid raised gate must reject`,
          );
        }
      }
    }
    const web = read('coverage/unit/web/summary.json');
    for (const file of [
      'apps/web/src/app/projects/projects-view.tsx',
      'apps/web/src/app/projects/task-detail.tsx',
    ]) {
      assert.ok(
        web.files[file].functions.covered > 0,
        `${file} must execute in the real screen units`,
      );
      assert.ok(
        web.files[file].branches.covered > 0,
        `${file} screen decisions must retain coverage`,
      );
    }
    // Coverage can expand without freezing a particular screen as unimported.
    // Keep the actual-report denominator witness and verify its real AST counts.
    const unexecuted = Object.entries(web.files).filter(([, units]) =>
      metrics.every((metric) => units[metric].covered === 0 && units[metric].total > 0),
    );
    assert.ok(unexecuted.length > 0, 'Actual web reports must retain unexecuted runtime inputs');
    const counters = read('coverage/unit/web/coverage-final.json');
    for (const [file, units] of unexecuted) {
      const actual = coverage.createFileCoverage(counters[file]).toSummary();
      for (const metric of metrics) {
        assert.deepEqual(
          units[metric],
          { covered: 0, total: actual[metric].total },
          `${file} unexecuted ${metric} must retain actual AST counters`,
        );
      }
    }
    const hook = web.files['apps/web/src/lib/use-project-tasks.ts'];
    assert.ok(hook.functions.covered > 0, 'The actual project hook must execute in React units');
    assert.ok(hook.branches.covered > 0, 'Project hook lifecycle decisions must retain coverage');
    const api = read('coverage/unit/api/summary.json');
    assert.equal(api.files['apps/api/src/main.ts'].statements.covered, 0);
    assert.equal(api.files['apps/api/prisma.config.ts'].branches.total, 2);
    const prototype = read('coverage/unit/prototype/summary.json');
    assert.equal(prototype.files['apps/web/src/lib/task-prototype/types.ts'].statements.total, 0);
  },
);

test(
  'equal aggregate cannot conceal a regressed policy file and malformed counts fail closed',
  { timeout: 5000 },
  () => {
    const baseline = read('scripts/unit/baselines/api.json');
    const actual = clone(baseline);
    const policy = 'apps/api/src/principals/principal.service.ts';
    const other = 'apps/api/src/main.ts';
    actual.files[policy].statements.covered--;
    actual.files[other].statements.covered++;
    assert.deepEqual(actual.total, baseline.total);
    assert.throws(() => assertGate(actual, baseline), /principal\.service\.ts.*regression/);
    for (const covered of [NaN, -1, 1.5, Infinity, '1']) {
      const bad = clone(baseline);
      bad.total.lines.covered = covered;
      assert.throws(() => assertGate(bad, baseline));
    }
    const missing = clone(baseline);
    delete missing.files[policy];
    assert.throws(() => assertGate(missing, baseline), /inventory/);
    const invalidFloor = clone(baseline);
    invalidFloor.floors.lines = 10001;
    assert.throws(() => assertGate(baseline, invalidFloor), /Invalid metric floor/);
    assert.throws(
      () => normalizeReport(root, 'web', ['apps/web/src/lib/use-project-tasks.ts'], {}, coverage),
      /mismatch/,
    );
  },
);

test(
  'critical test/helper omission or content change fails even with identical coverage totals',
  { timeout: 5000 },
  () => {
    for (const scope of scopes) {
      const baseline = read(`scripts/unit/baselines/${scope}.json`);
      const key = Object.keys(baseline.manifest.tests).find((file) => file.endsWith('.test.mjs'));
      assert.ok(key, 'Explicit selected test inventory required');
      for (const remove of [true, false]) {
        const changed = clone(baseline.manifest);
        if (remove) delete changed.tests[key];
        else changed.tests[key] = '0'.repeat(64);
        assert.throws(() => assertComparable(changed, baseline.manifest), /test manifest changed/);
        assertGate(baseline, baseline);
      }
    }
  },
);

async function probe(directory, mode, extra = false) {
  write(directory, 'package.json', '{"type":"module"}\n');
  for (const name of extra ? ['choice', 'never'] : ['choice']) {
    const source = `export function ${name}(value: boolean) {\n if (value) {\n  return 1;\n } else {\n  return 2;\n }\n}\n`;
    write(directory, `source/${name}.ts`, source);
    const emitted = ts.transpileModule(source, {
      fileName: `${name}.ts`,
      compilerOptions: {
        target: ts.ScriptTarget.ES2023,
        module: ts.ModuleKind.ESNext,
        sourceMap: true,
      },
    });
    const map = JSON.parse(emitted.sourceMapText);
    map.sources = [path.join(directory, `source/${name}.ts`)];
    write(
      directory,
      `src/${name}.js`,
      emitted.outputText.replace(/\/\/# sourceMappingURL=.*/g, '') +
        '\n//# sourceMappingURL=data:application/json;base64,' +
        Buffer.from(JSON.stringify(map)).toString('base64') +
        '\n',
    );
  }
  write(
    directory,
    'case.test.mjs',
    `import assert from 'node:assert/strict';\nimport {test} from 'node:test';\nimport {setImmediate} from 'node:timers';\nimport {choice} from './src/choice.js';\ntest('fixture choice', () => { assert.equal(choice(true), ${mode === 'assertion' ? '999' : '1'}); ${mode === 'rejection' ? "setImmediate(() => Promise.reject(new Error('unit-rejection-witness')));" : ''} });\n`,
  );
  const config = {
    all: true,
    instrument: false,
    cache: false,
    completeCopy: false,
    excludeAfterRemap: false,
    include: ['src/**/*.js'],
    exclude: ['**/node_modules/**'],
    reporter: ['json'],
    reportDir: path.join(directory, 'report'),
    tempDir: path.join(directory, 'raw'),
  };
  write(directory, '.nycrc.json', json(config));
  tree(directory, 'src');
  const common = ['--cwd', directory, '--nycrc-path', path.join(directory, '.nycrc.json')];
  const env = {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    TMPDIR: process.env.TMPDIR,
    FORCE_COLOR: '0',
  };
  const instrument = await runProcess(
    process.execPath,
    [
      nyc,
      'instrument',
      ...common,
      '--instrument',
      'true',
      '--es-modules',
      'true',
      '--produce-source-map',
      'true',
      '--in-place',
      path.join(directory, 'src'),
    ],
    { cwd: directory, env, deadline: 10000 },
  );
  assert.equal(instrument.code, 0, instrument.output);
  const result = await runProcess(
    process.execPath,
    [
      nyc,
      ...common,
      '--all',
      '--instrument',
      'false',
      process.execPath,
      '--test',
      `--test-reporter=${path.join(root, 'scripts/unit/reporter.mjs')}`,
      '--test-timeout=5000',
      path.join(directory, 'case.test.mjs'),
    ],
    { cwd: directory, env, deadline: 10000 },
  );
  write(directory, `${mode}.log`, result.output);
  return result;
}

test(
  'real nyc child preserves passing/assertion/unawaited-rejection exit status',
  { timeout: 30000 },
  async (t) => {
    for (const mode of ['pass', 'assertion', 'rejection']) {
      const dir = scratch();
      const result = await probe(dir, mode);
      assert.equal(result.code, mode === 'pass' ? 0 : 1, result.output);
      if (mode === 'rejection') assert.match(result.output, /unit-rejection-witness/);
      if (mode === 'pass') t.after(() => fs.rmSync(dir, { recursive: true }));
      // Deliberate failures retain their bounded local logs; no raw output is uploaded.
    }
  },
);

test(
  'a newly maintained never-imported two-branch witness enters denominator and fails old scope/floor',
  { timeout: 20000 },
  async (t) => {
    const before = scratch();
    const after = scratch();
    t.after(() => {
      fs.rmSync(before, { recursive: true });
      fs.rmSync(after, { recursive: true });
    });
    assert.equal((await probe(before, 'pass')).code, 0);
    assert.equal((await probe(after, 'pass', true)).code, 0);
    const oldRaw = JSON.parse(
      fs.readFileSync(path.join(before, 'report/coverage-final.json'), 'utf8'),
    );
    const newRaw = JSON.parse(
      fs.readFileSync(path.join(after, 'report/coverage-final.json'), 'utf8'),
    );
    // This isolated witness still includes every declared zero-unit owner.
    for (const directory of [before, after])
      for (const file of zeroUnits.web)
        write(directory, file, fs.readFileSync(path.join(root, file)));
    const oldReport = normalizeReport(
      before,
      'web',
      ['source/choice.ts', ...zeroUnits.web],
      oldRaw,
      coverage,
    );
    const newReport = normalizeReport(
      after,
      'web',
      ['source/choice.ts', 'source/never.ts', ...zeroUnits.web],
      newRaw,
      coverage,
    );
    for (const file of zeroUnits.web)
      for (const metric of metrics)
        assert.deepEqual(newReport.summary.files[file][metric], { covered: 0, total: 0 });
    const baseline = baselineFor(oldReport.summary, {});
    assert.throws(
      () =>
        normalizeReport(
          after,
          'web',
          ['source/choice.ts', 'source/never.ts', 'source/missing.ts', ...zeroUnits.web],
          newRaw,
          coverage,
        ),
      /mismatch/,
    );
    assert.equal(newReport.summary.files['source/never.ts'].branches.covered, 0);
    assert.equal(newReport.summary.files['source/never.ts'].branches.total, 2);
    assert.throws(() => assertGate(newReport.summary, baseline), /inventory/);
    assert.ok(
      newReport.summary.total.branches.covered / newReport.summary.total.branches.total <
        baseline.floors.branches / 10000,
    );
  },
);

test(
  'source preflight refuses symlinks and exceeds file/byte/depth bounds without following them',
  { timeout: 5000 },
  (t) => {
    const dir = scratch();
    t.after(() => fs.rmSync(dir, { recursive: true }));
    write(dir, 'source/a.js', 'safe');
    write(dir, 'source/deep/b.js', 'safe');
    for (const bounds of [
      { files: 1, bytes: 1000, depth: 16 },
      { files: 10, bytes: 1, depth: 16 },
      { files: 10, bytes: 1000, depth: 0 },
    ])
      assert.throws(() => tree(dir, 'source', { bounds }), /bound/);
    fs.symlinkSync(path.join(dir, 'source/deep'), path.join(dir, 'source/link'));
    assert.throws(() => tree(dir, 'source'), /symlink/);
    assert.equal(fs.readFileSync(path.join(dir, 'source/deep/b.js'), 'utf8'), 'safe');
  },
);

test(
  'wrong runtime is rejected before build, and caller coverage configuration is not accepted',
  { timeout: 5000 },
  async () => {
    const code = `Object.defineProperty(process.versions,'node',{value:'0.0.0'}); await import(${JSON.stringify(new URL('./pipeline.mjs', import.meta.url).href)});`;
    const result = await runProcess(process.execPath, ['--input-type=module', '-e', code], {
      cwd: root,
      deadline: 4000,
    });
    assert.equal(result.code, 1);
    assert.match(result.output, /pinned runtime/);
    const args = await runProcess(process.execPath, ['scripts/unit/run.mjs', '--include=**/*'], {
      cwd: root,
      deadline: 4000,
    });
    assert.equal(args.code, 1);
    assert.match(args.output, /fixed scope/);
  },
);

test(
  'parent deadline kills descendant work instead of relying on glob cancellation',
  { timeout: 5000 },
  async (t) => {
    const dir = scratch();
    t.after(() => fs.rmSync(dir, { recursive: true }));
    const marker = path.join(dir, 'escaped');
    const code = `import {spawn} from 'node:child_process'; spawn(process.execPath,['--input-type=module','-e',${JSON.stringify(`import fs from 'node:fs';setTimeout(()=>fs.writeFileSync(${JSON.stringify(marker)},'bad'),500);setInterval(()=>{},1000);`)}],{stdio:'ignore'});setInterval(()=>{},1000);`;
    await assert.rejects(
      runProcess(process.execPath, ['--input-type=module', '-e', code], {
        cwd: dir,
        group: true,
        deadline: 100,
      }),
      /deadline/,
    );
    // Let the marker's scheduled deadline pass using an independent bounded child.
    await runProcess(process.execPath, ['-e', 'setTimeout(()=>{},600)'], {
      cwd: dir,
      deadline: 1000,
    });
    assert.equal(fs.existsSync(marker), false);
  },
);

test(
  'CI rejects every maintenance mode before clearing or measuring reports',
  { timeout: 5000 },
  async () => {
    const status = fs.readFileSync(path.join(root, 'coverage/unit/status.json'));
    for (const entry of ['run.mjs', 'pipeline.mjs']) {
      for (const flag of ['--measure', '--pre-unit', '--write-baseline']) {
        for (const marker of ['CI', 'GITHUB_ACTIONS']) {
          const result = await runProcess(process.execPath, [`scripts/unit/${entry}`, flag], {
            cwd: root,
            env: { PATH: process.env.PATH, [marker]: '1' },
            deadline: 3000,
            group: true,
          });
          assert.equal(result.code, 1);
          assert.match(result.output, /CI cannot run unit maintenance modes/);
          assert.deepEqual(fs.readFileSync(path.join(root, 'coverage/unit/status.json')), status);
        }
      }
    }
  },
);

test(
  'spawn failure preserves ENOENT without attempting to kill a missing process group',
  { timeout: 5000 },
  async (t) => {
    const directory = scratch();
    t.after(() => fs.rmSync(directory, { recursive: true }));
    const calls = [];
    const kill = process.kill;
    t.mock.method(process, 'kill', (...args) => {
      calls.push(args);
      return kill(...args);
    });
    await assert.rejects(
      runProcess(path.join(directory, 'missing-command'), [], { cwd: directory, group: true }),
      (error) => error.code === 'ENOENT',
    );
    await setImmediate();
    assert.deepEqual(calls, [], 'No process group exists after ENOENT');
  },
);

test(
  'artifact CLI executes in paths with spaces, URL punctuation and Unicode',
  { timeout: 5000 },
  async (t) => {
    const directory = path.join(scratch(), 'space # percent% ñ');
    fs.mkdirSync(directory);
    t.after(() => fs.rmSync(path.dirname(directory), { recursive: true }));
    write(directory, 'package.json', '{"type":"module"}\n');
    for (const file of [
      'artifacts.mjs',
      'files.mjs',
      'config.mjs',
      'budgets.mjs',
      'diagnostics.mjs',
      'process.mjs',
      'progress.mjs',
    ])
      write(
        directory,
        `scripts/unit/${file}`,
        fs.readFileSync(path.join(root, 'scripts/unit', file)),
      );
    const result = await runProcess(process.execPath, ['scripts/unit/artifacts.mjs'], {
      cwd: directory,
      env: { PATH: process.env.PATH },
      deadline: 3000,
    });
    assert.equal(result.code, 0, result.output);
    assert.deepEqual(
      JSON.parse(fs.readFileSync(path.join(directory, 'coverage/artifacts/status.json'))),
      Object.fromEntries(scopes.map((scope) => [scope, 'missing or partial'])),
    );
  },
);

async function reporterFixture(directory, source, extra = []) {
  write(directory, 'case.test.mjs', source);
  const env = { ...process.env };
  // A real nested CLI run must not inherit the enclosing node:test IPC marker.
  // Keep the actual CI and package-policy environment intact.
  delete env.NODE_TEST_CONTEXT;
  return runProcess(
    process.execPath,
    [
      '--test',
      '--test-concurrency=1',
      '--test-timeout=100',
      `--test-reporter=${path.join(root, 'scripts/unit/reporter.mjs')}`,
      ...extra,
      path.join(directory, 'case.test.mjs'),
    ],
    { cwd: directory, env, deadline: 10000 },
  );
}

test(
  'runner diagnostics: compact passing volume and validated cumulative counts',
  { timeout: 15000 },
  async (t) => {
    const directory = scratch();
    t.after(() => fs.rmSync(directory, { recursive: true }));
    const result = await reporterFixture(
      directory,
      `import {test,suite} from 'node:test';
    for(let i=0;i<1500;i++) test('long passing title '+i+'x'.repeat(400),()=>{});
    test('parent',async t=>{await t.test('nested',()=>{});});
    test('skip',{skip:true},()=>{});test('todo',{todo:true},()=>{});suite('suite',()=>test('suite child',()=>{}));`,
    );
    assert.equal(result.code, 0, result.output);
    assert.match(result.output, /# tests 1505\n# pass 1503/);
    assert.match(result.output, /# skipped 1\n# todo 1/);
    assert.ok(Buffer.byteLength(result.output) < 4096);
    assert.doesNotMatch(result.output, /long passing title/);
    const collect = async (events) => {
      let output = '';
      for await (const chunk of reporter(
        (async function* () {
          yield* events;
        })(),
      ))
        output += chunk;
      return output;
    };
    const final = {
      type: 'test:summary',
      data: {
        counts: {
          tests: 0,
          passed: 0,
          failed: 0,
          cancelled: 0,
          skipped: 0,
          todo: 0,
          suites: 0,
          topLevel: 0,
        },
        duration_ms: 0,
        success: true,
      },
    };
    for (const events of [
      [],
      [final, final],
      [{ ...final, data: { ...final.data, success: false } }],
      [{ ...final, data: { ...final.data, counts: { ...final.data.counts, tests: 1 } } }],
      [{ ...final, data: { ...final.data, counts: { ...final.data.counts, passed: -1 } } }],
    ])
      await assert.rejects(collect(events), /summary|count/);
  },
);

test(
  'runner diagnostics: named failures retain causes, cancellation and child diagnostics',
  { timeout: 15000 },
  async (t) => {
    const directory = scratch();
    t.after(() => fs.rmSync(directory, { recursive: true }));
    const assertion = await reporterFixture(
      directory,
      `import {test} from 'node:test';import assert from 'node:assert/strict';
    test('parent',async t=>{await t.test('named nested failure',t=>{console.log('stdout-witness');console.error('stderr-witness');t.diagnostic('diagnostic-witness');assert.equal('actual-witness','expected-witness');});});`,
    );
    assert.equal(assertion.code, 1);
    for (const marker of [
      'named nested failure',
      'nesting 1',
      'actual-witness',
      'expected-witness',
      'stdout-witness',
      'stderr-witness',
      'diagnostic-witness',
    ])
      assert.ok(assertion.output.includes(marker), assertion.output);
    const timed = await reporterFixture(
      directory,
      `import {test} from 'node:test';test('named timeout',{timeout:30},async t=>{const timer=setInterval(()=>{},10);t.after(()=>clearInterval(timer));await new Promise(()=>{});});`,
    );
    assert.equal(timed.code, 1);
    assert.match(timed.output, /named timeout/);
    assert.match(timed.output, /cancelled|timeout|pending/i);
    const fatal = await reporterFixture(directory, `import './missing-module.mjs';`);
    assert.equal(fatal.code, 1);
    assert.match(fatal.output, /ERR_MODULE_NOT_FOUND|Cannot find module/);
    const broken = await reporterFixture(directory, '', ['--test-reporter=./missing-reporter.mjs']);
    assert.equal(broken.code, 1);
    assert.match(broken.output, /missing-reporter/);
    let getterCalls = 0;
    const unsafe = {
      get message() {
        getterCalls++;
        return 'bad';
      },
      get hidden() {
        getterCalls++;
        return 'bad';
      },
      [Symbol.for('nodejs.util.inspect.custom')]() {
        getterCalls++;
      },
    };
    assert.match(JSON.stringify(errorDetails(unsafe)), /getter omitted/);
    assert.equal(getterCalls, 0);
    const safe = boundedText(
      'authorization: Bearer fixture-secret\nCookie: session=private\n"authorization": "json-auth-private"\n"cookie": "json-cookie-private"\ntoken=private\nhttps://user:password@example.test\n/Users/fixture/private\n' +
        'é'.repeat(20000),
    );
    assert.ok(Buffer.byteLength(safe) <= 16384);
    assert.match(safe, /truncated/);
    assert.doesNotMatch(
      safe,
      /fixture-secret|session=private|json-auth-private|json-cookie-private|token=private|user:password|\/Users\/fixture/,
    );
    for (const input of [
      'token=SENTINEL',
      'message: token=SENTINEL',
      '{"message":"token=SENTINEL"}',
      'detail: password=SENTINEL',
      'message: "password=SENTINEL"',
      "message: 'access_token=SENTINEL'",
      '{"detail":"api_secret=SENTINEL"}',
      '{"message":{"token":"SENTINEL"}}',
      '"token": "SENTINEL"',
      'detail: password="SENTINEL middle tail" done=ordinary',
      JSON.stringify({ message: 'token="SENTINEL"' }),
    ]) {
      const output = boundedText(input);
      assert.doesNotMatch(output, /SENTINEL/, input);
      assert.match(output, /\[redacted\]/, input);
    }
    const keyWhitespaceInputs = [
      '2fa_secret=SENTINEL',
      '_api_token=SENTINEL',
      '--2fa-secret-id=SENTINEL',
      ...[64, 65, 512].map((length) => `MY_${'X'.repeat(length - 12)}_PASSWORD=SENTINEL`),
      'message: 2FA_SeCrEt=SENTINEL',
      'db_password:\n  SENTINEL',
      'db_password\n: SENTINEL',
      'db_password\r\n\t=\r\n  SENTINEL',
      '_api_token \v=\fSENTINEL',
      'detail: "2fa_secret\t:\r\n\tSENTINEL"',
      '{"2fa_secret":\n  "SENTINEL"}',
      JSON.stringify({ [`MY_${'X'.repeat(53)}_PASSWORD`]: 'SENTINEL' }),
      '"_api_token" \t=\r\n"SENTINEL middle tail" done=ordinary',
    ];
    assert.deepEqual(
      keyWhitespaceInputs
        .map((input) => ({ input, output: boundedText(input) }))
        .filter(({ output }) => /SENTINEL/.test(output) || !output.includes('[redacted]')),
      [],
      'Supported sensitive key runs and separator whitespace must redact their values',
    );
    for (const input of [
      'message: ordinary text',
      '{"message":"ordinary text","count":2}',
      'detail: status=ready',
      'message: status=ready detail=ordinary',
      'value: "token is descriptive text"',
      '2fa_status\n:\tready',
      `MY_${'X'.repeat(53)}_STATUS=ready`,
      'message:\r\n\tstatus = ready',
      '--ordinary_key \n: "ordinary output"',
    ])
      assert.equal(boundedText(input), input);
    assert.equal(
      boundedText('message: token=SENTINEL detail: ordinary'),
      'message: token=[redacted] detail: ordinary',
    );
    assert.deepEqual(JSON.parse(boundedText('{"token":"SENTINEL"}')), { token: '[redacted]' });
    const branching = Array.from({ length: 32 }, () =>
      Object.fromEntries(
        Array.from({ length: 32 }, (_, index) => [`field${index}`, 'x'.repeat(1024)]),
      ),
    );
    const intermediate = errorDetails(branching);
    const intermediateBytes = Buffer.byteLength(JSON.stringify(intermediate, null, 2));
    assert.ok(
      intermediateBytes <= 8192,
      `Shared detail budget exceeded: ${intermediateBytes} bytes`,
    );
    assert.match(JSON.stringify(intermediate), /truncated/);
    assert.deepEqual(errorDetails(branching), intermediate, 'The total budget is deterministic');
    const wide = Object.fromEntries(
      Array.from({ length: 32 }, (_, row) => [
        `row${row}`,
        Object.fromEntries(Array.from({ length: 32 }, (_, field) => [`f${field}`, 0])),
      ]),
    );
    const nodes = (value) =>
      value && typeof value === 'object'
        ? 1 + Object.values(value).reduce((total, child) => total + nodes(child), 0)
        : 1;
    assert.ok(nodes(errorDetails(wide)) <= 160, 'Small values must share the traversal budget too');
    const escaped = Object.fromEntries(
      Array.from({ length: 32 }, (_, row) => [
        `row${row}`,
        Object.fromEntries(
          Array.from({ length: 32 }, (_, field) => [
            `${field}${'\0'.repeat(40)}`,
            '\0'.repeat(100),
          ]),
        ),
      ]),
    );
    assert.ok(Buffer.byteLength(JSON.stringify(errorDetails(escaped), null, 2)) <= 8192);
    const longKeys = { ['k'.repeat(10000)]: 'must not copy this key' };
    assert.ok(Buffer.byteLength(JSON.stringify(errorDetails(longKeys), null, 2)) <= 8192);
    assert.match(JSON.stringify(errorDetails(longKeys)), /dictionary fields not inspected/);
    const array = Array(10000).fill(7);
    Object.defineProperty(array, '9999', {
      get() {
        getterCalls++;
        return 'bad';
      },
    });
    const arrayDetails = errorDetails(array);
    assert.equal(arrayDetails[0], 7);
    assert.equal(arrayDetails.length, 10000);
    assert.equal(arrayDetails.truncated, true);
    assert.equal(getterCalls, 0);
    const smallError = {
      name: 'AssertionError',
      message: 'small failure',
      stack: 'stack-witness',
      cause: { name: 'Error', message: 'cause-witness', stack: 'cause-stack' },
      actual: 'actual-witness',
      expected: 'expected-witness',
    };
    const omitted = '[additional dictionary fields not inspected]';
    assert.deepEqual(JSON.parse(JSON.stringify(errorDetails(smallError))), {
      ...smallError,
      cause: { ...smallError.cause, omitted },
      omitted,
    });
    const cycle = {};
    cycle.cause = cycle;
    assert.equal(errorDetails(cycle).cause, '[circular]');
    let deep = 'end';
    for (let index = 0; index < 8; index++) deep = { cause: deep };
    assert.match(JSON.stringify(errorDetails(deep)), /truncated: depth/);
    let hooks = 0;
    const proxy = new Proxy(
      {},
      {
        ownKeys() {
          hooks++;
          throw new Error('enumeration forbidden');
        },
        getOwnPropertyDescriptor() {
          hooks++;
          throw new Error('descriptor trap forbidden');
        },
        getPrototypeOf() {
          hooks++;
          throw new Error('prototype trap forbidden');
        },
        get() {
          hooks++;
          throw new Error('get trap forbidden');
        },
      },
    );
    assert.equal(errorDetails(proxy), '[proxy omitted]');
    const revoked = Proxy.revocable({}, {});
    revoked.revoke();
    assert.equal(errorDetails(revoked.proxy), '[proxy omitted]');
    const typed = new Uint8Array([1, 2, 3]);
    for (const key of ['length', 'constructor'])
      Object.defineProperty(typed, key, {
        get() {
          hooks++;
          throw new Error('user getter forbidden');
        },
      });
    assert.equal(errorDetails(typed).length, 3);
    assert.equal(errorDetails(typed)[1], 2);
    assert.equal(errorDetails(Buffer.from([4, 255]))[1], 255);
    assert.equal(errorDetails(new TypeError('native clue')).name, 'TypeError');
    assert.equal(errorDetails(new TypeError('native clue')).message, 'native clue');
    assert.equal(hooks, 0);

    const replacements = [];
    const allocations = [];
    const replace = String.prototype.replace;
    const from = Buffer.from;
    const replaceMock = t.mock.method(String.prototype, 'replace', function (...args) {
      replacements.push(this.length);
      return Reflect.apply(replace, this, args);
    });
    const fromMock = t.mock.method(Buffer, 'from', (...args) => {
      if (typeof args[0] === 'string') allocations.push(args[0].length);
      return Reflect.apply(from, Buffer, args);
    });
    try {
      assert.match(boundedText('a'.repeat(16384)), /truncated/);
      assert.equal(utf8Prefix('€'.repeat(4096), 7).toString(), '€€');
      const cutCredential = boundedText('https://username:' + 'p'.repeat(5000) + '@example.test');
      assert.doesNotMatch(cutCredential, /username|pppp/);
      assert.match(cutCredential, /redacted/);
      assert.doesNotMatch(
        errorDetails('https://username:' + '1'.repeat(2000) + '@example.test'),
        /username|1111/,
      );
      assert.doesNotMatch(
        errorDetails('https://' + 'u'.repeat(2000) + ':password@example.test'),
        /uuuu|password/,
      );
      assert.doesNotMatch(boundedText('https://username:1234', 16384, true), /username|1234/);
      assert.doesNotMatch(boundedText('x'.repeat(4095) + '😀z'), /\uFFFD/);
    } finally {
      replaceMock.mock.restore();
      fromMock.mock.restore();
    }
    assert.ok(Math.max(...replacements) <= 4096, 'Redaction must receive a bounded window');
    assert.ok(Math.max(...allocations) <= 8192, 'Encoding must receive only bounded prefixes');

    const collectEvents = async (events) => {
      let text = '';
      for await (const chunk of reporter(
        (async function* () {
          yield* events;
        })(),
      ))
        text += chunk;
      return text;
    };
    const zero = {
      tests: 0,
      passed: 0,
      failed: 0,
      cancelled: 0,
      skipped: 0,
      todo: 0,
      suites: 0,
      topLevel: 0,
    };
    const eventText = await collectEvents([
      { type: 'test:stdout', data: { file: 'f'.repeat(16384), message: 'm'.repeat(16384) } },
      { type: 'test:summary', data: { counts: zero, success: true, duration_ms: 0 } },
    ]);
    assert.match(eventText, /location truncated/);
    assert.ok(Buffer.byteLength(eventText) < 8192);
    const noString = {
      toString() {
        hooks++;
        throw new Error('coercion forbidden');
      },
    };
    const failureText = await collectEvents([
      {
        type: 'test:fail',
        data: {
          name: noString,
          file: noString,
          line: noString,
          column: noString,
          nesting: noString,
          details: { type: 'test', error: { message: 'safe clue' } },
        },
      },
      {
        type: 'test:summary',
        data: {
          counts: { ...zero, tests: 1, failed: 1, topLevel: 1 },
          success: false,
          duration_ms: 0,
        },
      },
    ]);
    assert.match(failureText, /safe clue/);
    assert.equal(hooks, 0);
  },
);

test(
  'runner diagnostics: deadline retains private prefix and separate pipe bytes',
  { timeout: 5000 },
  async (t) => {
    const directory = scratch();
    t.after(() => fs.rmSync(directory, { recursive: true }));
    const log = privateLog(directory, '1.log');
    let failure;
    try {
      await runProcess(
        process.execPath,
        [
          '-e',
          `process.stdout.write('stdout-prefix');process.stderr.write('stderr-prefix');setInterval(()=>{},1000);`,
        ],
        { cwd: directory, group: true, deadline: 200, onOutput: log.append },
      );
    } catch (error) {
      failure = error;
    } finally {
      log.close();
    }
    assert.equal(failure.result.reason, 'timeout');
    assert.equal(failure.result.signal, 'SIGKILL');
    assert.ok(failure.result.elapsedMs >= 200);
    assert.equal(failure.result.stdoutBytes, 13);
    assert.equal(failure.result.stderrBytes, 13);
    assert.equal(failure.result.retainedBytes, 26);
    assert.equal(
      fs.readFileSync(path.join(directory, 'logs/1.log'), 'utf8'),
      failure.result.output,
    );
    assert.equal(fs.statSync(path.join(directory, 'logs/1.log')).mode & 0o777, 0o600);
  },
);

test(
  'runner diagnostics: exact cap, crossing chunk and split UTF-8 stay bounded',
  { timeout: 5000 },
  async () => {
    const exact = await runProcess(process.execPath, ['-e', `process.stdout.write('exact');`], {
      maxBytes: 5,
    });
    assert.equal(exact.code, 0);
    assert.equal(exact.output, 'exact');
    assert.equal(exact.truncated, false);
    await assert.rejects(
      runProcess(
        process.execPath,
        ['-e', `process.stdout.write('€'.repeat(1000));setInterval(()=>{},1000);`],
        { group: true, maxBytes: 7, deadline: 1000 },
      ),
      (error) => {
        assert.equal(error.result.reason, 'cap');
        assert.equal(error.result.output, '€€');
        assert.equal(error.result.stdoutBytes, 3000);
        assert.equal(error.result.retainedBytes, 6);
        assert.equal(error.result.truncated, true);
        assert.ok(error.result.elapsedMs < 1000);
        return true;
      },
    );
    const split = await runProcess(
      process.execPath,
      [
        '-e',
        `process.stdout.write(Buffer.from([0xe2]));setTimeout(()=>process.stdout.write(Buffer.from([0x82,0xac,0x58])),20);`,
      ],
      { maxBytes: 4 },
    );
    assert.equal(split.code, 0);
    assert.equal(split.output, '€X');
    assert.equal(split.retainedBytes, 4);
    assert.equal(split.truncated, false);
    const cases = [
      { out: [255], err: [], cap: 10, decoded: 3, retained: 3, reason: 'complete' },
      { out: [], err: [255], cap: 3, decoded: 3, retained: 3, reason: 'complete' },
      { out: [0xe2, 0x82], err: [], cap: 10, decoded: 3, retained: 3, reason: 'complete' },
      { out: [0xf0, 0x9f], err: [255], cap: 10, decoded: 6, retained: 6, reason: 'complete' },
      { out: [255], err: [], cap: 1, decoded: 3, retained: 0, reason: 'display-cap' },
      { out: [255, 255, 255], err: [], cap: 5, decoded: 9, retained: 3, reason: 'display-cap' },
      { out: [0xe2, 0x82, 0xac], err: [], cap: 2, decoded: 3, retained: 0, reason: 'cap' },
      { out: [97, 98], err: [99, 100], cap: 3, decoded: 3, retained: 3, reason: 'cap' },
    ];
    for (const item of cases) {
      let result;
      try {
        result = await runProcess(
          process.execPath,
          [
            '-e',
            `process.stdout.write(Buffer.from(${JSON.stringify(item.out)}));process.stderr.write(Buffer.from(${JSON.stringify(item.err)}));`,
          ],
          { maxBytes: item.cap, group: true, deadline: 1000 },
        );
      } catch (error) {
        result = error.result;
      }
      assert.equal(result.reason, item.reason);
      assert.equal(result.stdoutBytes, item.out.length);
      assert.equal(result.stderrBytes, item.err.length);
      assert.equal(result.capturedRawBytes, Math.min(item.out.length + item.err.length, item.cap));
      assert.equal(result.decodedBytes, item.decoded);
      assert.equal(result.retainedBytes, item.retained);
      assert.equal(Buffer.byteLength(result.output), item.retained);
      assert.equal(result.truncated, item.reason !== 'complete');
      assert.equal(Buffer.from(result.output).toString('utf8'), result.output);
      assert.doesNotThrow(() =>
        validateStage({
          kind: 'unit-stage',
          event: 'end',
          phase: 'web:tests',
          ordinal: 1,
          totalElapsedMs: result.elapsedMs,
          ...processMetadata(result),
        }),
      );
    }
    await assert.rejects(
      runProcess(
        process.execPath,
        ['-e', `process.stdout.write(Buffer.from([0xe2]));setInterval(()=>{},1000);`],
        { maxBytes: 1, group: true, deadline: 200 },
      ),
      (error) => {
        assert.equal(
          error.result.reason,
          'timeout',
          'A terminal display overflow must not replace the first deadline failure',
        );
        assert.equal(error.result.decodedBytes, 3);
        assert.equal(error.result.retainedBytes, 0);
        return true;
      },
    );
    const bothSplit = await runProcess(
      process.execPath,
      [
        '-e',
        `process.stdout.write(Buffer.from([0xe2]));process.stderr.write(Buffer.from([0xf0,0x9f]));setTimeout(()=>{process.stdout.write(Buffer.from([0x82,0xac]));process.stderr.write(Buffer.from([0x92,0xa9]));},20);`,
      ],
      { maxBytes: 7 },
    );
    assert.equal(bothSplit.stdoutBytes, 3);
    assert.equal(bothSplit.stderrBytes, 4);
    assert.equal(bothSplit.capturedRawBytes, 7);
    assert.equal(bothSplit.decodedBytes, 7);
    assert.equal(bothSplit.retainedBytes, 7);
    assert.equal(bothSplit.truncated, false);
    assert.ok(bothSplit.output.includes('€') && bothSplit.output.includes('💩'));
    assert.doesNotMatch(bothSplit.output, /\uFFFD/);
  },
);

test(
  'runner diagnostics: exit and signal retain output and retire deadlines',
  { timeout: 5000 },
  async (t) => {
    const calls = [];
    const kill = process.kill;
    t.mock.method(process, 'kill', (...args) => {
      calls.push(args);
      return kill(...args);
    });
    const exited = await runProcess(
      process.execPath,
      ['-e', `process.stdout.write('exit-prefix',()=>process.exit(7));`],
      { group: true, deadline: 200 },
    );
    assert.equal(exited.code, 7);
    assert.equal(exited.signal, null);
    assert.equal(exited.reason, 'exit');
    assert.equal(exited.output, 'exit-prefix');
    const signalled = await runProcess(
      process.execPath,
      ['-e', `process.stderr.write('signal-prefix',()=>process.kill(process.pid,'SIGTERM'));`],
      { group: true, deadline: 200 },
    );
    assert.equal(signalled.code, null);
    assert.equal(signalled.signal, 'SIGTERM');
    assert.equal(signalled.reason, 'signal');
    assert.equal(signalled.output, 'signal-prefix');
    const completedCalls = calls.length;
    await new Promise((resolve) => setTimeout(resolve, 250));
    assert.equal(
      calls.length,
      completedCalls,
      'Completed commands must retire their deadline timer',
    );
  },
);

test(
  'runner diagnostics: normal completion cleans descendant work before settlement',
  { timeout: 5000 },
  async (t) => {
    const directory = scratch();
    t.after(() => fs.rmSync(directory, { recursive: true }));
    const marker = path.join(directory, 'orphan');
    const descendant = `require('node:fs').writeFileSync(${JSON.stringify(path.join(directory, 'started'))},'started');setTimeout(()=>require('node:fs').writeFileSync(${JSON.stringify(marker)},'bad'),300);setInterval(()=>{},1000);`;
    const result = await runProcess(
      process.execPath,
      [
        '-e',
        `const {spawn}=require('node:child_process');const fs=require('node:fs');const child=spawn(process.execPath,['-e',${JSON.stringify(descendant)}],{stdio:'ignore'});child.unref();const ready=setInterval(()=>{if(fs.existsSync(${JSON.stringify(path.join(directory, 'started'))})){clearInterval(ready);}},5);`,
      ],
      { cwd: directory, group: true, deadline: 1000 },
    );
    assert.equal(result.code, 0, result.output);
    assert.equal(fs.existsSync(path.join(directory, 'started')), true);
    await new Promise((resolve) => setTimeout(resolve, 400));
    assert.equal(fs.existsSync(marker), false);
  },
);

test(
  'runner diagnostics: outer kill preserves live prefix, stage and safe artifacts',
  { timeout: 10000 },
  async (t) => {
    const directory = scratch();
    t.after(() => fs.rmSync(directory, { recursive: true }));
    const helper = pathToFileURL(path.join(root, 'scripts/unit/diagnostics.mjs')).href;
    const processModule = pathToFileURL(path.join(root, 'scripts/unit/process.mjs')).href;
    write(
      directory,
      'scripts/unit/pipeline.mjs',
      `import fs from 'node:fs';import {privateLog} from ${JSON.stringify(helper)};import {runProcess} from ${JSON.stringify(processModule)};
    const work=fs.mkdtempSync('coverage/.unit-');fs.chmodSync(work,0o700);process.send({kind:'unit-scratch',name:work.split('/').at(-1)});
    ${fixtureTests('web')}
    const log=privateLog(work,'1.log');await runProcess(process.execPath,['-e',"process.stdout.write('live-private-prefix');setInterval(()=>{},1000);"],{deadline:110000,onOutput:log.append});`,
    );
    const result = await runUnits(directory, ['web'], { deadline: 300 });
    assert.equal(result.code, 1);
    assert.equal(result.failure.reason, 'absolute-timeout');
    assert.equal(result.failure.phase, 'web:tests');
    assert.ok(result.failure.stageElapsedMs > 0);
    const work = fs
      .readdirSync(path.join(directory, 'coverage'))
      .find((name) => /^\.unit-[a-zA-Z0-9]+$/.test(name));
    assert.equal(fs.statSync(path.join(directory, 'coverage', work)).mode & 0o777, 0o700);
    assert.equal(
      fs.readFileSync(path.join(directory, 'coverage', work, 'logs/1.log'), 'utf8'),
      'live-private-prefix',
    );
    packageArtifacts(directory);
    const artifact = JSON.parse(
      fs.readFileSync(path.join(directory, 'coverage/artifacts/failure.json')),
    );
    assert.deepEqual(artifact, result.failure);
    assert.doesNotMatch(JSON.stringify(artifact), /live-private-prefix|\.unit-|\/Users\/|\/tmp\//);
    write(directory, 'scripts/unit/pipeline.mjs', 'setInterval(()=>{},1000);');
    const unknown = await runUnits(directory, [], { deadline: 100 });
    assert.equal(unknown.failure.phase, 'startup');
    assert.equal(unknown.failure.ordinal, 0);
    write(
      directory,
      'scripts/unit/pipeline.mjs',
      `import {runProcess} from ${JSON.stringify(processModule)};import {processMetadata} from ${JSON.stringify(helper)};
      ${fixtureTests('web')}
      const result=await runProcess(process.execPath,['-e','process.stdout.write(Buffer.from([255]));'],{deadline:110000});
      end(processMetadata(result));
      process.stdout.write(Buffer.from([255]));process.exitCode=7;`,
    );
    const invalid = await runUnits(directory, ['web'], { deadline: 1000 });
    assert.equal(invalid.failure.reason, 'exit');
    assert.equal(
      invalid.failure.diagnostics.find((item) => item.phase === 'web:tests').decodedBytes,
      3,
    );
    assert.equal(invalid.failure.stdoutBytes, 1);
    assert.equal(invalid.failure.retainedBytes, 3);
    assert.equal(invalid.failure.truncated, false);
    packageArtifacts(directory);
    assert.deepEqual(
      JSON.parse(fs.readFileSync(path.join(directory, 'coverage/artifacts/failure.json'))),
      invalid.failure,
    );
  },
);

test(
  'runner diagnostics: failure metadata rejects extra keys, secrets and invalid scalars',
  { timeout: 5000 },
  async (t) => {
    const directory = scratch();
    t.after(() => fs.rmSync(directory, { recursive: true }));
    const processInfo = processMetadata({
      code: null,
      signal: 'SIGKILL',
      reason: 'timeout',
      elapsedMs: 100,
      deadlineMs: 100,
      maxBytes: 204800,
      stdoutBytes: 0,
      stderrBytes: 0,
      capturedRawBytes: 0,
      decodedBytes: 0,
      retainedBytes: 0,
      truncated: false,
    });
    const failure = {
      status: 'failed',
      phase: 'web:tests',
      diagnostics: [],
      ...processInfo,
      ordinal: 1,
      totalElapsedMs: 100,
      stageElapsedMs: 100,
      historyTruncated: false,
    };
    assert.deepEqual(validateFailure(failure), failure);
    for (const changed of [
      { ...failure, token: 'secret' },
      { ...failure, phase: '/Users/private' },
      { ...failure, elapsedMs: -1 },
      { ...failure, retainedBytes: 204801 },
      { ...failure, signal: 'secret' },
      { ...failure, truncated: true },
      { ...failure, capturedRawBytes: 1 },
      { ...failure, decodedBytes: 1 },
      { ...failure, stdoutBytes: Number.MAX_SAFE_INTEGER, stderrBytes: 1 },
      { ...failure, diagnostics: Array(65).fill({ phase: 'build', exit: 1 }) },
    ])
      assert.throws(() => validateFailure(changed), /schema|metadata/);
    const stage = {
      kind: 'unit-stage',
      event: 'start',
      phase: 'web:tests',
      ordinal: 1,
      totalElapsedMs: 10,
    };
    assert.deepEqual(validateStage(stage), stage);
    assert.throws(() => validateStage({ ...stage, output: 'secret' }), /schema/);
    const missing = { ...failure };
    delete missing.decodedBytes;
    assert.throws(() => validateFailure(missing), /schema/);
    const expanded = {
      ...processInfo,
      exit: 0,
      signal: null,
      reason: 'complete',
      stdoutBytes: 1,
      capturedRawBytes: 1,
      decodedBytes: 3,
      retainedBytes: 3,
    };
    assert.doesNotThrow(() => validateStage({ ...stage, event: 'end', ...expanded }));
    assert.throws(
      () => validateStage({ ...stage, event: 'end', ...expanded, decodedBytes: 0 }),
      /schema/,
    );
    write(directory, 'coverage/unit/failure.json', json(failure));
    packageArtifacts(directory);
    assert.deepEqual(
      JSON.parse(fs.readFileSync(path.join(directory, 'coverage/artifacts/failure.json'))),
      failure,
    );
    write(directory, 'coverage/unit/failure.json', 'x'.repeat(2 * 1024 * 1024 + 1));
    assert.throws(() => packageArtifacts(directory), /bound/);
  },
);

test(
  'mirror inventory rejects maintained config/shared escapes and permits scoped public contracts',
  { timeout: 10000 },
  async (t) => {
    const directory = scratch();
    t.after(() => fs.rmSync(directory, { recursive: true }));
    const original = path.join(directory, 'original');
    const mirror = path.join(directory, 'mirror');
    fs.mkdirSync(original);
    fs.mkdirSync(mirror);
    write(original, 'package.json', '{"type":"module"}\n');
    write(mirror, 'package.json', '{"type":"module"}\n');
    const inputs = [
      'apps/api/prisma.config.ts',
      'apps/web/next.config.ts',
      'packages/contracts/src/index.ts',
      'apps/web/src/lib/unimported.ts',
    ];
    for (const file of inputs) write(original, file, 'export const value = "original";\n');
    write(
      original,
      'packages/contracts/package.json',
      JSON.stringify({ name: '@rielia/contracts', type: 'module', exports: './dist/index.js' }),
    );
    write(
      original,
      'packages/contracts/dist/index.js',
      'export const value = "public-contract";\n',
    );
    write(mirror, 'apps/api/prisma.config.js', 'export const value = "mirror";\n');
    write(
      mirror,
      'scripts/unit/mirror-loader.mjs',
      fs.readFileSync(path.join(root, 'scripts/unit/mirror-loader.mjs')),
    );
    fs.mkdirSync(path.join(mirror, 'node_modules/@rielia'), { recursive: true });
    fs.symlinkSync(
      path.join(original, 'packages/contracts'),
      path.join(mirror, 'node_modules/@rielia/contracts'),
      'dir',
    );
    const configure = (scope) =>
      write(
        mirror,
        'scripts/unit/mirror-paths.json',
        json({ root: original, mirror, scope, inputs }),
      );
    const run = async (code) => {
      write(mirror, 'case.mjs', code);
      return runProcess(
        process.execPath,
        ['--import', './scripts/unit/mirror-loader.mjs', 'case.mjs'],
        {
          cwd: mirror,
          env: { PATH: process.env.PATH },
          deadline: 3000,
        },
      );
    };
    configure('web');
    for (const file of inputs) {
      const result = await run(
        `import ${JSON.stringify(pathToFileURL(path.join(original, file)).href)};`,
      );
      assert.equal(result.code, 1, file);
      assert.match(result.output, /escaped the instrumented mirror/);
    }
    const compiled = await run(
      'import {value} from "./apps/api/prisma.config.ts"; console.log(value);',
    );
    assert.equal(compiled.code, 0, compiled.output);
    assert.match(compiled.output, /mirror/);
    const publicContract = await run(
      'import {value} from "@rielia/contracts"; console.log(value);',
    );
    assert.equal(publicContract.code, 0, publicContract.output);
    assert.match(publicContract.output, /public-contract/);
    configure('contracts');
    const sharedEscape = await run('import "@rielia/contracts";');
    assert.equal(sharedEscape.code, 1);
    assert.match(sharedEscape.output, /Shared source escaped instrumented mirror/);
    write(
      original,
      'packages/contracts/node_modules/declared-dependency/package.json',
      '{"type":"module","exports":"./index.js"}\n',
    );
    write(
      original,
      'packages/contracts/node_modules/declared-dependency/index.js',
      'export const value = "declared-dependency";\n',
    );
    write(
      mirror,
      'packages/contracts/dist/index.js',
      'export {value} from "declared-dependency";\n',
    );
    const missingDependency = await run('import "./packages/contracts/dist/index.js";');
    assert.equal(missingDependency.code, 1);
    assert.match(missingDependency.output, /ERR_MODULE_NOT_FOUND/);
    fs.symlinkSync(
      path.join(original, 'packages/contracts/node_modules'),
      path.join(mirror, 'packages/contracts/node_modules'),
      'dir',
    );
    const declaredDependency = await run(
      'import {value} from "./packages/contracts/dist/index.js"; console.log(value);',
    );
    assert.equal(declaredDependency.code, 0, declaredDependency.output);
    assert.match(declaredDependency.output, /declared-dependency/);
    const stillIsolated = await run('import "@rielia/contracts";');
    assert.equal(stillIsolated.code, 1);
    assert.match(stillIsolated.output, /Shared source escaped instrumented mirror/);
  },
);

test(
  'artifact allowlist rejects source content, absolute paths and size overruns',
  { timeout: 5000 },
  (t) => {
    const dir = scratch();
    t.after(() => fs.rmSync(dir, { recursive: true }));
    for (const file of ['summary.json', 'manifest.json', 'coverage-final.json', 'lcov.info'])
      write(dir, `coverage/unit/api/${file}`, '{}');
    write(dir, 'coverage/unit/status.json', json({ api: 'complete' }));
    assert.equal(packageArtifacts(dir).api, 'complete');
    for (const body of [
      '{"sourcesContent":["private"]}',
      'SF:/Users/fixture/source.ts',
      'x'.repeat(2 * 1024 * 1024 + 1),
    ]) {
      write(dir, 'coverage/unit/api/coverage-final.json', body);
      assert.throws(() => packageArtifacts(dir), /artifact|Artifact/);
    }
  },
);

test(
  'new run clears old reports before any child runs; partial output cannot become complete',
  { timeout: 5000 },
  (t) => {
    const dir = scratch();
    t.after(() => fs.rmSync(dir, { recursive: true }));
    for (const file of ['summary.json', 'manifest.json', 'coverage-final.json', 'lcov.info'])
      write(dir, `coverage/unit/api/${file}`, '{}');
    write(dir, 'coverage/unit/status.json', json({ api: 'complete' }));
    freshOutput(dir, 'unit');
    assert.equal(fs.existsSync(path.join(dir, 'coverage/unit/api')), false);
    for (const file of ['summary.json', 'manifest.json', 'coverage-final.json', 'lcov.info'])
      write(dir, `coverage/unit/api/${file}`, '{}');
    write(
      dir,
      'coverage/unit/failure.json',
      json({
        status: 'failed',
        phase: 'api:tests',
        diagnostics: [{ phase: 'api:tests', exit: 1 }],
      }),
    );
    assert.equal(packageArtifacts(dir).api, 'missing or partial');
  },
);

test(
  'artifact roots/parents cannot be symlinks and failure diagnostics obey schema and bounds',
  { timeout: 5000 },
  (t) => {
    const dir = scratch();
    const external = scratch();
    t.after(() => {
      fs.rmSync(dir, { recursive: true });
      fs.rmSync(external, { recursive: true });
    });
    fs.symlinkSync(external, path.join(dir, 'coverage'));
    assert.throws(() => packageArtifacts(dir), /Unsafe coverage/);
    assert.deepEqual(fs.readdirSync(external), []);
    fs.unlinkSync(path.join(dir, 'coverage'));
    write(
      dir,
      'coverage/unit/failure.json',
      json({
        status: 'failed',
        phase: 'api:tests',
        diagnostics: Array(70).fill({ phase: 'api:tests', exit: 1 }),
      }),
    );
    assert.throws(() => packageArtifacts(dir), /schema/);
    write(
      dir,
      'coverage/unit/failure.json',
      json({
        status: 'failed',
        phase: 'api:tests',
        diagnostics: [{ phase: '/Users/private', exit: 1 }],
      }),
    );
    assert.throws(() => packageArtifacts(dir), /schema/);
  },
);
