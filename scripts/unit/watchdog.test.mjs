import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scopeWatchdog } from './watchdog.mjs';
import { childDeadlineMs } from './budgets.mjs';
import { scopes } from './config.mjs';
import { progressFiles } from './progress.mjs';
import { runUnits } from './run.mjs';
import { runProcess } from './process.mjs';
import { write } from './files.mjs';
import { packageArtifacts } from './artifacts.mjs';
import { validateFailure, validateStage } from './diagnostics.mjs';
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

test('web budget selection charges every ordered subset and its finalization to the actual scope', () => {
  const limits = { api: 120000, web: 240000, contracts: 120000, prototype: 120000 };
  for (let mask = 1; mask < 16; mask++) {
    const selected = scopes.filter((_, index) => mask & (1 << index));
    let time = 0;
    const policy = scopeWatchdog(selected, { now: () => time });
    const driver = stageDriver(policy);
    assert.equal(
      policy.absoluteMs,
      selected.reduce((sum, scope) => sum + limits[scope], 0),
    );
    driver.phase('build');
    driver.command('build');
    for (const [index, scope] of selected.entries()) {
      driver.scope(scope);
      assert.equal(policy.snapshot().activeScopeIndex, index + 1);
      assert.deepEqual(policy.snapshot().selectedScopes, selected);
      assert.equal(policy.snapshot().scopeLimitMs, limits[scope]);
      time += limits[scope] - 1;
      assert.equal(policy.check(), undefined, `${selected}: ${scope} retains its own allowance`);
    }
    driver.phase('artifacts');
    assert.equal(policy.complete, true);
    assert.equal(policy.snapshot().activeScope, selected.at(-1));
    assert.equal(policy.snapshot().scopeElapsedMs, limits[selected.at(-1)] - 1);
    time++;
    assert.equal(policy.check(), selected.length === 1 ? 'absolute-timeout' : 'scope-timeout');
  }
});

test('web budget startup, reduced mixed clocks and stale messages cannot renew ownership', () => {
  const selected = ['api', 'web', 'contracts'];
  const { policy, driver, at } = clock(selected, {
    scopeMs: { api: 100, web: 200, contracts: 100 },
  });
  selected.splice(0, selected.length, 'prototype');
  at(99);
  driver.phase('build');
  driver.command('build');
  driver.scope('api');
  assert.equal(policy.snapshot().scopeElapsedMs, 99, 'Build does not restart the first scope');
  driver.phase('web:prepare');
  at(298);
  assert.equal(policy.check(), undefined);
  const before = policy.snapshot();
  for (const event of [
    { event: 'phase', phase: 'web:prepare', ordinal: 3, totalElapsedMs: 0 },
    { event: 'phase', phase: 'contracts:prepare', ordinal: 3, totalElapsedMs: 0 },
    { event: 'heartbeat', phase: 'web:prepare', ordinal: 3, totalElapsedMs: 0 },
    { event: 'phase', phase: 'web:instrument', ordinal: 3, totalElapsedMs: -1 },
  ])
    assert.throws(() => policy.receive({ kind: 'unit-stage', ...event }));
  assert.deepEqual(policy.snapshot(), before);
  at(299);
  assert.equal(policy.check(), 'scope-timeout');
  assert.equal(driver.phase('web:instrument'), false, 'Late valid progress cannot restart a scope');
  const single = scopeWatchdog(['web'], { now: () => 0 });
  assert.equal(single.absoluteMs, 240000);
  assert.throws(() => scopeWatchdog(['api'], { scopeMs: 120001 }));
  assert.throws(() => scopeWatchdog(['web'], { scopeMs: 240001 }));
  assert.throws(() => scopeWatchdog(['web'], { absoluteMs: 240001 }));
  assert.throws(() => scopeWatchdog(['api', 'web'], { scopeMs: { api: 100, web: 200, extra: 1 } }));
});

