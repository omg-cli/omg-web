import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { SITE_HOSTNAME } from '../../../shared/public-site.ts';
import { readLimitedText } from './sources.ts';

const issuer = 'https://token.actions.githubusercontent.com';
const keys = createRemoteJWKSet(new URL('/.well-known/jwks', issuer), { timeoutDuration: 4000 });
const workflow = 'omg-cli/omg-web/.github/workflows/cve-package-refresh.yml@refs/heads/main';
const audience = `https://cve.${SITE_HOSTNAME}/internal/package-refresh`;
const refreshEvents = ['schedule', 'workflow_dispatch', 'workflow_run'];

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

    return /^ghs_[A-Za-z0-9._-]{20,2044}$/u.test(credential) ? credential : null;
  } catch {
    return null;
  }
}
