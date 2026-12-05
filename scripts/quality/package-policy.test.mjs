import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, mkdir, readFile, writeFile, rm, readdir, rename } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import test from 'node:test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const policies = {
  minimumReleaseAge: '1440',
  minimumReleaseAgeStrict: 'true',
  minimumReleaseAgeIgnoreMissingTime: 'false',
  verifyDepsBeforeRun: 'error',
  strictPeerDependencies: 'true',
  autoInstallPeers: 'false',
};
const settings = Object.entries(policies).map(([key, value]) => `${key}: ${value}`);
const env = Object.fromEntries(
  Object.entries(process.env).filter(
    ([key]) => !/^(npm_|pnpm_|https?_proxy$|all_proxy$|no_proxy$)/i.test(key),
  ),
);
const pnpm = process.env.npm_execpath || 'pnpm';

async function command(cwd, args, { executable = pnpm, deadlineMs = 12_000 } = {}) {
  const child = spawn(executable, args, {
    cwd,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: process.platform !== 'win32',
  });
  let output = '';
  let reason;
  const stop = () => {
    if (process.platform === 'win32') child.kill('SIGKILL');
    else {
      try {
        process.kill(-child.pid, 'SIGKILL');
      } catch (error) {
        if (error.code !== 'ESRCH') throw error;
      }
    }
  };
  const timer = setTimeout(() => {
    reason = 'deadline';
    stop();
  }, deadlineMs);
  for (const stream of [child.stdout, child.stderr])
    stream.on('data', (chunk) => {
      output += chunk.toString();
      if (Buffer.byteLength(output) > 32_768) {
        reason = 'output budget';
        stop();
      }
    });
  try {
    const [code, signal] = await once(child, 'close');
    assert.equal(reason, undefined, `pnpm exceeded ${reason}`);
    assert.equal(signal, null, output);
    return { code, output };
  } finally {
    clearTimeout(timer);
  }
}

// A finite ustar/gzip package, built with Node only; no npm publish or external tar executable.
function tarball(name) {
  const body = Buffer.from(JSON.stringify({ name, version: '1.0.0' }) + '\n');
  const header = Buffer.alloc(512);
  const field = (offset, size, value) => header.write(value, offset, size, 'ascii');
  field(0, 100, 'package/package.json');
  for (const [offset, size, value] of [
    [100, 8, 0o644],
    [108, 8, 0],
    [116, 8, 0],
    [124, 12, body.length],
    [136, 12, 0],
  ]) {
    field(offset, size, value.toString(8).padStart(size - 1, '0') + '\0');
  }
  header.fill(32, 148, 156);
  field(156, 1, '0');
  field(257, 6, 'ustar\0');
  field(263, 2, '00');
  const sum = header.reduce((total, value) => total + value, 0);
  field(148, 8, sum.toString(8).padStart(6, '0') + '\0 ');
  return gzipSync(
    Buffer.concat([header, body, Buffer.alloc(((512 - (body.length % 512)) % 512) + 1024)]),
  );
}

async function registry(t) {
  const packages = new Map(
    ['old', 'young', 'missing', 'invalid'].map((kind) => {
      const name = `rielia-policy-${kind}`;
      return [name, { kind, tar: tarball(name) }];
    }),
  );
  let requests = 0,
    bytes = 0;
  const server = createServer((req, res) => {
    requests++;
    const name = req.url.slice(1).replace(/\.tgz$/, '');
    const pkg = packages.get(name);
    if (requests > 64 || req.method !== 'GET' || !pkg) {
      res.writeHead(400).end();
      return;
    }
    let data;
    if (req.url.endsWith('.tgz')) data = pkg.tar;
    else {
      const version = {
        name,
        version: '1.0.0',
        dist: {
          tarball: `${origin}/${name}.tgz`,
          integrity: 'sha512-' + createHash('sha512').update(pkg.tar).digest('base64'),
        },
      };
      const doc = { name, 'dist-tags': { latest: '1.0.0' }, versions: { '1.0.0': version } };
      if (pkg.kind !== 'missing')
        doc.time = {
          '1.0.0':
            pkg.kind === 'old'
              ? '2000-01-01T00:00:00.000Z'
              : pkg.kind === 'young'
                ? new Date().toISOString()
                : 'not-a-date',
        };
      data = Buffer.from(JSON.stringify(doc));
    }
    bytes += data.length;
    if (bytes > 65_536) {
      res.writeHead(500).end();
      return;
    }
    res.setHeader('Connection', 'close');
    res.end(data);
  });
  server.requestTimeout = 2_000;
  server.headersTimeout = 2_000;
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const origin = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    assert(!server.listening);
    assert(requests <= 64 && bytes <= 65_536, 'finite local registry budget');
  });
  return { origin, requests: () => requests };
}

