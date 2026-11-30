import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createLocalJWKSet,
  exportJWK,
  exportPKCS8,
  generateKeyPair,
  jwtVerify,
  SignJWT,
} from 'jose';
import {
  packageRefreshCredential,
  scheduledPackageCredential,
} from '../src/package-refresh-auth.ts';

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

test('scheduled intake mints a short-lived token for only its configured GitHub App installation', async () => {
  const { privateKey, publicKey } = await generateKeyPair('RS256', { extractable: true });
  const pem = await exportPKCS8(privateKey);
  const identity = 'Iv1.public-fixture';
  const installation = '1234';
  const verified = await scheduledPackageCredential(
    identity,
    installation,
    pem,
    async (url, init) => {
      assert.equal(url, 'https://api.github.com/app/installations/1234/access_tokens');
      assert.equal(init?.method, 'POST');
      assert.equal(init?.redirect, 'manual');
      assert.deepEqual(JSON.parse(String(init.body)), {
        repositories: ['omg-web'],
        permissions: { contents: 'read' },
      });
      const headers = new Headers(init.headers);

      assert.equal(headers.get('user-agent'), 'OMG-Advisory-Intake');
      const authorization = headers.get('authorization');

      assert.ok(authorization && authorization.startsWith('Bearer '));
      const signed = await jwtVerify(authorization.slice(7), publicKey, {
        algorithms: ['RS256'],
        issuer: identity,
        maxTokenAge: '2 minutes',
      });

      assert.ok(signed.payload.exp && signed.payload.iat);
      assert.equal(signed.payload.exp - signed.payload.iat, 360);

      return Response.json(
        { token: credential, expires_at: new Date(Date.now() + 60 * 60_000).toISOString() },
        { status: 201 }
      );
    }
  );

  assert.equal(verified, credential);
});

test('a partially configured scheduled GitHub App fails before requesting any credential', async () => {
  let exchanges = 0;
  const unexpected = async () => {
    exchanges++;
    throw new Error('unexpected token exchange');
  };

  assert.equal(
    await scheduledPackageCredential(undefined, undefined, undefined, unexpected),
    undefined
  );
  await assert.rejects(
    scheduledPackageCredential('Iv1.fixture', '123/escape', 'fixture-key', unexpected),
    /Invalid package refresh GitHub App configuration/u
  );
  assert.equal(exchanges, 0);
});
