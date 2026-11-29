import { spawn } from 'node:child_process';
import { Buffer } from 'node:buffer';
import { StringDecoder } from 'node:string_decoder';
import { performance } from 'node:perf_hooks';

export function utf8Prefix(text, maxBytes) {
  const bytes = Buffer.from(text);
  if (bytes.length <= maxBytes) return bytes;
  let end = maxBytes;
  while (end > 0 && (bytes[end] & 0xc0) === 0x80) end--;
  return bytes.subarray(0, end);
}

// The outer detached POSIX group owns descendants. Inner commands stay in it.
export function runProcess(
  command,
  args,
  {
    cwd,
    env = process.env,
    deadline = 120000,
    maxBytes = 204800,
    group = false,
    onOutput,
    onMessage,
  } = {},
) {
  if (process.platform === 'win32')
    throw new Error('Unit coverage requires a POSIX process-tree deadline');
  return new Promise((resolve, reject) => {
    const started = performance.now();
    const child = spawn(command, args, {
      cwd,
      env,
      detached: group,
      stdio: ['ignore', 'pipe', 'pipe', ...(onMessage ? ['ipc'] : [])],
    });
    const chunks = [];
    const observed = { stdout: 0, stderr: 0 };
    const decoders = { stdout: new StringDecoder('utf8'), stderr: new StringDecoder('utf8') };
    let accepted = 0;
    let retained = 0;
    let failure;
    let cause;
    const hasPid = () => Number.isSafeInteger(child.pid) && child.pid > 0;
    function kill() {
      if (!hasPid()) return;
      try {
        if (group) process.kill(-child.pid, 'SIGKILL');
        else child.kill('SIGKILL');
      } catch (error) {
        if (error.code !== 'ESRCH') {
          failure ??= 'cleanup';
          cause ??= error;
        }
      }
    }
    function stop(reason, error) {
      failure ??= reason;
      cause ??= error;
      kill();
    }
    const timer = setTimeout(() => stop('timeout'), deadline);
    function collect(stream, chunk) {
      observed[stream] += chunk.length;
      const part = chunk.subarray(0, Math.max(0, maxBytes - accepted));
      accepted += part.length;
      // Hold incomplete UTF-8 sequences separately for each pipe. A cap or kill
      // must not replace a cut code point with a misleading replacement glyph.
      const prefix = utf8Prefix(decoders[stream].write(part), maxBytes - retained);
      retained += prefix.length;
      if (prefix.length) chunks.push(prefix);
      try {
        if (prefix.length) onOutput?.(prefix, stream);
      } catch (error) {
        stop('evidence', error);
      }
      if (observed.stdout + observed.stderr > maxBytes) stop('cap');
    }
    child.stdout.on('data', (chunk) => collect('stdout', chunk));
    child.stderr.on('data', (chunk) => collect('stderr', chunk));
    if (onMessage)
      child.on('message', (message) => {
        try {
          onMessage(message);
        } catch (error) {
          stop('protocol', error);
        }
      });
    child.once('error', (error) => {
      failure ??= 'spawn';
      cause ??= error;
      kill();
    });
    child.once('close', (code, signal) => {
      clearTimeout(timer);
      if (group) kill();
      const result = {
        code,
        signal,
        output: Buffer.concat(chunks, retained).toString('utf8'),
        reason: failure ?? (signal ? 'signal' : code === 0 ? 'complete' : 'exit'),
        elapsedMs: Math.ceil(performance.now() - started),
        deadlineMs: deadline,
        maxBytes,
        stdoutBytes: observed.stdout,
        stderrBytes: observed.stderr,
        retainedBytes: retained,
        truncated: observed.stdout + observed.stderr > retained,
      };
      if (!failure) return resolve(result);
      const messages = {
        timeout: 'Process-tree deadline exceeded',
        cap: 'Bounded process log exceeded',
        spawn: 'Unit process spawn failed',
        cleanup: 'Unit process cleanup failed',
        evidence: 'Unit private evidence failed',
        protocol: 'Unit stage protocol failed',
      };
      const error = new Error(messages[failure], { cause });
      if (cause?.code) error.code = cause.code;
      error.result = result;
      reject(error);
    });
  });
}
