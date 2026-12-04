import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { types } from 'node:util';
import { Buffer } from 'node:buffer';
import { scopes, webSuites, limits } from './config.mjs';
import { tree } from './files.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const cap = 512;
const apiMetadataFiles = ['apps/api/test/unit/compiler-metadata.test.mjs'];
const prototypeFiles = ['scripts/task-prototype.test.mjs'];
const fileLimit = (scope) =>
  scope === 'prototype'
    ? prototypeFiles.length
    : limits.files +
      (scope === 'web' ? webSuites.length : scope === 'api' ? apiMetadataFiles.length : 0);
const integer = (value, max) => Number.isSafeInteger(value) && value >= 0 && value <= max;
const keys = [
  'status',
  'scope',
  'fileIndex',
  'fileCount',
  'fileState',
  'completedFiles',
  'completedTests',
  'reporterElapsedMs',
  'fileDurationMs',
];

// This inventory labels evidence only; it never selects or removes a test.
// Indexes are one-based positions in the runner's maintained selected-file order.
export function progressFiles(scope, before = false) {
  assert.ok(scopes.includes(scope));
  if (before) {
    if (scope === 'api') return ['apps/api/test/original.test.mjs'];
    if (scope === 'contracts') return ['empty.test.mjs'];
    return scope === 'web' ? [...webSuites] : [...prototypeFiles];
  }
  if (scope === 'prototype') return [...prototypeFiles];
  const files = tree(
    root,
    scope === 'api'
      ? 'apps/api/test/unit'
      : scope === 'web'
        ? 'apps/web/test/unit'
        : 'packages/contracts/test',
  ).filter((file) => file.endsWith('.test.mjs'));
  return scope === 'web'
    ? [...webSuites, ...files]
    : scope === 'api'
      ? [...files, ...apiMetadataFiles]
      : files;
}

export function validateProgress(item) {
  assert.ok(
    item && typeof item === 'object' && !types.isProxy(item),
    'Invalid unit progress schema',
  );
  const names = Object.keys(item);
  for (const key of names)
    assert.ok(
      Object.hasOwn(Object.getOwnPropertyDescriptor(item, key), 'value'),
      'Invalid unit progress accessor',
    );
  const unknown = Object.getOwnPropertyDescriptor(item, 'scope')?.value === 'unknown';
  const expected =
    Object.getOwnPropertyDescriptor(item, 'status')?.value === 'unavailable'
      ? unknown
        ? ['status', 'scope', 'reason']
        : ['status', 'scope', 'fileCount', 'reason']
      : keys;
  assert.deepEqual(names.sort(), [...expected].sort(), 'Invalid unit progress schema');
  if (unknown) {
    assert.ok(
      item.status === 'unavailable' && item.reason === 'not-selected',
      'Invalid unit progress reason',
    );
    return item;
  }
  assert.ok(
    scopes.includes(item.scope) &&
      integer(item.fileCount, fileLimit(item.scope)) &&
      item.fileCount > 0,
    'Invalid unit progress inventory',
  );
  if (item.status === 'unavailable') {
    assert.ok(
      ['not-observed', 'invalid', 'unsafe'].includes(item.reason),
      'Invalid unit progress reason',
    );
  } else {
    assert.ok(
      ['partial', 'complete'].includes(item.status) &&
        integer(item.fileIndex, item.fileCount) &&
        item.fileIndex > 0 &&
        ['running', 'completed'].includes(item.fileState) &&
        integer(item.completedFiles, item.fileCount) &&
        integer(item.completedTests, 1000000) &&
        integer(item.reporterElapsedMs, 480000) &&
        integer(item.fileDurationMs, 480000),
      'Invalid unit progress scalars',
    );
    assert.ok(
      item.status !== 'complete' ||
        (item.completedFiles === item.fileCount && item.fileState === 'completed'),
      'Invalid unit progress completion',
    );
  }
  return item;
}

export function parseProgress(text) {
  assert.ok(
    typeof text === 'string' && text.length <= cap && Buffer.byteLength(text) <= cap,
    'Unit progress bound exceeded',
  );
  return validateProgress(JSON.parse(text));
}

function ownedDirectory(directory) {
  const info = fs.lstatSync(directory);
  assert.ok(
    info.isDirectory() &&
      !info.isSymbolicLink() &&
      fs.realpathSync(directory) === directory &&
      info.uid === process.getuid() &&
      (info.mode & 0o777) === 0o700,
    'Unsafe unit progress directory',
  );
}
function ownedFile(info) {
  assert.ok(
    info.isFile() &&
      info.nlink === 1 &&
      info.uid === process.getuid() &&
      (info.mode & 0o777) === 0o600 &&
      info.size <= cap,
    'Unsafe unit progress file',
  );
}

