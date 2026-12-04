import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const metadata = {
  exit: 0,
  signal: null,
  reason: 'complete',
  elapsedMs: 1,
  deadlineMs: 110000,
  maxBytes: 204800,
  stdoutBytes: 0,
  stderrBytes: 0,
  capturedRawBytes: 0,
  decodedBytes: 0,
  retainedBytes: 0,
  truncated: false,
};

export function stageDriver(watchdog) {
  let ordinal = 0;
  const send = (event, phase, extra = {}) =>
    watchdog.receive({ kind: 'unit-stage', event, phase, ordinal, totalElapsedMs: 0, ...extra });
  const phase = (name) => send('phase', name);
  const start = (name) => {
    ordinal++;
    return send('start', name);
  };
  const end = (name, extra) => send('end', name, { ...metadata, ...extra });
  return {
    phase,
    start,
    end,
    command(name) {
      start(name);
      end(name);
    },
    scope(name) {
      phase(`${name}:prepare`);
      phase(`${name}:instrument`);
      this.command(`${name}:instrument`);
      phase(`${name}:tests`);
      this.command(`${name}:tests`);
      phase(`${name}:report`);
    },
  };
}

// Fixtures send the same ordered scalar stage protocol as the real pipeline.
export function fixturePrelude() {
  return `let ordinal=0;let phase='build';
  function send(event,result={}) {process.send({kind:'unit-stage',event,phase,ordinal,totalElapsedMs:0,...result});}
  function setPhase(next) {phase=next;send('phase');}
  function start() {ordinal++;send('start');}
  function end(result=${JSON.stringify(metadata)}) {send('end',result);}
  setPhase('build');start();end();`;
}

export function fixtureTests(scope) {
  return `${fixturePrelude()}setPhase('${scope}:prepare');setPhase('${scope}:instrument');start();end();setPhase('${scope}:tests');start();`;
}

export function fixtureImports() {
  const url = (file) => JSON.stringify(new URL(file, import.meta.url).href);
  return `import fs from 'node:fs';import path from 'node:path';import {runProcess} from ${url('./process.mjs')};import {privateLog,processMetadata} from ${url('./diagnostics.mjs')};`;
}

export const fixtureRoot = fileURLToPath(new URL('../../', import.meta.url));
export const reporterPath = path.join(fixtureRoot, 'scripts/unit/reporter.mjs');
