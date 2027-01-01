import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const wrapper = fileURLToPath(new URL('../../site/alchemy.environment.mjs', import.meta.url));
const manifest = JSON.parse(
  readFileSync(new URL('../../site/package.json', import.meta.url), 'utf8')
);

test('site Alchemy commands delegate to the stage-aware wrapper', () => {
  for (const command of ['dev', 'plan', 'destroy']) {
    assert.equal(manifest.scripts[command], `node alchemy.environment.mjs ${command}`);
  }
  for (const command of Object.values(manifest.scripts)) {
    assert.doesNotMatch(command, /^(?:npx(?: --no-install)? )?alchemy(?: |$)/u);
  }
});

for (const [args, message] of [
  [['plan'], '--stage must be exactly'],
  [['plan', '--stage', 'staging'], '--stage must be exactly'],
  [['plan', '--stage=shadow', '--stage=prod'], '--stage must be exactly'],
  [['deploy', '--stage=prod'], 'use npm run release:production'],
  [['deploy', '--stage=shadow'], 'non-interactive deploy requires --yes'],
  [['plan', '--stage=shadow'], 'PRODUCTION_GITHUB_CLIENT_ID must be injected'],
]) {
  test(`refuses unready Alchemy command: ${args.join(' ')}`, () => {
    const sentinel = 'synthetic-account-value-never-print';
    const run = spawnSync(process.execPath, [wrapper, ...args], {
      encoding: 'utf8',
      env: { PATH: '', CLOUDFLARE_ACCOUNT_ID: sentinel },
      timeout: 5000,
    });
    assert.equal(run.status, 1);
    assert.ok(run.stderr.includes(message), run.stderr);
    assert.ok(!(run.stdout + run.stderr).includes(sentinel));
  });
}