test(
  'web budget child allowance is phase-specific and still terminates real bounded work',
  { timeout: 5000 },
  async () => {
    const end = { kind: 'unit-stage', event: 'end', ordinal: 1, totalElapsedMs: 1, ...metadata };
    assert.doesNotThrow(() => validateStage({ ...end, phase: 'web:tests', deadlineMs: 220000 }));
    for (const phase of [
      'build',
      'artifacts',
      'web:instrument',
      'api:tests',
      'contracts:tests',
      'prototype:tests',
    ])
      assert.throws(() => validateStage({ ...end, phase, deadlineMs: 220000 }), /schema/);
    assert.throws(() => validateStage({ ...end, phase: 'web:tests', deadlineMs: 220001 }));
    assert.throws(() => childDeadlineMs('web:tests', 110001));
    const wait = ['-e', "process.stdout.write('bounded');setTimeout(()=>{},400);"];
    await assert.rejects(
      runProcess(process.execPath, wait, {
        group: true,
        deadline: childDeadlineMs('web:instrument', 300),
      }),
      (error) =>
        error.result.reason === 'timeout' &&
        error.result.deadlineMs === 300 &&
        error.result.output === 'bounded',
    );
    const completed = await runProcess(process.execPath, wait, {
      group: true,
      deadline: childDeadlineMs('web:tests', 300),
    });
    assert.equal(completed.reason, 'complete');
    assert.equal(completed.deadlineMs, 600);
    assert.ok(completed.elapsedMs > 300 && completed.elapsedMs < 600);
  },
);

test('web budget failure metadata proves selection, active ownership and the heterogeneous ceiling', () => {
  let time = 0;
  const policy = scopeWatchdog(['web', 'contracts'], { now: () => time });
  time = 240000;
  const failure = {
    status: 'failed',
    phase: 'web:tests',
    diagnostics: [],
    ...metadata,
    exit: null,
    signal: 'SIGKILL',
    reason: 'scope-timeout',
    elapsedMs: time,
    deadlineMs: policy.absoluteMs,
    ordinal: 1,
    totalElapsedMs: time,
    stageElapsedMs: time,
    historyTruncated: false,
    watchdog: policy.snapshot(),
    progress: {
      status: 'unavailable',
      scope: 'web',
      fileCount: progressFiles('web').length,
      reason: 'not-observed',
    },
    firstFailure: { origin: 'scope', phase: 'web:tests', ordinal: 1, reason: 'scope-timeout' },
  };
  assert.deepEqual(validateFailure(failure), failure);
  const variants = [
    { selectedScopes: undefined },
    { selectedScopes: [] },
    { selectedScopes: ['web', 'web'] },
    { selectedScopes: ['contracts', 'web'] },
    { selectedScopes: ['web', 'unknown'] },
    { selectedScopeCount: 1 },
    { activeScopeIndex: 2 },
    { activeScope: 'contracts' },
    { scopeLimitMs: 240001 },
    { scopeElapsedMs: 239999 },
    { selectedScopes: ['api', 'contracts'], activeScope: 'api' },
    { selectedScopes: ['web'], selectedScopeCount: 1 },
    { absoluteLimitMs: 480000 },
  ];
  for (const changed of variants) {
    const watchdog = { ...failure.watchdog, ...changed };
    assert.throws(
      () => validateFailure({ ...failure, watchdog, deadlineMs: watchdog.absoluteLimitMs }),
      /metadata/,
    );
  }
  for (const phase of ['build', 'startup']) {
    const watchdog = { ...failure.watchdog, selectedScopes: ['api', 'web'], activeScopeIndex: 2 };
    assert.throws(() => validateFailure({ ...failure, phase, watchdog }), /watchdog/);
  }
  assert.throws(() => validateFailure({ ...failure, phase: 'artifacts' }), /watchdog/);
  const diagnostic = {
    phase: 'web:tests',
    ordinal: 1,
    ...metadata,
    exit: null,
    signal: 'SIGKILL',
    reason: 'timeout',
    deadlineMs: 220000,
    elapsedMs: 220000,
  };
  assert.doesNotThrow(() =>
    validateFailure({
      ...failure,
      reason: 'exit',
      exit: 1,
      signal: null,
      diagnostics: [diagnostic],
      firstFailure: { origin: 'child', phase: 'web:tests', ordinal: 1, reason: 'timeout' },
    }),
  );
  assert.throws(
    () => validateFailure({ ...failure, diagnostics: [{ ...diagnostic, phase: 'api:tests' }] }),
    /diagnostic/,
  );
});

