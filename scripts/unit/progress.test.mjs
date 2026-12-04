import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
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
