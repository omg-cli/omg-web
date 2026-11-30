import { Schema } from 'effect';
import { createRemoteJWKSet, importPKCS8, jwtVerify, SignJWT, type JWTVerifyGetKey } from 'jose';
import { SITE_HOSTNAME } from '../../../shared/public-site.ts';
import { discardResponseBody, readLimitedText } from './sources.ts';

const issuer = 'https://token.actions.githubusercontent.com';
const keys = createRemoteJWKSet(new URL('/.well-known/jwks', issuer), { timeoutDuration: 4000 });
const workflow = 'omg-cli/omg-web/.github/workflows/cve-package-refresh.yml@refs/heads/main';
const audience = `https://cve.${SITE_HOSTNAME}/internal/package-refresh`;
const refreshEvents = ['schedule', 'workflow_dispatch', 'workflow_run'];
const installationToken = /^ghs_[A-Za-z0-9._-]{20,2044}$/u;
const installationGrant = Schema.parseJson(
  Schema.Struct({
    token: Schema.String.pipe(Schema.pattern(installationToken)),
    expires_at: Schema.String,
  })
);

export async function packageRefreshCredential(request: Request, resolver: JWTVerifyGetKey = keys) {
  const token = request.headers.get('Authorization');

  if (
    !token ||
    token.length > 8192 ||
    !/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/u.test(token)
  ) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(token.slice(7), resolver, {
      algorithms: ['RS256'],
      issuer,
      audience,
      maxTokenAge: '5 minutes',
      requiredClaims: ['exp'],
    });

    if (
      payload['repository_id'] !== '1161300201' ||
      payload['workflow_ref'] !== workflow ||
      payload['ref'] !== 'refs/heads/main' ||
      payload['runner_environment'] !== 'github-hosted' ||
      !refreshEvents.some(event => event === payload['event_name'])
    ) {
      return null;
    }

    const credential = await readLimitedText(new Response(request.body), 2048);

    return installationToken.test(credential) ? credential : null;
  } catch {
    return null;
  }
}

export async function scheduledPackageCredential(
  clientId: string | undefined,
  installationId: string | undefined,
  privateKey: string | undefined,
  fetcher = fetch
) {
  if (!clientId && !installationId && !privateKey) return undefined;

  if (
    !clientId ||
    !/^[a-zA-Z0-9.-]{1,128}$/u.test(clientId) ||
    !installationId ||
    !/^[1-9]\d{0,19}$/u.test(installationId) ||
    !privateKey ||
    privateKey.length > 8192
  ) {
    throw new Error('Invalid package refresh GitHub App configuration');
  }

  const signer = await importPKCS8(privateKey.trim(), 'RS256');
  const now = Math.floor(Date.now() / 1000);
  const assertion = await new SignJWT({})
    .setProtectedHeader({ alg: 'RS256' })
    .setIssuer(clientId)
    .setIssuedAt(now - 60)
    .setExpirationTime(now + 300)
    .sign(signer);
  const response = await fetcher(
    `https://api.github.com/app/installations/${installationId}/access_tokens`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${assertion}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
        'User-Agent': 'OMG-Advisory-Intake',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: JSON.stringify({ repositories: ['omg-web'], permissions: { contents: 'read' } }),
      redirect: 'manual',
      signal: AbortSignal.timeout(10_000),
    }
  );

  if (response.status !== 201) {
    discardResponseBody(response);
    throw new Error(`GitHub App token exchange returned HTTP ${response.status}`);
  }

  const grant = Schema.decodeUnknownSync(installationGrant)(
    await readLimitedText(response, 32 * 1024)
  );
  const expires = Date.parse(grant.expires_at);

  if (!Number.isFinite(expires) || expires <= Date.now() + 60_000) {
    throw new Error('GitHub App token expires too soon');
  }

  return grant.token;
}
