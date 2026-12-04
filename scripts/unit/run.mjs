import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import fs from 'node:fs';
import { performance } from 'node:perf_hooks';
import { runProcess } from './process.mjs';
import { scopes, assertRunMode } from './config.mjs';
import { freshOutput, json, write } from './files.mjs';
import { scopeWatchdog } from './watchdog.mjs';
import { parentProgress } from './progress.mjs';
import {
  boundedText,
  privateLog,
  processMetadata,
  validateFailure,
  validateStage,
} from './diagnostics.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
// The short deadline is an import-only fixture seam, never a CLI/environment option.
export async function runUnits(root, args, { deadline = 120000, absoluteDeadline } = {}) {
  assertRunMode(args);
  if (
    args.some(
      (arg) => ![...scopes, '--measure', '--write-baseline', '--pre-unit', '--built'].includes(arg),
    )
  )
    throw new Error(
      'Use a fixed scope and optional --measure, --pre-unit or explicit --write-baseline',
    );
  const selected = scopes.filter((scope) => args.includes(scope));
  const watchdog = scopeWatchdog(selected.length ? selected : scopes, {
    scopeMs: deadline,
    absoluteMs: absoluteDeadline,
  });
  const started = performance.now();
  const output = freshOutput(root, args.includes('--pre-unit') ? 'unit-before' : 'unit');
  const scratch = fs.mkdtempSync(resolve(root, 'coverage/.unit-run-'));
  fs.chmodSync(scratch, 0o700);
  const log = privateLog(scratch, 'pipeline.log');
  const progressDirectory = resolve(scratch, 'progress');
  fs.mkdirSync(progressDirectory, { mode: 0o700 });
  const progress = parentProgress(
    progressDirectory,
    selected.length ? selected : scopes,
    args.includes('--pre-unit'),
  );
  const diagnostics = [];
  let historyTruncated = false;
  let latest;
  let stageStarted = started;
  let childScratch;
  function receive(message) {
    if (message?.kind === 'unit-scratch') {
      if (
        Object.keys(message).sort().join(',') !== 'kind,name' ||
        typeof message.name !== 'string' ||
        !/^\.unit-[a-zA-Z0-9]+$/.test(message.name) ||
        childScratch
      )
        throw new Error('Invalid unit scratch schema');
      const directory = resolve(root, 'coverage', message.name);
      if (fs.lstatSync(directory).isSymbolicLink() || !fs.lstatSync(directory).isDirectory())
        throw new Error('Unsafe unit scratch');
      childScratch = message.name;
      return;
    }
    validateStage(message);
    if (!watchdog.receive(message)) return;
    latest = message;
    if (message.event !== 'end') stageStarted = performance.now();
    if (message.event === 'end') {
      if (diagnostics.length === 64) {
        diagnostics.shift();
        historyTruncated = true;
      }
      diagnostics.push({
        phase: message.phase,
        ordinal: message.ordinal,
        ...processMetadata({ ...message, code: message.exit }),
      });
    }
  }
  let result;
  try {
    result = await runProcess(
      process.execPath,
      [resolve(root, 'scripts/unit/pipeline.mjs'), ...args],
      {
        cwd: root,
        group: true,
        deadline: watchdog.absoluteMs,
        watchdog,
        env: { ...process.env, RIELIA_UNIT_PROGRESS_DIRECTORY: progressDirectory },
        maxBytes: 204800,
        onOutput: log.append,
        onMessage: receive,
      },
    );
    if (result.code === 0 && !watchdog.complete) result.reason = 'protocol';
    if (result.code !== 0 || result.reason !== 'complete') {
      const error = new Error(`Unit pipeline failed (${result.signal ?? result.code})`);
      error.result = result;
      throw error;
    }
    process.stdout.write(result.output);
    return { code: 0, result };
  } catch (error) {
    result = error.result;
    if (!result) throw error;
    const failure = validateFailure({
      status: 'failed',
      phase: latest?.phase ?? 'startup',
      diagnostics,
      ...processMetadata(result),
      ordinal: latest?.ordinal ?? 0,
      totalElapsedMs: Math.ceil(performance.now() - started),
      stageElapsedMs: Math.ceil(performance.now() - stageStarted),
      historyTruncated,
      watchdog: watchdog.snapshot(),
      progress: progress.read(watchdog.snapshot().activeScope),
      firstFailure: watchdog.firstFailure
        ? {
            origin: 'child',
            phase: watchdog.firstFailure.phase,
            ordinal: watchdog.firstFailure.ordinal,
            reason: watchdog.firstFailure.reason,
          }
        : {
            origin:
              result.reason === 'scope-timeout'
                ? 'scope'
                : result.reason === 'absolute-timeout'
                  ? 'absolute'
                  : 'pipeline',
            phase: latest?.phase ?? 'startup',
            ordinal: latest?.ordinal ?? 0,
            reason: result.reason,
          },
    });
    // Parent-owned metadata survives SIGKILL of the pipeline. Completed command
    // records preserve an inner cap/deadline even when the pipeline exits with 1.
    write(output, 'failure.json', json(failure));
    process.stderr.write(
      boundedText(
        `${boundedText(error.message, 1024)}; phase ${failure.phase}; elapsed ${failure.totalElapsedMs}ms; display ${result.retainedBytes}/${result.decodedBytes} bytes; raw ${result.capturedRawBytes}/${result.stdoutBytes + result.stderrBytes} bytes${result.truncated ? ' [prefix truncated]' : ''}\n${boundedText(result.output, 16384, result.truncated)}`,
      ),
    );
    console.error(
      `Local private failure evidence: coverage/${childScratch ?? scratch.split('/').at(-1)}`,
    );
    return { code: 1, result, failure, scratch };
  } finally {
    progress.close();
    log.close();
    if (result?.code === 0 && result.reason === 'complete')
      fs.rmSync(scratch, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  process.exitCode = (
    await runUnits(
      root,
      process.argv.slice(2).filter((arg) => arg !== '--'),
    )
  ).code;
