import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { waitForHealth } from './health.mjs';
import {
  accountId,
  activeVersion,
  assertProductionCi,
  assertProductionWorkflow,
  repository,
} from './validation.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const targets = {
  api: {
    name: 'omg-saas',
    config: 'workers/api/wrangler.toml',
    prefix: 'workers/api',
    origin: 'https://omg-api.latham.cloud',
  },
  site: {
    name: 'omgsveltesite-website-prod-dlaqgfttmir2ky5x',
    config: 'site/wrangler.production.jsonc',
    prefix: 'site',
    origin: 'https://getomg.dev',
  },
};
const { values } = parseArgs({
  options: {
    'ci-run': { type: 'string' },
    target: { type: 'string' },
    'dry-run': { type: 'boolean' },
    'check-access': { type: 'boolean' },
    deploy: { type: 'boolean' },
    help: { type: 'boolean' },
  },
});
if (values.help) {
  process.stdout.write(
    'Usage: npm run release:production -- --target <api|site> --ci-run <run-id> [--dry-run | --deploy]\n' +
      'Deploys run in the Production release workflow in GitHub Actions.\n' +
      'With no switch, verify the selected CI result only.\n'
  );
  process.exit(0);
}
const runId = values['ci-run'];
assert.match(runId ?? '', /^[1-9]\d*$/, '--ci-run is required');
assert.ok(Object.hasOwn(targets, values.target ?? ''), '--target must be api or site');
assert.ok(
  [values['dry-run'], values['check-access'], values.deploy].filter(Boolean).length <= 1,
  'Choose one production release mode'
);
const target = targets[values.target];

function command(executable, args, { cwd = root, env = process.env, timeout = 120_000 } = {}) {
  const result = spawnSync(executable, args, {
    cwd,
    env,
    timeout,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, `${executable} ${args[0]} failed:\n${result.stderr}`);
  return result.stdout;
}

function github(path) {
  return JSON.parse(command('gh', ['api', `repos/${repository}/${path}`]));
}

function verifiedAttempt(revision) {
  const path = `actions/runs/${runId}`;
  const run = github(path);
  assert.equal(String(run.id), runId, 'Unexpected CI run ID');
  assert.ok(Number.isSafeInteger(run.run_attempt) && run.run_attempt > 0, 'Invalid CI attempt');
  const { jobs } = github(`${path}/attempts/${run.run_attempt}/jobs?per_page=100`);
  assertProductionCi(run, jobs, revision);
  return run.run_attempt;
}

function assertPostgresBindings(version, workerName) {
  const bindings = version.resources.bindings;
  const binding = name => bindings.find(entry => entry.name === name);
  assert.equal(binding('DEPLOYMENT_STAGE')?.text, 'prod', 'Expected the production stage');
  assert.equal(binding('DB_BACKEND')?.text, 'postgres', 'Production must use PostgreSQL');
  assert.equal(binding('HYPERDRIVE')?.id, '887f3a75bde54f119d244cd32a8eb7da', 'Wrong Hyperdrive');
  assert.equal(
    binding('CF_VERSION_METADATA')?.type,
    'version_metadata',
    'Missing version metadata'
  );
  if (workerName === targets.site.name) {
    assert.equal(binding('LICENSING_API')?.service, targets.api.name, 'Wrong licensing API');
  }
}

function getWorker(path) {
  return fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/workers/scripts/${path}`,
    {
      headers: { Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}` },
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
    }
  );
}

const revision = command('git', ['--no-replace-objects', 'rev-parse', '--verify', 'HEAD']).trim();
assert.match(revision, /^[a-f0-9]{40}$/, 'Expected a full Git commit ID');
if (values.deploy || values['check-access']) assertProductionWorkflow(process.env, revision);
const attempt = verifiedAttempt(revision);
process.stdout.write(`[production] CI ${runId} attempt ${attempt} passed for ${revision}\n`);

if (values['check-access']) {
  for (const worker of Object.values(targets)) {
    const response = await getWorker(`${worker.name}/deployments`);
    assert.equal(response.status, 200, `Production token cannot read ${worker.name}`);
    const current = activeVersion((await response.json()).result.deployments);
    const metadata = await getWorker(`${worker.name}/versions/${current.versionId}`);
    assert.equal(metadata.status, 200, `Cannot read the active version of ${worker.name}`);
    assertPostgresBindings((await metadata.json()).result, worker.name);
    process.stdout.write(`[production] ${worker.name} accessible on PostgreSQL\n`);
  }
  const staging = await getWorker('omg-saas-staging/deployments');
  assert.ok(
    [401, 403, 404].includes(staging.status),
    'Production token can access the staging API'
  );
  process.stdout.write('[production] staging API access denied\n');
  process.exit(0);
}

