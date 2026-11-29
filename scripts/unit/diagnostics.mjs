import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { constants } from 'node:os';
import { Buffer } from 'node:buffer';
import { utf8Prefix } from './process.mjs';

const reasons = [
  'complete',
  'exit',
  'signal',
  'timeout',
  'cap',
  'spawn',
  'cleanup',
  'evidence',
  'protocol',
];
const numbers = [
  'elapsedMs',
  'deadlineMs',
  'maxBytes',
  'stdoutBytes',
  'stderrBytes',
  'retainedBytes',
];
const processKeys = ['exit', 'signal', 'reason', ...numbers, 'truncated'];
const integer = (n) => Number.isSafeInteger(n) && n >= 0;
export const phaseValid = (value) =>
  typeof value === 'string' &&
  /^(?:startup|build|artifacts|(?:api|web|contracts|prototype):(?:prepare|instrument|tests|report))$/.test(
    value,
  );
const exact = (item, keys) =>
  item && !Array.isArray(item) && Object.keys(item).sort().join(',') === [...keys].sort().join(',');

export function processMetadata(result) {
  return Object.fromEntries(
    processKeys.map((key) => [key, key === 'exit' ? result.code : result[key]]),
  );
}

function validProcess(item) {
  return (
    (item.exit === null || (integer(item.exit) && item.exit <= 255)) &&
    (item.signal === null || Object.hasOwn(constants.signals, item.signal)) &&
    reasons.includes(item.reason) &&
    numbers.every((key) => integer(item[key])) &&
    item.maxBytes <= 204800 &&
    item.deadlineMs <= 120000 &&
    item.retainedBytes <= item.maxBytes &&
    item.retainedBytes <= item.stdoutBytes + item.stderrBytes &&
    typeof item.truncated === 'boolean' &&
    item.truncated === item.retainedBytes < item.stdoutBytes + item.stderrBytes
  );
}

export function validateStage(item) {
  const base = ['kind', 'event', 'phase', 'ordinal', 'totalElapsedMs'];
  assert.ok(
    exact(item, item?.event === 'end' ? [...base, ...processKeys] : base) &&
      item.kind === 'unit-stage' &&
      ['phase', 'start', 'end'].includes(item.event) &&
      phaseValid(item.phase) &&
      integer(item.ordinal) &&
      integer(item.totalElapsedMs) &&
      (item.event !== 'end' || validProcess(item)),
    'Invalid unit stage schema',
  );
  return item;
}

export function validateFailure(failure) {
  const base = ['status', 'phase', 'diagnostics'];
  const current = [
    ...base,
    ...processKeys,
    'ordinal',
    'totalElapsedMs',
    'stageElapsedMs',
    'historyTruncated',
  ];
  assert.ok(
    (exact(failure, base) || exact(failure, current)) &&
      failure.status === 'failed' &&
      phaseValid(failure.phase) &&
      Array.isArray(failure.diagnostics) &&
      failure.diagnostics.length <= 64,
    'Invalid artifact failure schema',
  );
  for (const item of failure.diagnostics) {
    assert.ok(
      phaseValid(item?.phase) &&
        ((exact(item, ['phase', 'exit']) && integer(item.exit) && item.exit <= 255) ||
          (exact(item, ['phase', 'ordinal', ...processKeys]) &&
            integer(item.ordinal) &&
            validProcess(item))),
      'Invalid artifact diagnostic schema',
    );
  }
  if (Object.hasOwn(failure, 'reason'))
    assert.ok(
      validProcess(failure) &&
        integer(failure.ordinal) &&
        integer(failure.totalElapsedMs) &&
        integer(failure.stageElapsedMs) &&
        typeof failure.historyTruncated === 'boolean',
      'Invalid artifact failure metadata',
    );
  return failure;
}

