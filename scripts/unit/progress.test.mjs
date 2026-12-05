import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { syncBuiltinESMExports } from 'node:module';
import { Buffer } from 'node:buffer';
import { limits, scopes, webSuites } from './config.mjs';
import {
  parentProgress,
  reporterProgress,
  progressFiles,
  parseProgress,
  validateProgress,
} from './progress.mjs';
import reporter from './reporter.mjs';
import { runUnits } from './run.mjs';
import { write } from './files.mjs';
import { packageArtifacts } from './artifacts.mjs';
import { validateFailure } from './diagnostics.mjs';
import { fixtureImports, fixtureTests, reporterPath } from './watchdog-fixtures.mjs';

function setup(t, selected = ['prototype']) {
  const directory = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'rielia-progress-')));
  fs.chmodSync(directory, 0o700);
  const parent = parentProgress(directory, selected, false);
  t.after(() => {
    parent.close();
    fs.rmSync(directory, { recursive: true, force: true });
  });
  return { directory, parent, file: path.join(directory, `${selected[0]}.json`) };
}

test('bounded file progress stores indexes/counts and final summaries without titles or event payloads', (t) => {
  const { directory, parent, file } = setup(t);
  assert.equal(parent.read('prototype').reason, 'not-observed');
  const progress = reporterProgress(directory, 'prototype');
  t.after(() => progress.close());
  const name = `/private/fixture/${progressFiles('prototype')[0]}`;
  progress.observe('test:enqueue', name, false);
  assert.equal(parent.read('prototype').status, 'unavailable', 'Enqueue is not execution');
  progress.observe('test:dequeue', name, false);
  progress.observe('test:pass', name, false);
  progress.observe('test:pass', name, true);
  let snapshot = parent.read('prototype');
  assert.equal(snapshot.fileIndex, 1);
  assert.equal(snapshot.fileCount, 1);
  assert.equal(snapshot.fileState, 'running');
  assert.equal(snapshot.completedTests, 1);
  progress.observe('test:summary', name, false, 12.2);
  progress.observe('test:summary', name, false, 12.2);
  progress.finish(true);
  snapshot = parent.read('prototype');
  assert.equal(snapshot.status, 'complete');
  assert.equal(snapshot.completedFiles, 1);
  assert.equal(snapshot.fileDurationMs, 13);
  assert.equal(snapshot.completedTests, 1);
  assert.ok(fs.statSync(file).size <= 512);
  assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /private|fixture|task-prototype|\.mjs/);
  assert.equal(fs.statSync(file).mode & 0o777, 0o600);
});

test('progress bounds precede parsing and reject malformed, extra, forged and accessor/proxy scalars', (t) => {
  const { directory, parent, file } = setup(t);
  const progress = reporterProgress(directory, 'prototype');
  progress.observe('test:dequeue', '/fixture/scripts/task-prototype.test.mjs', false);
  progress.close();
  const valid = parent.read('prototype');
  for (const changed of [
    { ...valid, assertion: 'secret' },
    { ...valid, fileIndex: 2 },
    { ...valid, fileCount: 2 },
    { ...valid, scope: 'web' },
    { ...valid, completedTests: Infinity },
    { ...valid, reporterElapsedMs: 480001 },
    { ...valid, status: 'complete' },
    { ...valid, completedFiles: -1 },
  ]) {
    fs.writeFileSync(file, JSON.stringify(changed));
    assert.equal(parent.read('prototype').status, 'unavailable');
  }
  for (const text of ['{', '[]', 'null', '"secret"', 'x'.repeat(513), '😀'.repeat(200)]) {
    assert.throws(() => parseProgress(text));
    fs.writeFileSync(file, text);
    assert.equal(parent.read('prototype').status, 'unavailable');
  }
  let calls = 0;
  const getter = { ...valid };
  Object.defineProperty(getter, 'status', {
    get() {
      calls++;
      throw new Error('secret');
    },
    enumerable: true,
  });
  assert.throws(() => validateProgress(getter), /accessor/);
  const proxy = Proxy.revocable({}, {});
  proxy.revoke();
  assert.throws(() => validateProgress(proxy.proxy), /schema/);
  assert.equal(calls, 0);
  assert.throws(() => reporterProgress(directory, '../../escape'));
});

