import { spawn } from 'node:child_process';
import { Buffer } from 'node:buffer';
import { StringDecoder } from 'node:string_decoder';
import { performance } from 'node:perf_hooks';

export function utf16Window(text, maxUnits = 4096) {
  if (typeof text !== 'string') return '';
  let end = Math.min(text.length, maxUnits);
  if (
    end > 0 &&
    end < text.length &&
    text.charCodeAt(end - 1) >= 0xd800 &&
    text.charCodeAt(end - 1) <= 0xdbff &&
    text.charCodeAt(end) >= 0xdc00 &&
    text.charCodeAt(end) <= 0xdfff
  )
    end--;
  return text.slice(0, end);
}

export function utf8Prefix(text, maxBytes) {
  if (typeof text !== 'string') return Buffer.alloc(0);
  const limit = Math.max(0, Math.min(maxBytes, 204800));
  let end = 0;
  let bytes = 0;
  // Inspect only the prefix that can fit; never encode the whole input first.
  while (end < text.length && bytes < limit) {
    const code = text.charCodeAt(end);
    const pair =
      code >= 0xd800 &&
      code <= 0xdbff &&
      text.charCodeAt(end + 1) >= 0xdc00 &&
      text.charCodeAt(end + 1) <= 0xdfff;
    const size = code < 0x80 ? 1 : code < 0x800 ? 2 : pair ? 4 : 3;
    if (bytes + size > limit) break;
    bytes += size;
    end += pair ? 2 : 1;
  }
  return Buffer.from(text.slice(0, end));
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
    watchdog,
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
    let decoded = 0;
    let retained = 0;
    const ended = { stdout: false, stderr: false };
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
    // A maintained parent policy may own scope/absolute timers instead of the
    // fixed subprocess timer. It receives only the first-failure-preserving stop.
    const timer = watchdog ? undefined : setTimeout(() => stop('timeout'), deadline);
    const retireWatchdog = watchdog?.attach(stop);
    function display(stream, text) {
      const size = Buffer.byteLength(text);
      decoded += size;
      const prefix = utf8Prefix(text, maxBytes - retained);
      retained += prefix.length;
      if (prefix.length) chunks.push(prefix);
      try {
        if (prefix.length) onOutput?.(prefix, stream);
      } catch (error) {
        stop('evidence', error);
      }
      if (prefix.length < size) stop('display-cap');
    }
    function collect(stream, chunk) {
      observed[stream] += chunk.length;
      if (observed.stdout + observed.stderr > maxBytes) stop('cap');
      const part = chunk.subarray(0, Math.max(0, maxBytes - accepted));
      accepted += part.length;
      display(stream, decoders[stream].write(part));
    }
    function end(stream) {
      if (ended[stream]) return;
      ended[stream] = true;
      // Terminal incomplete sequences are represented, not silently dropped.
      display(stream, decoders[stream].end());
    }
    child.stdout.on('data', (chunk) => collect('stdout', chunk));
    child.stderr.on('data', (chunk) => collect('stderr', chunk));
    child.stdout.once('end', () => end('stdout'));
    child.stderr.once('end', () => end('stderr'));
    if (onMessage)
      child.on('message', (message) => {
        // No later child event can supersede an already observed parent failure.
        if (failure) return;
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
      watchdog?.check();
      retireWatchdog?.();
      if (group) kill();
      end('stdout');
      end('stderr');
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
        capturedRawBytes: accepted,
        decodedBytes: decoded,
        retainedBytes: retained,
        truncated: accepted < observed.stdout + observed.stderr || retained < decoded,
      };
      if (!failure) return resolve(result);
      const messages = {
        timeout: 'Process-tree deadline exceeded',
        'scope-timeout': 'Unit active-scope deadline exceeded',
        'absolute-timeout': 'Unit absolute process-tree deadline exceeded',
        cap: 'Bounded process log exceeded',
        'display-cap': 'Bounded decoded process log exceeded',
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
