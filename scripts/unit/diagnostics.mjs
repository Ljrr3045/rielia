import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { constants } from 'node:os';
import { Buffer } from 'node:buffer';
import { types } from 'node:util';
import { utf8Prefix, utf16Window } from './process.mjs';
import { scopes } from './config.mjs';
import { childDeadlineMs, selectedScopeBudgets } from './budgets.mjs';
import { validateProgress } from './progress.mjs';

const reasons = [
  'complete',
  'exit',
  'signal',
  'timeout',
  'scope-timeout',
  'absolute-timeout',
  'cap',
  'display-cap',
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
  'capturedRawBytes',
  'decodedBytes',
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

function validProcess(item, outer = false, deadlineCap = 120000) {
  return (
    (item.exit === null || (integer(item.exit) && item.exit <= 255)) &&
    (item.signal === null || Object.hasOwn(constants.signals, item.signal)) &&
    reasons.includes(item.reason) &&
    (outer || !['scope-timeout', 'absolute-timeout'].includes(item.reason)) &&
    numbers.every((key) => integer(item[key])) &&
    item.maxBytes <= 204800 &&
    item.deadlineMs <= deadlineCap &&
    item.retainedBytes <= item.maxBytes &&
    Number.isSafeInteger(item.stdoutBytes + item.stderrBytes) &&
    item.capturedRawBytes <= item.stdoutBytes + item.stderrBytes &&
    item.capturedRawBytes <= item.maxBytes &&
    item.decodedBytes >= item.capturedRawBytes &&
    item.decodedBytes <= 3 * item.capturedRawBytes &&
    item.retainedBytes <= item.decodedBytes &&
    typeof item.truncated === 'boolean' &&
    item.truncated ===
      (item.capturedRawBytes < item.stdoutBytes + item.stderrBytes ||
        item.retainedBytes < item.decodedBytes) &&
    (item.reason !== 'complete' || (item.exit === 0 && item.signal === null && !item.truncated)) &&
    (item.reason !== 'cap' || item.stdoutBytes + item.stderrBytes > item.maxBytes) &&
    (item.reason !== 'display-cap' || item.retainedBytes < item.decodedBytes)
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
      (item.event !== 'end' || validProcess(item, false, childDeadlineMs(item.phase))),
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
  const scoped = exact(failure, [...current, 'watchdog', 'progress', 'firstFailure']);
  assert.ok(
    (exact(failure, base) || exact(failure, current) || scoped) &&
      failure.status === 'failed' &&
      phaseValid(failure.phase) &&
      Array.isArray(failure.diagnostics) &&
      failure.diagnostics.length <= 64,
    'Invalid artifact failure schema',
  );
  let selectedBudgets;
  if (scoped) {
    try {
      selectedBudgets = selectedScopeBudgets(failure.watchdog?.selectedScopes);
    } catch {
      assert.fail('Invalid artifact watchdog metadata');
    }
  }
  for (const item of failure.diagnostics) {
    assert.ok(
      phaseValid(item?.phase) &&
        ((exact(item, ['phase', 'exit']) && integer(item.exit) && item.exit <= 255) ||
          (exact(item, ['phase', 'ordinal', ...processKeys]) &&
            integer(item.ordinal) &&
            validProcess(item, false, childDeadlineMs(item.phase)))),
      'Invalid artifact diagnostic schema',
    );
  }
  if (Object.hasOwn(failure, 'reason'))
    assert.ok(
      validProcess(
        failure,
        scoped,
        scoped ? Object.values(selectedBudgets).reduce((sum, limit) => sum + limit, 0) : 120000,
      ) &&
        integer(failure.ordinal) &&
        integer(failure.totalElapsedMs) &&
        integer(failure.stageElapsedMs) &&
        typeof failure.historyTruncated === 'boolean',
      'Invalid artifact failure metadata',
    );
  if (scoped) {
    const budget = failure.watchdog;
    assert.ok(
      exact(budget, [
        'activeScope',
        'activeScopeIndex',
        'selectedScopes',
        'selectedScopeCount',
        'scopeLimitMs',
        'scopeElapsedMs',
        'absoluteLimitMs',
        'absoluteElapsedMs',
      ]) &&
        scopes.includes(budget.activeScope) &&
        integer(budget.selectedScopeCount) &&
        budget.selectedScopeCount > 0 &&
        budget.selectedScopeCount <= 4 &&
        budget.selectedScopeCount === budget.selectedScopes.length &&
        integer(budget.activeScopeIndex) &&
        budget.activeScopeIndex > 0 &&
        budget.activeScopeIndex <= budget.selectedScopeCount &&
        budget.activeScope === budget.selectedScopes[budget.activeScopeIndex - 1] &&
        integer(budget.scopeLimitMs) &&
        budget.scopeLimitMs > 0 &&
        budget.scopeLimitMs <= selectedBudgets[budget.activeScope] &&
        integer(budget.scopeElapsedMs) &&
        integer(budget.absoluteLimitMs) &&
        budget.absoluteLimitMs > 0 &&
        budget.absoluteLimitMs <=
          Object.entries(selectedBudgets).reduce(
            (sum, [scope, limit]) =>
              sum + (scope === budget.activeScope ? budget.scopeLimitMs : limit),
            0,
          ) &&
        integer(budget.absoluteElapsedMs) &&
        budget.scopeElapsedMs <= budget.absoluteElapsedMs &&
        failure.deadlineMs === budget.absoluteLimitMs &&
        (!['startup', 'build'].includes(failure.phase) || budget.activeScopeIndex === 1) &&
        (failure.phase !== 'artifacts' || budget.activeScopeIndex === budget.selectedScopeCount) &&
        (!failure.phase.includes(':') || failure.phase.startsWith(`${budget.activeScope}:`)) &&
        (failure.reason !== 'scope-timeout' || budget.scopeElapsedMs >= budget.scopeLimitMs) &&
        (failure.reason !== 'absolute-timeout' ||
          budget.absoluteElapsedMs >= budget.absoluteLimitMs),
      'Invalid artifact watchdog metadata',
    );
    validateProgress(failure.progress);
    assert.equal(failure.progress.scope, budget.activeScope, 'Invalid artifact progress scope');
    const first = failure.firstFailure;
    assert.ok(
      exact(first, ['origin', 'phase', 'ordinal', 'reason']) &&
        phaseValid(first.phase) &&
        integer(first.ordinal) &&
        reasons.includes(first.reason) &&
        first.reason !== 'complete',
      'Invalid artifact first failure',
    );
    if (first.origin === 'child')
      assert.ok(
        failure.diagnostics.some(
          (item) =>
            item.phase === first.phase &&
            item.ordinal === first.ordinal &&
            item.reason === first.reason,
        ),
        'Missing first child failure',
      );
    else
      assert.ok(
        ['scope', 'absolute', 'pipeline'].includes(first.origin) &&
          first.reason === failure.reason &&
          (first.origin !== 'scope' || first.reason === 'scope-timeout') &&
          (first.origin !== 'absolute' || first.reason === 'absolute-timeout'),
        'Invalid artifact first failure origin',
      );
  }
  return failure;
}

function redactAssignments(text) {
  const keyUnit = /[a-z0-9_-]/i;
  const parts = [];
  let copied = 0;
  let cursor = 0;
  while (cursor < text.length) {
    if (!keyUnit.test(text[cursor])) {
      cursor++;
      continue;
    }
    // Consume complete ASCII key runs once inside the already bounded window.
    const keyStart = cursor++;
    while (cursor < text.length && keyUnit.test(text[cursor])) cursor++;
    const keyEnd = cursor;
    if (text[cursor] === '"' || text[cursor] === "'") cursor++;
    while (cursor < text.length && /\s/.test(text[cursor])) cursor++;
    if (text[cursor] !== ':' && text[cursor] !== '=') continue;
    cursor++;
    while (cursor < text.length && /\s/.test(text[cursor])) cursor++;
    // A nonsensitive key must not consume a value containing token=password etc.
    if (!/token|secret|password/i.test(text.slice(keyStart, keyEnd))) continue;
    const value = cursor;
    const quote = text[value] === '"' || text[value] === "'" ? text[value] : undefined;
    const escapedQuote =
      text[value] === '\\' && (text[value + 1] === '"' || text[value + 1] === "'");
    const start = value + (quote ? 1 : 0);
    let end = start;
    while (end < text.length) {
      if (escapedQuote) {
        // An escaped enclosing quote is ambiguous in nested diagnostic text.
        // Redact the rest of that physical line rather than expose a suffix.
        if (text[end] === '\n' || text[end] === '\r') break;
      } else if (quote) {
        if (text[end] === quote) break;
        if (text[end] === '\\' && end + 1 < text.length) {
          end += 2;
          continue;
        }
      } else if (/[\s,"'}]/.test(text[end])) break;
      end++;
    }
    parts.push(text.slice(copied, start), '[redacted]');
    copied = end;
    cursor = end + (quote && text[end] === quote ? 1 : 0);
  }
  parts.push(text.slice(copied));
  return parts.join('');
}

function redactWindow(text, cut) {
  return redactAssignments(
    text
      .replace(/https?:\/\/[^\s"'<>)]*/gi, (url, offset) => {
        const start = url.indexOf('://') + 3;
        const tail = url.slice(start);
        const end = tail.search(/[/?#]/);
        const authority = end < 0 ? tail : tail.slice(0, end);
        const at = authority.lastIndexOf('@');
        if (at >= 0) return url.slice(0, start) + '[redacted]@' + tail.slice(at + 1);
        // A cut authority might be user:password before its @. Do not expose it.
        if (
          (cut && offset + url.length === text.length && end < 0) ||
          (authority.includes(':') &&
            !/^\[[0-9a-f:]+\](?::[0-9]+)?$/i.test(authority) &&
            !/^[^:]+:[0-9]+$/.test(authority))
        )
          return url.slice(0, start) + '[redacted]' + (end < 0 ? '' : tail.slice(end));
        return url;
      })
      .replace(/\b(authorization|cookie|set-cookie)["']?[ \t]*[:=][^\r\n]*/gi, '$1: [redacted]'),
  ).replace(/\/(?:Users|private|home|tmp|var)\/[^\s\n"')]+/g, '[private-path]');
}

export function boundedText(text, bytes = 16384, sourceCut = false) {
  if (typeof text !== 'string') return '[non-string omitted]';
  const window = utf16Window(text, 4096);
  const cut = sourceCut || window.length < text.length;
  const safe = redactWindow(window, cut);
  const limit = Math.max(0, Math.min(bytes, 16384));
  const prefix = utf8Prefix(safe, limit);
  if (!cut && prefix.length === Buffer.byteLength(safe)) return safe;
  const marker = '\n[diagnostic truncated]\n';
  if (limit < Buffer.byteLength(marker)) return utf8Prefix(marker, limit).toString('utf8');
  return utf8Prefix(safe, limit - Buffer.byteLength(marker)).toString('utf8') + marker;
}

export const redact = (text) => boundedText(text);
export function diagnosticField(value, key) {
  if (!value || typeof value !== 'object' || types.isProxy(value)) return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor && Object.hasOwn(descriptor, 'value') ? descriptor.value : undefined;
}

const typedLength = Object.getOwnPropertyDescriptor(
  Object.getPrototypeOf(Uint8Array.prototype),
  'length',
).get;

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
    'error',
    'errors',
    'details',
    'type',
    'duration_ms',
    'signal',
    'exitCode',
    'errno',
    'syscall',
    'generatedMessage',
    'diff',
  ];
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
      return boundedText(value.slice(0, units), 4096 - 64, units < value.length);
    }
    if (value === null || ['number', 'boolean', 'undefined'].includes(typeof value)) return value;
    if (typeof value !== 'object') return `[${typeof value} omitted]`;
    if (types.isProxy(value)) return '[proxy omitted]';
    if (seen.has(value)) return '[circular]';
    if (depth >= 6) return '[diagnostic truncated: depth]';
    seen.add(value);
    const result = Object.create(null);
    function store(key, child) {
      const cost = key.length * 6 + 34;
      if (budget.nodes === 0 || budget.bytes < cost + 64) {
        result.truncated = true;
        return false;
      }
      budget.bytes -= cost;
      result[key] = visit(child, depth + 1);
      return true;
    }
    function add(key) {
      if (budget.inspections === 0) {
        result.truncated = true;
        return false;
      }
      budget.inspections--;
      let descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor && key === 'name' && types.isNativeError(value)) {
        let prototype = Object.getPrototypeOf(value);
        for (let level = 0; prototype && level < 6 && budget.inspections > 0; level++) {
          if (types.isProxy(prototype)) break;
          budget.inspections--;
          descriptor = Object.getOwnPropertyDescriptor(prototype, key);
          if (descriptor) break;
          prototype = Object.getPrototypeOf(prototype);
        }
      }
      return (
        !descriptor ||
        store(key, Object.hasOwn(descriptor, 'value') ? descriptor.value : '[getter omitted]')
      );
    }
    const array = Array.isArray(value);
    const typed = types.isTypedArray(value);
    if (array || typed) {
      if (!store('kind', array ? 'array sample' : 'typed-array sample')) return result;
      if (array ? !add('length') : !store('length', Reflect.apply(typedLength, value, [])))
        return result;
      const count = Math.min(result.length, 32);
      for (let index = 0; index < count; index++) if (!add(String(index))) return result;
      if (result.length > count) result.truncated = true;
    } else {
      // Never enumerate arbitrary payloads, even to count their properties.
      if (!store('omitted', '[additional dictionary fields not inspected]')) return result;
      for (const key of fields) if (!add(key)) break;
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