test('progress refuses replaced files, hardlinks, FIFOs and symlink directories without following paths', (t) => {
  for (const mode of ['symlink', 'replacement', 'hardlink', 'directory', 'fifo']) {
    const { directory, parent, file } = setup(t);
    const external = path.join(directory, 'untouched');
    fs.writeFileSync(external, 'private', { mode: 0o600 });
    if (mode === 'hardlink') fs.linkSync(file, path.join(directory, 'alias'));
    else if (mode === 'directory') {
      const moved = `${directory}-moved`;
      fs.renameSync(directory, moved);
      fs.symlinkSync(moved, directory);
    } else {
      fs.unlinkSync(file);
      if (mode === 'fifo') assert.equal(spawnSync('mkfifo', [file]).status, 0);
      else if (mode === 'symlink') fs.symlinkSync(external, file);
      else fs.writeFileSync(file, '{}', { mode: 0o600 });
    }
    assert.equal(parent.read('prototype').reason, 'unsafe');
    if (mode !== 'replacement') assert.throws(() => reporterProgress(directory, 'prototype'));
    assert.equal(fs.readFileSync(external, 'utf8'), 'private');
    if (mode === 'directory') {
      fs.unlinkSync(directory);
      fs.renameSync(`${directory}-moved`, directory);
    }
  }
});

test(
  'outer timeout retains useful scalar file progress in packaged metadata after killing a real reporter',
  { timeout: 5000 },
  async (t) => {
    const directory = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), 'rielia-progress-kill-')),
    );
    t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
    write(
      directory,
      'scripts/task-prototype.test.mjs',
      `import {test} from 'node:test';test('private passing title',()=>{});test('private hanging title',()=>new Promise(()=>{setInterval(()=>{},1000);}));`,
    );
    write(
      directory,
      'scripts/unit/pipeline.mjs',
      `${fixtureImports()}${fixtureTests('prototype')}
    const env={PATH:process.env.PATH,RIELIA_UNIT_PROGRESS_DIRECTORY:process.env.RIELIA_UNIT_PROGRESS_DIRECTORY,RIELIA_UNIT_PROGRESS_SCOPE:'prototype'};
    const work=fs.mkdtempSync('coverage/.unit-');fs.chmodSync(work,0o700);process.send({kind:'unit-scratch',name:path.basename(work)});const log=privateLog(work,'1.log');
    await runProcess(process.execPath,['--test','--test-concurrency=1','--test-timeout=5000',${JSON.stringify(`--test-reporter=${reporterPath}`)},'scripts/task-prototype.test.mjs'],{env,deadline:110000,onOutput:log.append});`,
    );
    const result = await runUnits(directory, ['prototype'], { deadline: 700 });
    assert.equal(result.failure.reason, 'absolute-timeout');
    assert.equal(result.failure.progress.status, 'partial');
    assert.equal(result.failure.progress.fileIndex, 1);
    assert.equal(result.failure.progress.fileCount, 1);
    assert.equal(result.failure.progress.completedFiles, 0);
    assert.equal(result.failure.progress.completedTests, 1);
    assert.equal(result.failure.progress.fileState, 'running');
    t.diagnostic(JSON.stringify({ witness: 'outer-progress', failure: result.failure }));
    assert.ok(result.failure.progress.reporterElapsedMs < result.failure.watchdog.scopeElapsedMs);
    packageArtifacts(directory);
    const artifact = JSON.parse(
      fs.readFileSync(path.join(directory, 'coverage/artifacts/failure.json')),
    );
    assert.deepEqual(artifact, result.failure);
    assert.doesNotMatch(
      JSON.stringify(artifact),
      /private passing|private hanging|\.unit-|\.mjs|\/tmp\//,
    );
    assert.throws(() =>
      validateFailure({ ...artifact, progress: { ...artifact.progress, raw: 'secret' } }),
    );
    assert.throws(() =>
      validateFailure({ ...artifact, progress: { ...artifact.progress, scope: 'api' } }),
    );
  },
);

