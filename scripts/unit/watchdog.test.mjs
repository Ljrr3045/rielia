import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scopeWatchdog } from './watchdog.mjs';
import { runUnits } from './run.mjs';
import { runProcess } from './process.mjs';
import { write } from './files.mjs';
import { packageArtifacts } from './artifacts.mjs';
import { validateFailure } from './diagnostics.mjs';
import {
  metadata,
  stageDriver,
  fixturePrelude,
  fixtureTests,
  fixtureImports,
} from './watchdog-fixtures.mjs';

function clock(selected = ['api', 'web'], options = {}) {
  let time = 0;
  const policy = scopeWatchdog(selected, { scopeMs: 100, now: () => time, ...options });
  const driver = stageDriver(policy);
  return {
    policy,
    driver,
    at(value) {
      time = value;
    },
  };
}

test('scope policy charges startup and prior-scope consumption never steals the next scope budget', () => {
  const { policy, driver, at } = clock();
  at(25);
  driver.phase('build');
  driver.command('build');
  at(80);
  driver.scope('api');
  assert.equal(policy.snapshot().scopeElapsedMs, 80);
  driver.phase('web:prepare');
  assert.equal(policy.snapshot().scopeElapsedMs, 0);
  at(179);
  assert.equal(policy.check(), undefined);
  assert.equal(policy.snapshot().absoluteElapsedMs, 179);
  at(180);
  assert.equal(policy.check(), 'scope-timeout');
  at(1000);
  assert.equal(
    policy.check(),
    'scope-timeout',
    'A delayed callback retains the earlier binding deadline',
  );
  const single = clock(['web']);
  single.at(99);
  assert.equal(single.policy.check(), undefined);
  single.at(100);
  assert.equal(single.policy.check(), 'absolute-timeout');
  assert.equal(single.policy.absoluteMs, 100);
});

test('scope policy accepts ordered history once and rejects repeated, skipped, backward and forged transitions', () => {
  for (const bad of [
    { event: 'phase', phase: 'web:prepare', ordinal: 0 },
    { event: 'phase', phase: 'api:tests', ordinal: 0 },
    { event: 'heartbeat', phase: 'build', ordinal: 0 },
    { event: 'phase', phase: 'build', ordinal: 0, budgetMs: 999999 },
    { event: 'start', phase: 'build', ordinal: 0 },
  ]) {
    const { policy, at } = clock();
    at(90);
    assert.throws(() => policy.receive({ kind: 'unit-stage', totalElapsedMs: 0, ...bad }));
    assert.equal(policy.snapshot().scopeElapsedMs, 90);
    at(100);
    assert.equal(policy.check(), 'scope-timeout');
  }
  const { policy, driver, at } = clock();
  driver.phase('build');
  assert.throws(() => driver.phase('api:prepare'), /missing completed/);
  driver.command('build');
  driver.scope('api');
  at(50);
  driver.phase('web:prepare');
  const budget = policy.snapshot();
  for (const phase of ['web:prepare', 'api:prepare', 'artifacts', 'web:tests'])
    assert.throws(
      () =>
        policy.receive({
          kind: 'unit-stage',
          event: 'phase',
          phase,
          ordinal: 3,
          totalElapsedMs: 0,
        }),
      /Unordered/,
    );
  assert.deepEqual(policy.snapshot(), budget);
  assert.throws(
    () =>
      policy.receive({
        kind: 'unit-stage',
        event: 'start',
        phase: 'web:prepare',
        ordinal: 4,
        totalElapsedMs: -1,
      }),
    /schema/,
  );
});

test('scope policy enforces command pairing, success and monotonic stages before boundaries', () => {
  const { policy, driver } = clock();
  driver.phase('build');
  driver.start('build');
  assert.throws(() => driver.phase('api:prepare'), /Unordered/);
  assert.throws(() => driver.start('build'), /Unordered/);
  assert.throws(
    () =>
      policy.receive({
        kind: 'unit-stage',
        event: 'end',
        phase: 'build',
        ordinal: 1,
        totalElapsedMs: 0,
        ...metadata,
        deadlineMs: 480000,
      }),
    /schema/,
  );
  // The failed duplicate start cannot change the maintained command ordinal.
  policy.receive({
    kind: 'unit-stage',
    event: 'end',
    phase: 'build',
    ordinal: 1,
    totalElapsedMs: 10,
    ...metadata,
  });
  assert.throws(() => driver.phase('api:prepare'), /Nonmonotonic/);
  const failed = clock();
  failed.driver.phase('build');
  failed.driver.start('build');
  failed.driver.end('build', { exit: null, signal: 'SIGKILL', reason: 'timeout' });
  assert.equal(failed.policy.firstFailure.reason, 'timeout');
  assert.throws(() => failed.driver.phase('api:prepare'), /failed command/);
});

test('scope policy never renews finalization or the absolute ceiling for valid progress', () => {
  const { policy, driver, at } = clock(['api', 'web'], { absoluteMs: 150 });
  driver.phase('build');
  driver.command('build');
  at(90);
  driver.scope('api');
  driver.phase('web:prepare');
  driver.phase('web:instrument');
  driver.command('web:instrument');
  driver.phase('web:tests');
  driver.command('web:tests');
  driver.phase('web:report');
  at(140);
  driver.phase('artifacts');
  assert.equal(policy.complete, true);
  assert.equal(policy.snapshot().scopeElapsedMs, 50);
  at(150);
  assert.equal(policy.check(), 'absolute-timeout');
  assert.equal(driver.phase('artifacts'), false, 'Even an overdue message cannot rearm a budget');
  assert.throws(() => scopeWatchdog(['web', 'api']));
  assert.throws(() => scopeWatchdog(['api'], { scopeMs: 120001 }));
});