// Parent opens and retains the original descriptors before spawning anything.
// A child path replacement cannot redirect reads, and only 513 bytes are read.
export function parentProgress(directory, selected, before) {
  ownedDirectory(directory);
  const records = new Map();
  for (const scope of selected) {
    const fileCount = progressFiles(scope, before).length;
    const file = path.join(directory, `${scope}.json`);
    const fd = fs.openSync(
      file,
      fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_RDWR | fs.constants.O_NOFOLLOW,
      0o600,
    );
    const info = fs.fstatSync(fd);
    records.set(scope, { fd, file, fileCount, ino: info.ino, dev: info.dev });
  }
  return {
    read(scope) {
      const record =
        typeof scope === 'string' && scopes.includes(scope) ? records.get(scope) : undefined;
      if (!record) return { status: 'unavailable', scope: 'unknown', reason: 'not-selected' };
      const unavailable = (reason) => ({
        status: 'unavailable',
        scope,
        fileCount: record.fileCount,
        reason,
      });
      try {
        ownedDirectory(directory);
        const info = fs.lstatSync(record.file);
        ownedFile(info);
        assert.ok(
          info.ino === record.ino && info.dev === record.dev,
          'Replaced unit progress file',
        );
        ownedFile(fs.fstatSync(record.fd));
      } catch {
        return unavailable('unsafe');
      }
      const buffer = Buffer.alloc(cap + 1);
      try {
        const bytes = fs.readSync(record.fd, buffer, 0, buffer.length, 0);
        if (!bytes) return unavailable('not-observed');
        assert.ok(bytes <= cap, 'Unit progress bound exceeded');
        const snapshot = parseProgress(buffer.subarray(0, bytes).toString('utf8'));
        assert.ok(
          snapshot.scope === scope &&
            snapshot.fileCount === record.fileCount &&
            snapshot.status !== 'unavailable',
          'Unit progress inventory mismatch',
        );
        return snapshot;
      } catch {
        return unavailable('invalid');
      }
    },
    close() {
      for (const { fd } of records.values()) fs.closeSync(fd);
    },
  };
}

// The reporter writes one fixed-size scalar snapshot, not an event log. File
// names, titles, assertions, messages and raw events never enter this file.
export function reporterProgress(directory, scope, before = false) {
  if (!directory) return;
  ownedDirectory(directory);
  assert.ok(scopes.includes(scope), 'Invalid unit progress scope');
  const file = path.join(directory, `${scope}.json`);
  const fd = fs.openSync(
    file,
    fs.constants.O_WRONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK,
  );
  try {
    ownedFile(fs.fstatSync(fd));
  } catch (error) {
    fs.closeSync(fd);
    throw error;
  }
  const files = progressFiles(scope, before);
  const completed = new Set();
  const started = performance.now();
  let snapshot;
  let completedTests = 0;
  function store() {
    if (!snapshot) return;
    snapshot.reporterElapsedMs = Math.ceil(performance.now() - started);
    snapshot.completedTests = completedTests;
    const text = JSON.stringify(validateProgress(snapshot));
    assert.ok(text.length <= cap && Buffer.byteLength(text) <= cap, 'Unit progress bound exceeded');
    fs.writeSync(fd, text, 0, 'utf8');
    fs.ftruncateSync(fd, Buffer.byteLength(text));
  }
  return {
    observe(type, file, suite, duration) {
      if (type === 'test:pass' || type === 'test:fail') {
        if (!suite) {
          completedTests++;
          store();
        }
      }
      if (typeof file !== 'string' || file.length > 4096) return;
      const index = files.findIndex((name) => file.endsWith(`/${name}`));
      if (index < 0) return;
      if (type === 'test:dequeue' && !completed.has(index) && snapshot?.fileIndex !== index + 1) {
        snapshot = {
          status: 'partial',
          scope,
          fileIndex: index + 1,
          fileCount: files.length,
          fileState: 'running',
          completedFiles: completed.size,
          completedTests,
          reporterElapsedMs: 0,
          fileDurationMs: 0,
        };
        store();
      } else if (type === 'test:summary') {
        if (completed.has(index) || !Number.isFinite(duration) || duration < 0 || duration > 480000)
          return;
        completed.add(index);
        snapshot = {
          status: 'partial',
          scope,
          fileIndex: index + 1,
          fileCount: files.length,
          fileState: 'completed',
          completedFiles: completed.size,
          completedTests,
          reporterElapsedMs: 0,
          fileDurationMs: Math.ceil(duration),
        };
        store();
      }
    },
    finish(success) {
      if (snapshot && success && completed.size === files.length) snapshot.status = 'complete';
      store();
    },
    close() {
      fs.closeSync(fd);
    },
  };
}