test('reporter progress ignores unknown and oversized identities and preserves compact standalone output', async (t) => {
  const { directory, parent } = setup(t);
  const progress = reporterProgress(directory, 'prototype');
  progress.observe('test:dequeue', 'x'.repeat(1000000), false);
  progress.observe('test:dequeue', '/private/unknown.test.mjs', false);
  progress.observe('test:summary', '/fixture/scripts/task-prototype.test.mjs', false, Infinity);
  assert.equal(parent.read('prototype').status, 'unavailable');
  progress.close();
  async function* source() {
    yield { type: 'test:pass', data: { name: 'private title', details: { type: 'test' } } };
    yield {
      type: 'test:summary',
      data: {
        success: true,
        duration_ms: 1,
        counts: {
          tests: 1,
          passed: 1,
          failed: 0,
          cancelled: 0,
          skipped: 0,
          todo: 0,
          suites: 0,
          topLevel: 1,
        },
      },
    };
  }
  let output = '';
  for await (const chunk of reporter(source())) output += chunk;
  assert.equal(output, '# tests 1\n# pass 1\n# fail 0\n# cancelled 0\n# skipped 0\n# todo 0\n');
});

test('review1 unregistered scope returns a fixed unavailable sentinel without filesystem or user code', (t) => {
  const { parent } = setup(t);
  let userCode = 0;
  let filesystem = 0;
  const trap = () => {
    userCode++;
    throw new Error('untrusted scope inspected');
  };
  const object = Object.create(null, {
    scope: { get: trap },
    toString: { get: trap },
    [Symbol.toPrimitive]: { get: trap },
  });
  const proxy = new Proxy(
    {},
    { get: trap, ownKeys: trap, getOwnPropertyDescriptor: trap, getPrototypeOf: trap },
  );
  const revoked = Proxy.revocable({}, {});
  revoked.revoke();
  const inputs = [
    'web',
    'api',
    'contracts',
    '/private/unknown',
    'x'.repeat(1000000),
    undefined,
    null,
    1,
    Symbol('scope'),
    () => {},
    object,
    proxy,
    revoked.proxy,
    new String('prototype'),
  ];
  try {
    for (const name of [
      'lstatSync',
      'readdirSync',
      'realpathSync',
      'fstatSync',
      'readSync',
      'openSync',
    ])
      t.mock.method(fs, name, () => {
        filesystem++;
        throw new Error('Unregistered scope touched filesystem');
      });
    // tree() imports named fs bindings; synchronize those as well as the default export.
    syncBuiltinESMExports();
    for (const input of inputs) {
      const result = parent.read(input);
      assert.deepEqual(result, { status: 'unavailable', scope: 'unknown', reason: 'not-selected' });
      assert.ok(!Object.hasOwn(result, 'fileCount'), 'Unknown inventory must not be invented');
      assert.deepEqual(parseProgress(JSON.stringify(result)), result);
    }
    assert.equal(filesystem, 0);
    assert.equal(userCode, 0);
  } finally {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  }
  assert.deepEqual(parent.read('prototype'), {
    status: 'unavailable',
    scope: 'prototype',
    fileCount: 1,
    reason: 'not-observed',
  });
});