async function fixture(t, origin, kind, overrides = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'rielia-package-policy-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(
    join(dir, 'package.json'),
    JSON.stringify({
      private: true,
      packageManager: 'pnpm@12.15.0',
      dependencies: { [`rielia-policy-${kind}`]: '1.0.0' },
      scripts: { witness: `node -e "require('fs').writeFileSync('executed', 'yes')"` },
    }),
  );
  const effective = { ...policies, ...overrides };
  await writeFile(
    join(dir, 'pnpm-workspace.yaml'),
    [
      'packages: []',
      ...Object.entries(effective).map(([k, v]) => `${k}: ${v}`),
      'allowBuilds: {}',
      `registry: ${origin}`,
      `storeDir: ${JSON.stringify(join(dir, '.store'))}`,
      'fetchRetries: 0',
      'fetchTimeout: 2000',
      'networkConcurrency: 1',
      'childConcurrency: 1',
    ].join('\n') + '\n',
  );
  return dir;
}

const install = (dir) => command(dir, ['install', '--ignore-scripts']);
const ok = (result) => assert.equal(result.code, 0, result.output);

test('ordinary root/unit/OpenAPI configs commit the same package policy', async () => {
  assert.equal(process.versions.node, '24.22.1');
  assert.equal((await command(root, ['--version'])).output.trim(), '12.15.0');
  for (const relative of ['.', 'scripts/unit/tools', 'scripts/openapi/tools']) {
    const cwd = resolve(root, relative);
    const text = await readFile(join(cwd, 'pnpm-workspace.yaml'), 'utf8');
    for (const line of settings) assert(text.split('\n').includes(line), `${relative}: ${line}`);
    for (const [key, value] of Object.entries(policies)) {
      const cliKey = key.replace(/[A-Z]/g, (char) => '-' + char.toLowerCase());
      const actual = await command(cwd, ['config', 'get', cliKey]);
      ok(actual);
      assert.equal(actual.output.trim(), value, relative + ': ' + cliKey);
    }
  }
});

test(
  'real pnpm rejects young releases and absent time fields; weakened controls distinguish policy',
  { timeout: 60_000 },
  async (t) => {
    const local = await registry(t);
    const old = await fixture(t, local.origin, 'old');
    ok(await install(old));
    for (const kind of ['young', 'missing']) {
      const dir = await fixture(t, local.origin, kind);
      const result = await install(dir);
      t.diagnostic(
        JSON.stringify({
          kind,
          code: result.code,
          diagnostic: result.output.match(/ERR_PNPM_[A-Z_]+/)?.[0],
        }),
      );
      assert.notEqual(result.code, 0, `${kind} must reject`);
      assert.match(
        result.output,
        kind === 'young' ? /ERR_PNPM_NO_MATURE_MATCHING_VERSION/ : /ERR_PNPM_MISSING_TIME/,
      );
      const weak = await fixture(t, local.origin, kind, {
        minimumReleaseAge: '0',
        minimumReleaseAgeStrict: 'false',
        minimumReleaseAgeIgnoreMissingTime: 'true',
      });
      ok(await install(weak));
    }
  },
);