test(
  'web budget real mixed pipeline charges finalization to the last nonweb scope and kills descendants',
  { timeout: 5000 },
  async (t) => {
    const directory = scratch(t);
    const marker = path.join(directory, 'escaped');
    const ready = path.join(directory, 'started');
    const descendant = `require('node:fs').writeFileSync(${JSON.stringify(ready)},'ready');setTimeout(()=>require('node:fs').writeFileSync(${JSON.stringify(marker)},'bad'),600);setInterval(()=>{},1000);`;
    write(
      directory,
      'scripts/unit/pipeline.mjs',
      `${fixtureImports()}${fixtureTests('web')}
      await new Promise(r=>setTimeout(r,400));end();setPhase('web:report');
      setPhase('contracts:prepare');setPhase('contracts:instrument');start();end();setPhase('contracts:tests');start();end();setPhase('contracts:report');setPhase('artifacts');
      const {spawn}=await import('node:child_process');spawn(process.execPath,['-e',${JSON.stringify(descendant)}],{stdio:'ignore'});process.stdout.write('private-finalization');setInterval(()=>{},1000);`,
    );
    const result = await runUnits(directory, ['web', 'contracts'], {
      deadline: { web: 700, contracts: 300 },
    });
    assert.equal(result.failure.reason, 'scope-timeout');
    assert.equal(result.failure.phase, 'artifacts');
    assert.equal(result.failure.firstFailure.origin, 'scope');
    assert.equal(result.failure.watchdog.activeScope, 'contracts');
    assert.equal(result.failure.watchdog.scopeLimitMs, 300);
    assert.equal(result.failure.watchdog.absoluteLimitMs, 1000);
    assert.deepEqual(result.failure.watchdog.selectedScopes, ['web', 'contracts']);
    assert.ok(result.failure.watchdog.absoluteElapsedMs < 1000);
    assert.match(result.result.output, /private-finalization/);
    assert.equal(fs.existsSync(ready), true, 'Finalization descendant really ran');
    packageArtifacts(directory);
    const packaged = JSON.parse(
      fs.readFileSync(path.join(directory, 'coverage/artifacts/failure.json')),
    );
    assert.deepEqual(packaged, result.failure);
    assert.doesNotMatch(JSON.stringify(packaged), /private-finalization|escaped|\.unit-/);
    await runProcess(process.execPath, ['-e', 'setTimeout(()=>{},650)'], { deadline: 2000 });
    assert.equal(fs.existsSync(marker), false);
    t.diagnostic(JSON.stringify({ witness: 'mixed-finalization', failure: result.failure }));
  },
);

test(
  'web budget child failure remains first and packages its reduced phase-specific cap',
  { timeout: 3000 },
  async (t) => {
    const directory = scratch(t);
    const budget = JSON.stringify(new URL('./budgets.mjs', import.meta.url).href);
    write(
      directory,
      'scripts/unit/pipeline.mjs',
      `${fixtureImports()}import {childDeadlineMs} from ${budget};${fixtureTests('web')}
      try {const result=await runProcess(process.execPath,['-e',"process.stdout.write('private-web-prefix');setInterval(()=>{},1000);"],{deadline:childDeadlineMs('web:tests',100)});end(processMetadata(result));}
      catch(error){end(processMetadata(error.result));process.exitCode=1;}`,
    );
    const result = await runUnits(directory, ['web'], { deadline: 800 });
    assert.equal(result.failure.reason, 'exit');
    assert.equal(result.failure.firstFailure.origin, 'child');
    assert.equal(result.failure.firstFailure.reason, 'timeout');
    const child = result.failure.diagnostics.find((item) => item.reason === 'timeout');
    assert.equal(child.phase, 'web:tests');
    assert.equal(child.deadlineMs, 200);
    assert.equal(result.failure.watchdog.scopeLimitMs, 800);
    packageArtifacts(directory);
    assert.deepEqual(
      JSON.parse(fs.readFileSync(path.join(directory, 'coverage/artifacts/failure.json'))),
      result.failure,
    );
    assert.doesNotMatch(JSON.stringify(result.failure), /private-web-prefix/);
    t.diagnostic(JSON.stringify({ witness: 'web-child', failure: result.failure }));
  },
);