async function boundedInventory(t) {
  const directory = fs.realpathSync(
    fs.mkdtempSync(path.join(os.tmpdir(), 'rielia-progress-limit-')),
  );
  fs.chmodSync(directory, 0o700);
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const source = fs.readFileSync(new URL('./progress.mjs', import.meta.url), 'utf8');
  const imports = [
    [
      "from './config.mjs'",
      `from ${JSON.stringify(new URL('./config.mjs', import.meta.url).href)}`,
    ],
    ["from './files.mjs'", "from './finite-tree.mjs'"],
  ];
  let isolated = source;
  for (const [original, replacement] of imports) {
    assert.equal(
      isolated.split(original).length,
      2,
      'Bounded fixture must replace exactly one maintained import',
    );
    isolated = isolated.replace(original, replacement);
  }
  fs.writeFileSync(path.join(directory, 'progress.mjs'), isolated);
  fs.writeFileSync(
    path.join(directory, 'finite-tree.mjs'),
    `import {limits} from ${JSON.stringify(new URL('./config.mjs', import.meta.url).href)};export function tree(root,directory){return Array.from({length:limits.files},(_,index)=>directory+'/boundary-'+index+'.test.mjs');}`,
  );
  return { directory, progress: await import(pathToFileURL(path.join(directory, 'progress.mjs'))) };
}

function failureWithProgress(progress) {
  const phase = `${progress.scope}:tests`;
  return {
    status: 'failed',
    phase,
    diagnostics: [],
    exit: null,
    signal: 'SIGKILL',
    reason: 'absolute-timeout',
    elapsedMs: 120000,
    deadlineMs: 120000,
    maxBytes: 204800,
    stdoutBytes: 0,
    stderrBytes: 0,
    capturedRawBytes: 0,
    decodedBytes: 0,
    retainedBytes: 0,
    truncated: false,
    ordinal: 1,
    totalElapsedMs: 120000,
    stageElapsedMs: 120000,
    historyTruncated: false,
    watchdog: {
      activeScope: progress.scope,
      activeScopeIndex: 1,
      selectedScopes: [progress.scope],
      selectedScopeCount: 1,
      scopeLimitMs: 120000,
      scopeElapsedMs: 120000,
      absoluteLimitMs: 120000,
      absoluteElapsedMs: 120000,
    },
    progress,
    firstFailure: { origin: 'absolute', phase, ordinal: 1, reason: 'absolute-timeout' },
  };
}

test('review2 path-bearing progress is rejected before failure packaging', (t) => {
  const { directory, parent, file } = setup(t);
  const progress = reporterProgress(directory, 'prototype');
  t.after(() => progress.close());
  progress.observe('test:dequeue', '/fixture/scripts/task-prototype.test.mjs', false);
  const valid = parent.read('prototype');
  assert.equal(valid.status, 'partial');
  assert.deepEqual(parseProgress(JSON.stringify(valid)), valid);
  const failure = failureWithProgress(valid);
  write(directory, 'coverage/unit/failure.json', JSON.stringify(failure));
  packageArtifacts(directory);
  const output = path.join(directory, 'coverage/artifacts/failure.json');
  assert.deepEqual(JSON.parse(fs.readFileSync(output)), failure);

  // This raw, path-bearing snapshot must fail the schema before any publication.
  const malformed = { ...valid, file: '/private/fixture/boundary-case.test.mjs' };
  const text = JSON.stringify(malformed);
  assert.ok(Buffer.byteLength(text) <= 512, 'Exercise schema rejection within the byte bound');
  assert.throws(() => parseProgress(text), /progress schema/);
  fs.writeFileSync(file, text);
  assert.deepEqual(parent.read('prototype'), {
    status: 'unavailable',
    scope: 'prototype',
    fileCount: 1,
    reason: 'invalid',
  });
  const rejected = failureWithProgress(malformed);
  assert.throws(() => validateFailure(rejected), /progress schema/);
  write(directory, 'coverage/unit/failure.json', JSON.stringify(rejected));
  assert.throws(() => packageArtifacts(directory), /progress schema/);
  assert.equal(fs.existsSync(output), false, 'Malformed evidence must not be published');

  fs.writeFileSync(file, JSON.stringify(valid));
  assert.deepEqual(parent.read('prototype'), valid);
  write(directory, 'coverage/unit/failure.json', JSON.stringify(failure));
  packageArtifacts(directory);
  assert.deepEqual(JSON.parse(fs.readFileSync(output)), failure);
});