test(
  'verify-before-run:error rejects isolated inconsistent installed state without install',
  { timeout: 30_000 },
  async (t) => {
    const local = await registry(t);
    const dir = await fixture(t, local.origin, 'old');
    ok(await install(dir));
    ok(await command(dir, ['run', 'witness']));
    assert.equal(await readFile(join(dir, 'executed'), 'utf8'), 'yes');
    await rm(join(dir, 'executed'));
    const lock = join(dir, 'node_modules/.pnpm/lock.yaml');
    const pristine = await readFile(lock);
    await rename(join(dir, 'node_modules'), join(dir, 'installed-backup'));
    await mkdir(join(dir, 'node_modules/.pnpm'), { recursive: true });
    await writeFile(lock, 'lockfileVersion: 9.0\nimporters: {}\n');
    const corrupt = await readFile(lock);
    const before = local.requests();
    const rejected = await command(dir, ['run', 'witness']);
    t.diagnostic(
      JSON.stringify({
        verify: true,
        code: rejected.code,
        diagnostic: rejected.output.match(/ERR_PNPM_[A-Z_]+/)?.[0],
      }),
    );
    assert.notEqual(rejected.code, 0, rejected.output);
    assert.match(rejected.output, /ERR_PNPM_VERIFY_DEPS_BEFORE_RUN/);
    assert(!(await readdir(dir)).includes('executed'));
    assert.deepEqual(await readFile(lock), corrupt);
    assert.equal(local.requests(), before, 'no automatic network/install');
    const policy = join(dir, 'pnpm-workspace.yaml');
    const strict = await readFile(policy, 'utf8');
    await writeFile(
      policy,
      strict.replace('verifyDepsBeforeRun: error', 'verifyDepsBeforeRun: false'),
    );
    ok(await command(dir, ['run', 'witness']));
    assert.equal(await readFile(join(dir, 'executed'), 'utf8'), 'yes');
    assert.deepEqual(await readFile(lock), corrupt, 'weakened run did not repair installed state');
    await writeFile(policy, strict);
    await rm(join(dir, 'node_modules'), { recursive: true });
    await rename(join(dir, 'installed-backup'), join(dir, 'node_modules'));
    assert.deepEqual(await readFile(lock), pristine);
    await rm(join(dir, 'executed'));
    ok(await command(dir, ['run', 'witness']));
    assert.equal(await readFile(join(dir, 'executed'), 'utf8'), 'yes');
  },
);

// Coordinator-owned pnpm12.15 debt: this records acceptance, never a successful rejection.
// Revisit on the next approved pnpm update or alternate-registry proposal. If fixed upstream,
// retire this characterization and require rejection; never weaken policy to restore acceptance.
test(
  'known pnpm12.15 limitation: malformed version timestamp is accepted despite strict age policy',
  { timeout: 20_000 },
  async (t) => {
    const local = await registry(t);
    const dir = await fixture(t, local.origin, 'invalid');
    const observed = await install(dir);
    t.diagnostic(
      'KNOWN LIMITATION: not-a-date publication timestamp installs; no universal age guarantee.',
    );
    assert.equal(
      observed.code,
      0,
      'If pnpm now rejects this input, retire the owned limitation and add a rejection regression.',
    );
  },
);

test(
  'policy command budget failures reap children and release their pipes/timers',
  { timeout: 10_000 },
  async () => {
    await assert.rejects(
      command(root, ['-e', 'setInterval(() => {}, 1000)'], {
        executable: process.execPath,
        deadlineMs: 150,
      }),
      /pnpm exceeded deadline/,
    );
    await assert.rejects(
      command(root, ['-e', 'process.stdout.write("x".repeat(40000))'], {
        executable: process.execPath,
      }),
      /pnpm exceeded output budget/,
    );
    const after = await command(root, ['-e', 'console.log("recovered")'], {
      executable: process.execPath,
    });
    ok(after);
    assert.equal(after.output.trim(), 'recovered');
  },
);