function failureFromReducedScopeClock(selected, scopeMs, activeScope = selected[0]) {
  let time = 0;
  let latest;
  const policy = scopeWatchdog(selected, { scopeMs, now: () => time });
  const driver = stageDriver({
    receive(message) {
      latest = message;
      return policy.receive(message);
    },
  });
  driver.phase('build');
  driver.command('build');
  for (const scope of selected) {
    driver.scope(scope);
    if (scope === activeScope) break;
  }
  time = 10;
  return {
    status: 'failed',
    phase: latest.phase,
    diagnostics: [],
    ...metadata,
    exit: 1,
    reason: 'exit',
    elapsedMs: time,
    deadlineMs: policy.absoluteMs,
    ordinal: latest.ordinal,
    totalElapsedMs: time,
    stageElapsedMs: 1,
    historyTruncated: false,
    watchdog: policy.snapshot(),
    progress: {
      status: 'unavailable',
      scope: activeScope,
      fileCount: progressFiles(activeScope).length,
      reason: 'not-observed',
    },
    firstFailure: {
      origin: 'pipeline',
      phase: latest.phase,
      ordinal: latest.ordinal,
      reason: 'exit',
    },
  };
}

for (const [scope, limit] of [
  ['web', 120000],
  ['api', 60000],
])
  test(`reduced ${scope} failure budget rejects an impossible single-scope absolute limit`, (t) => {
    const valid = failureFromReducedScopeClock([scope], limit);
    assert.deepEqual(validateFailure(valid), valid);
    const forged = globalThis.structuredClone(valid);
    forged.deadlineMs *= 2;
    forged.watchdog.absoluteLimitMs *= 2;
    t.diagnostic(
      JSON.stringify({
        scope,
        declaredScope: limit,
        validAbsolute: valid.deadlineMs,
        forgedAbsolute: forged.deadlineMs,
      }),
    );
    assert.throws(() => validateFailure(forged), {
      code: 'ERR_ASSERTION',
      message: 'Invalid artifact watchdog metadata',
    });
  });

test('reduced multi-scope failure budgets retain valid snapshots and reject excess absolute time', (t) => {
  for (const activeScope of ['api', 'web']) {
    const reduced = failureFromReducedScopeClock(
      ['api', 'web'],
      { api: 60000, web: 120000 },
      activeScope,
    );
    assert.deepEqual(validateFailure(reduced), reduced);
    const boundary = failureFromReducedScopeClock(
      ['api', 'web'],
      activeScope === 'api' ? { api: 60000, web: 240000 } : { api: 120000, web: 120000 },
      activeScope,
    );
    assert.deepEqual(validateFailure(boundary), boundary);
    const forged = globalThis.structuredClone(boundary);
    forged.deadlineMs++;
    forged.watchdog.absoluteLimitMs++;
    t.diagnostic(
      JSON.stringify({
        activeScope,
        activeIndex: boundary.watchdog.activeScopeIndex,
        declaredScope: boundary.watchdog.scopeLimitMs,
        validAbsolute: boundary.deadlineMs,
        forgedAbsolute: forged.deadlineMs,
      }),
    );
    assert.throws(() => validateFailure(forged), {
      code: 'ERR_ASSERTION',
      message: 'Invalid artifact watchdog metadata',
    });
  }
});