export function redact(text) {
  return text
    .replace(/\b(authorization|cookie|set-cookie)["']?\s*[:=][^\r\n]*/gi, '$1: [redacted]')
    .replace(
      /\b([\w-]*(?:token|secret|password)[\w-]*)["']?\s*[:=]\s*["']?[^\s,"'}]+/gi,
      '$1=[redacted]',
    )
    .replace(/(https?:\/\/)[^\s/@]+:[^\s/@]+@/gi, '$1[redacted]@')
    .replace(/\/(?:Users|private|home|tmp|var)\/[^\s\n"')]+/g, '[private-path]');
}

export function boundedText(text, bytes = 16384) {
  const safe = redact(text);
  const prefix = utf8Prefix(safe, bytes);
  if (prefix.length === Buffer.byteLength(safe)) return safe;
  const marker = '\n[diagnostic truncated]\n';
  return utf8Prefix(safe, bytes - Buffer.byteLength(marker)).toString('utf8') + marker;
}

// One budget spans the entire graph, before copying strings or serializing it.
// Six bytes per UTF-16 unit conservatively cover JSON escapes and our redaction
// replacements. Node/key reservations cover pretty-printing at the depth limit,
// scalar values and truncation markers; the intermediate JSON stays within 8 KiB.
export function errorDetails(value) {
  const budget = { nodes: 128, inspections: 256, bytes: 8192 };
  const seen = new Set();
  const fields = [
    'name',
    'message',
    'code',
    'failureType',
    'operator',
    'actual',
    'expected',
    'cause',
    'stack',
  ];
  const marker = '[diagnostic truncated]';
  function visit(value, depth) {
    budget.nodes--;
    budget.bytes -= 64;
    if (typeof value === 'string') {
      let units = Math.min(value.length, Math.floor(budget.bytes / 6), Math.floor((4096 - 64) / 6));
      if (
        units > 0 &&
        units < value.length &&
        value.charCodeAt(units - 1) >= 0xd800 &&
        value.charCodeAt(units - 1) <= 0xdbff &&
        value.charCodeAt(units) >= 0xdc00 &&
        value.charCodeAt(units) <= 0xdfff
      )
        units--;
      budget.bytes -= units * 6;
      return boundedText(value.slice(0, units), 4096 - 64) + (units < value.length ? marker : '');
    }
    if (value === null || ['number', 'boolean', 'undefined'].includes(typeof value)) return value;
    if (typeof value !== 'object') return `[${typeof value} omitted]`;
    if (seen.has(value)) return '[circular]';
    if (depth >= 6) return '[diagnostic truncated: depth]';
    seen.add(value);
    const result = Object.create(null);
    let added = 0;
    function add(key) {
      const cost = key.length * 6 + 34;
      if (
        budget.inspections === 0 ||
        budget.nodes === 0 ||
        key.length > 64 ||
        budget.bytes < cost + 64
      ) {
        result.truncated = true;
        return false;
      }
      budget.inspections--;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor) return true;
      budget.bytes -= cost;
      added++;
      // Descriptor values only: never execute getters or custom inspectors.
      result[key] = visit(
        Object.hasOwn(descriptor, 'value') ? descriptor.value : '[getter omitted]',
        depth + 1,
      );
      return true;
    }
    // Preserve useful nonenumerable error fields before arbitrary payload data.
    for (const key of fields) if (!add(key)) return result;
    if (Array.isArray(value)) {
      if (!add('length')) return result;
      const count = Math.min(result.length, 32 - added);
      for (let index = 0; index < count; index++) if (!add(String(index))) return result;
      if (result.length > count) result.truncated = true;
    } else {
      // Do not allocate an array containing every own key or copy long keys.
      for (const key in value) {
        if (fields.includes(key)) continue;
        if (added === 32) {
          result.truncated = true;
          break;
        }
        if (!add(key)) break;
      }
    }
    return result;
  }
  return visit(value, 0);
}

export function privateLog(directory, name) {
  assert.match(name, /^(?:pipeline|[0-9]+)\.log$/);
  fs.mkdirSync(path.join(directory, 'logs'), { recursive: true, mode: 0o700 });
  const fd = fs.openSync(path.join(directory, 'logs', name), 'wx', 0o600);
  return { append: (chunk) => fs.writeSync(fd, chunk), close: () => fs.closeSync(fd) };
}
