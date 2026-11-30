import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { packageRefreshCredential } from '../src/package-refresh-auth.ts';

const refreshUrl = 'https://cve.getomg.dev/internal/package-refresh';
const issuer = 'https://token.actions.githubusercontent.com';
const workflow = 'omg-cli/omg-web/.github/workflows/cve-package-refresh.yml@refs/heads/main';
const credential = 'ghs_' + 'a'.repeat(36);

test('authorizes only GitHub identities for the trusted main-branch package refresh workflow', async () => {
  const { privateKey, publicKey } = await generateKeyPair('RS256', { extractable: true });
  const resolveKey = createLocalJWKSet({
    keys: [{ ...(await exportJWK(publicKey)), kid: 'fixture' }],
  });
  const sign = (
    workflowRef: string,
    audience: string,
    repositoryId: string,
    event: string,
    expires: string
  ) =>
    new SignJWT({
      repository_id: repositoryId,
      workflow_ref: workflowRef,
      ref: 'refs/heads/main',
      runner_environment: 'github-hosted',
      event_name: event,
    })
      .setProtectedHeader({ alg: 'RS256', kid: 'fixture' })
      .setIssuedAt()
      .setIssuer(issuer)
      .setAudience(audience)
      .setExpirationTime(expires)
      .sign(privateKey);
  const request = (identity: string, body = credential) =>
    new Request(refreshUrl, {
      method: 'POST',
      headers: { Authorization: `Bearer ${identity}` },
      body,
    });
  const accepted = await sign(workflow, refreshUrl, '1161300201', 'workflow_dispatch', '5m');
  const automated = await sign(workflow, refreshUrl, '1161300201', 'workflow_run', '5m');
  const scheduled = await sign(workflow, refreshUrl, '1161300201', 'schedule', '5m');

  assert.equal(await packageRefreshCredential(request(accepted), resolveKey), credential);
  assert.equal(await packageRefreshCredential(request(automated), resolveKey), credential);
  assert.equal(await packageRefreshCredential(request(scheduled), resolveKey), credential);
  assert.equal(
    await packageRefreshCredential(request(accepted, 'github_pat_unscoped'), resolveKey),
    null
  );
  assert.equal(
    await packageRefreshCredential(request(accepted, 'x'.repeat(2050)), resolveKey),
    null
  );

  const rejected = await Promise.all([
    sign(
      workflow.replace('@refs/heads/main', '@refs/heads/alternate'),
      refreshUrl,
      '1161300201',
      'schedule',
      '5m'
    ),
    sign(workflow, 'https://other.example/', '1161300201', 'schedule', '5m'),
    sign(workflow, refreshUrl, '42', 'schedule', '5m'),
    sign(workflow, refreshUrl, '1161300201', 'pull_request', '5m'),
    sign(workflow, refreshUrl, '1161300201', 'schedule', '1m ago'),
  ]);
  for (const identity of rejected) {
    const unauthenticated = request(identity);
    assert.equal(await packageRefreshCredential(unauthenticated, resolveKey), null);
    assert.equal(unauthenticated.bodyUsed, false);
  }
});