function scratch(t) {
  const directory = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'rielia-watchdog-')));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  return directory;
}

test(
  'real two-scope pipeline gets separate bounded allowances and requires complete history',
  { timeout: 5000 },
  async (t) => {
    const directory = scratch(t);
    const scope = (name) =>
      `setPhase('${name}:prepare');await new Promise(r=>setTimeout(r,350));setPhase('${name}:instrument');start();end();setPhase('${name}:tests');start();end();setPhase('${name}:report');`;
    write(
      directory,
      'scripts/unit/pipeline.mjs',
      `${fixturePrelude()}${scope('api')}${scope('web')}setPhase('artifacts');`,
    );
    const result = await runUnits(directory, ['api', 'web'], { deadline: 600 });
    assert.equal(result.code, 0);
    assert.equal(result.result.deadlineMs, 1200);
    assert.ok(result.result.elapsedMs > 600 && result.result.elapsedMs < 1200);
    write(directory, 'scripts/unit/pipeline.mjs', 'process.exit(0);');
    const incomplete = await runUnits(directory, ['api'], { deadline: 600 });
    assert.equal(incomplete.failure.reason, 'protocol');
  },
);

test(
  'scope, absolute and child hangs clean descendants and package truthful first-failure budgets',
  { timeout: 10000 },
  async (t) => {
    for (const mode of ['scope', 'absolute', 'child']) {
      const directory = scratch(t);
      const marker = path.join(directory, 'escaped');
      const ready = path.join(directory, 'started');
      const descendant = `require('node:fs').writeFileSync(${JSON.stringify(ready)},'ready');setTimeout(()=>require('node:fs').writeFileSync(${JSON.stringify(marker)},'bad'),700);setInterval(()=>{},1000);`;
      const child = `require('node:child_process').spawn(process.execPath,['-e',${JSON.stringify(descendant)}],{stdio:'ignore'});process.stdout.write('private-prefix');setInterval(()=>{},1000);`;
      write(
        directory,
        'scripts/unit/pipeline.mjs',
        `${fixtureImports()}${fixtureTests('api')}
      const work=fs.mkdtempSync('coverage/.unit-');fs.chmodSync(work,0o700);process.send({kind:'unit-scratch',name:path.basename(work)});const log=privateLog(work,'1.log');
      try {const result=await runProcess(process.execPath,['-e',${JSON.stringify(child)}],{deadline:${mode === 'child' ? 200 : 110000},onOutput:log.append});end(processMetadata(result));}
      catch(error){end(processMetadata(error.result));process.exitCode=1;}finally{log.close();}`,
      );
      const result = await runUnits(directory, ['api', 'web'], {
        deadline: mode === 'scope' ? 400 : 1200,
        absoluteDeadline: mode === 'absolute' ? 400 : undefined,
      });
      assert.equal(result.code, 1);
      assert.equal(result.failure.firstFailure.origin, mode);
      assert.equal(
        result.failure.firstFailure.reason,
        mode === 'child' ? 'timeout' : `${mode}-timeout`,
      );
      assert.equal(result.failure.reason, mode === 'child' ? 'exit' : `${mode}-timeout`);
      assert.equal(result.failure.watchdog.activeScope, 'api');
      assert.equal(
        result.failure.deadlineMs,
        mode === 'absolute' ? 400 : mode === 'scope' ? 800 : 2400,
      );
      assert.equal(result.failure.progress.status, 'unavailable');
      t.diagnostic(JSON.stringify({ witness: mode, failure: result.failure }));
      assert.equal(fs.existsSync(ready), true, 'Descendant really ran');
      packageArtifacts(directory);
      assert.deepEqual(
        JSON.parse(fs.readFileSync(path.join(directory, 'coverage/artifacts/failure.json'))),
        result.failure,
      );
      assert.doesNotMatch(JSON.stringify(result.failure), /private-prefix|\.unit-|escaped|started/);
      await runProcess(process.execPath, ['-e', 'setTimeout(()=>{},800)'], { deadline: 2000 });
      assert.equal(fs.existsSync(marker), false);
      assert.throws(() => validateFailure({ ...result.failure, deadlineMs: 120000 }), /watchdog/);
    }
  },
);

test(
  'first process failure wins when scope timeout cleanup also expands invalid UTF-8',
  { timeout: 3000 },
  async () => {
    const policy = scopeWatchdog(['api', 'web'], { scopeMs: 150 });
    await assert.rejects(
      runProcess(
        process.execPath,
        ['-e', 'process.stdout.write(Buffer.from([0xe2]));setInterval(()=>{},1000);'],
        { group: true, watchdog: policy, deadline: policy.absoluteMs, maxBytes: 1 },
      ),
      (error) => {
        assert.equal(error.result.reason, 'scope-timeout');
        assert.equal(error.result.decodedBytes, 3);
        assert.equal(error.result.retainedBytes, 0);
        return true;
      },
    );
    const capPolicy = scopeWatchdog(['api', 'web'], { scopeMs: 500 });
    await assert.rejects(
      runProcess(
        process.execPath,
        ['-e', 'process.stdout.write("long");setInterval(()=>{},1000);'],
        { group: true, watchdog: capPolicy, deadline: capPolicy.absoluteMs, maxBytes: 1 },
      ),
      (error) => error.result.reason === 'cap',
    );
  },
);