if (!values.deploy && !values['dry-run']) process.exit(0);
const npmCli = process.env.npm_execpath;
assert.ok(npmCli, 'Run this command through the pinned npm');
const temporaryRoot = resolve(tmpdir());
const scratch = await mkdtemp(join(temporaryRoot, 'omg-web-production-'));
assert.equal(dirname(scratch), temporaryRoot);
const build = join(scratch, 'source');
const archive = join(scratch, 'source.tar');
const buildEnv = { ...process.env };
delete buildEnv.CLOUDFLARE_API_TOKEN;
delete buildEnv.GH_TOKEN;
delete buildEnv.GITHUB_TOKEN;
const env = {
  ...buildEnv,
  CLOUDFLARE_API_TOKEN: values.deploy ? process.env.CLOUDFLARE_API_TOKEN : '',
  CLOUDFLARE_ACCOUNT_ID: accountId,
  WRANGLER_SEND_METRICS: 'false',
  NO_COLOR: '1',
};
const wrangler = join(build, 'node_modules/wrangler/bin/wrangler.js');
const targetArgs = ['--config', target.config, '--name', target.name];
function workerCommand(args) {
  return command(process.execPath, [wrangler, ...args, ...targetArgs], {
    cwd: build,
    env,
    timeout: 300_000,
  });
}

try {
  // Export the verified commit so checkout edits and existing build outputs cannot enter the upload.
  await mkdir(build);
  command('git', ['--no-replace-objects', 'archive', '--format=tar', '-o', archive, revision]);
  command('tar', ['-xf', archive, '-C', build]);
  const manifest = JSON.parse(await readFile(join(build, 'package.json'), 'utf8'));
  const npm = args =>
    command(process.execPath, [npmCli, ...args], { cwd: build, env: buildEnv, timeout: 300_000 });
  assert.equal(`npm@${npm(['--version']).trim()}`, manifest.packageManager, 'Use the pinned npm');
  npm(['ci', '--audit=false']);
  npm(['ci', '--audit=false', '--prefix', target.prefix]);
  if (values.target === 'site') npm(['run', 'build:check', '--prefix', target.prefix]);

  assert.equal(verifiedAttempt(revision), attempt, 'CI was rerun during preparation');
  const message = `CI ${runId} attempt ${attempt}; PostgreSQL integration passed`;
  const upload = ['versions', 'upload', '--tag', revision, '--keep-vars', '--message', message];
  if (values['dry-run']) {
    workerCommand([...upload, '--dry-run']);
    process.stdout.write(`[production] ${target.name} dry-run passed for ${revision}\n`);
  } else {
    const active = () =>
      activeVersion(JSON.parse(workerCommand(['deployments', 'list', '--json'])));
    const getVersion = id => JSON.parse(workerCommand(['versions', 'view', id, '--json']));
    const before = active();
    let previous = null;
    try {
      previous = getVersion(before.versionId);
      assertPostgresBindings(previous, target.name);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (!msg.includes('100146')) throw error;
      process.stdout.write(
        `[production] Previous version ${before.versionId} metadata was pruned by Cloudflare (100146); validating new upload only\n`
      );
    }

    const uploaded = workerCommand(upload).match(/^Worker Version ID: ([a-f0-9-]{36})\s*$/m)?.[1];
    assert.ok(uploaded, 'Wrangler did not return the uploaded version ID');
    const version = getVersion(uploaded);
    assert.equal(version.id, uploaded, 'Unexpected uploaded version ID');
    assert.equal(version.annotations?.['workers/tag'], revision, 'Uploaded source tag differs');
    assertPostgresBindings(version, target.name);
    assert.equal(verifiedAttempt(revision), attempt, 'CI was rerun before promotion');
    assert.deepEqual(active(), before, 'Production deployment changed before promotion');

    process.stdout.write(
      `[production] ${target.name} version ${uploaded}; previous ${before.versionId}\n`
    );
    workerCommand(['versions', 'deploy', `${uploaded}@100%`, '--yes', '--message', message]);
    const deployed = active();
    assert.equal(deployed.versionId, uploaded, 'Production did not activate the verified version');
    await waitForHealth({
      origin: target.origin,
      revision,
      versionId: uploaded,
      previous: { ...before, tag: previous?.annotations?.['workers/tag'] },
    });
    process.stdout.write(
      `[production] ${target.name} healthy at deployment ${deployed.deploymentId}\n`
    );
  }
} finally {
  await rm(scratch, { recursive: true, force: true, maxRetries: 3 });
}