for (const scope of scopes) {
  test(
    `review1 ${scope} inventory ceiling supports tree maximum plus maintained fixed entries`,
    { timeout: 5000 },
    async (t) => {
      const { directory, progress } = await boundedInventory(t);
      const files = progress.progressFiles(scope);
      const maximum =
        scope === 'web'
          ? limits.files + webSuites.length
          : scope === 'api'
            ? limits.files + 1
            : scope === 'prototype'
              ? 1
              : limits.files;
      assert.equal(files.length, maximum);
      if (scope === 'web') assert.deepEqual(files.slice(0, webSuites.length), webSuites);
      if (scope === 'api')
        assert.equal(files.at(-1), 'apps/api/test/unit/compiler-metadata.test.mjs');
      const parent = progress.parentProgress(directory, [scope], false);
      const reporter = progress.reporterProgress(directory, scope);
      t.after(() => {
        reporter.close();
        parent.close();
      });
      reporter.observe('test:dequeue', `/fixture/${files.at(-1)}`, false);
      const snapshot = parent.read(scope);
      assert.equal(snapshot.status, 'partial');
      assert.equal(snapshot.fileCount, maximum);
      assert.equal(snapshot.fileIndex, maximum);
      assert.equal(
        snapshot.completedFiles,
        0,
        'No test files were executed by the finite inventory fixture',
      );
      assert.ok(fs.statSync(path.join(directory, `${scope}.json`)).size <= 512);
      assert.deepEqual(parseProgress(JSON.stringify(snapshot)), snapshot);
      assert.throws(
        () => validateProgress({ ...snapshot, fileCount: maximum + 1, fileIndex: maximum + 1 }),
        /inventory/,
      );
      write(directory, 'coverage/unit/failure.json', JSON.stringify(failureWithProgress(snapshot)));
      packageArtifacts(directory);
      const packaged = JSON.parse(
        fs.readFileSync(path.join(directory, 'coverage/artifacts/failure.json')),
      );
      assert.deepEqual(packaged.progress, snapshot);
      assert.equal(packaged.firstFailure.reason, 'absolute-timeout');
    },
  );
}

test('review1 unknown sentinel has an exact bounded schema and cannot replace selected-scope failure evidence', (t) => {
  const { directory, parent } = setup(t);
  const unknown = { status: 'unavailable', scope: 'unknown', reason: 'not-selected' };
  assert.deepEqual(validateProgress(unknown), unknown);
  assert.ok(JSON.stringify(unknown).length < 128);
  for (const changed of [
    { ...unknown, fileCount: 0 },
    { ...unknown, fileCount: 1 },
    { ...unknown, scope: '/private/untrusted' },
    { ...unknown, scope: 'web' },
    { ...unknown, reason: 'unsafe' },
    { ...unknown, status: 'partial' },
    { ...unknown, message: 'untrusted' },
  ])
    assert.throws(() => validateProgress(changed), /schema|inventory|reason/);
  const selected = parent.read('prototype');
  const failure = failureWithProgress(selected);
  write(directory, 'coverage/unit/failure.json', JSON.stringify(failure));
  packageArtifacts(directory);
  assert.deepEqual(
    JSON.parse(fs.readFileSync(path.join(directory, 'coverage/artifacts/failure.json'))),
    failure,
  );
  const mismatched = { ...failure, progress: unknown };
  assert.throws(() => validateFailure(mismatched), /progress scope/);
  write(directory, 'coverage/unit/failure.json', JSON.stringify(mismatched));
  assert.throws(() => packageArtifacts(directory), /progress scope/);
});
