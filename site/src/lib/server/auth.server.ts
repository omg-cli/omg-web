import { error, redirect } from '@sveltejs/kit';
import { betterAuth } from 'better-auth';
import { createAccessControl } from 'better-auth/plugins/access';
import { oAuthProxy } from 'better-auth/plugins/oauth-proxy';
import { organization } from 'better-auth/plugins/organization';
import { Exit, Schema } from 'effect';
import { ACCOUNT_ORIGIN } from '../../../../shared/public-site';
import type { WebsiteEnv } from '../../../alchemy.run';
import { sendOrganizationInvitationEmail } from './organization-invitation-email.server';
import { loadOrganizationMembershipLimit } from './organization-workspace.server';

const STAGING_ORIGIN = `https://staging.${new URL(ACCOUNT_ORIGIN).hostname}`;

export function parseServerDate(
  timestamp: Date | number | string,
  message = 'Session unavailable'
): Date {
  const date = timestamp instanceof Date ? timestamp : new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    error(500, message);
  }
  return date;
}

function oauthProxyConfiguration(
  env: Partial<Pick<WebsiteEnv, 'DEPLOYMENT_STAGE' | 'OAUTH_PROXY_SECRET'>>,
  requestUrl: URL
) {
  const staging = env.DEPLOYMENT_STAGE === 'staging';
  const secret = env.OAUTH_PROXY_SECRET;
  if (staging && (requestUrl.origin !== STAGING_ORIGIN || !secret)) {
    error(503, 'Authentication service unavailable');
  }
  if (!secret) {
    return { plugins: [], trustedOrigins: [requestUrl.origin], callbackOrigin: requestUrl.origin };
  }
  const plugin = oAuthProxy({
    productionURL: ACCOUNT_ORIGIN,
    currentURL: staging ? STAGING_ORIGIN : ACCOUNT_ORIGIN,
    secret,
    maxAge: 30,
  });
  return {
    // Production exchanges GitHub codes but must never accept proxy profiles as sessions.
    // Remove endpoint registration itself, including the deprecated completion endpoint.
    plugins: [{ ...plugin, endpoints: staging ? plugin.endpoints : {} }],
    trustedOrigins: staging ? [STAGING_ORIGIN] : [requestUrl.origin, STAGING_ORIGIN],
    callbackOrigin: staging ? ACCOUNT_ORIGIN : requestUrl.origin,
  };
}

export type AuthEnvironment = Pick<
  WebsiteEnv,
  | 'BETTER_AUTH_SECRET'
  | 'DB'
  | 'GITHUB_CLIENT_ID'
  | 'GITHUB_CLIENT_SECRET'
  | 'LICENSING_API'
  | 'SVELTE_BFF_SECRET'
> &
  Partial<Pick<WebsiteEnv, 'DEPLOYMENT_STAGE' | 'OAUTH_PROXY_SECRET'>>;

interface AuthRateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface AuthRequestEvent {
  readonly platform: { readonly env: AuthEnvironment } | undefined;
  readonly request: { readonly headers: Headers };
  readonly url: URL;
}

interface AuthProviderSession {
  readonly session: {
    readonly expiresAt: Date;
  };
  readonly user: {
    readonly email: string;
    readonly emailVerified: boolean;
  };
}

export interface AuthSessionLookupInput {
  readonly env: AuthEnvironment;
  readonly headers: Headers;
  readonly requestUrl: URL;
}

interface RequestSession {
  readonly session: {
    readonly expiresAt: string;
  };
  readonly user: {
    readonly email: string;
    readonly emailVerified: boolean;
  };
}

type AuthSessionLookup = (input: AuthSessionLookupInput) => Promise<AuthProviderSession | null>;

const RATE_LIMIT_FAILURE_HEADERS = { 'Cache-Control': 'no-store' } as const;
const RATE_LIMITED_HEADERS = { ...RATE_LIMIT_FAILURE_HEADERS, 'Retry-After': '60' } as const;
const DEFAULT_AUTH_DESTINATION = '/dashboard/';
const organizationAccess = createAccessControl({
  organization: ['update', 'delete'],
  member: ['create', 'update', 'delete'],
  invitation: ['create', 'cancel'],
});
const bootstrapOnlyOrganizationRole = organizationAccess.newRole({
  organization: [],
  member: [],
  invitation: [],
});
const invitationOrganizationRole = organizationAccess.newRole({
  organization: [],
  member: ['update', 'delete'],
  invitation: ['create', 'cancel'],
});

async function lookupAuthSession({
  env,
  headers,
  requestUrl,
}: AuthSessionLookupInput): Promise<AuthProviderSession | null> {
  // Requests without any credentials cannot have a session. Avoid initializing
  // the database-backed provider for anonymous page navigation; all requests
  // carrying cookie or authorization headers still use provider validation.
  if (!headers.has('cookie') && !headers.has('authorization')) {
    return null;
  }
  const auth = createShadowAuth(env, requestUrl);
  return auth.api.getSession({ headers });
}

/**
 * Reads and serializes the current request's session without retaining per-user server state.
 *
 * @param event - Request-local platform, URL, and authentication headers.
 * @param lookup - Session provider seam; defaults to Better Auth.
 * @returns The minimal authenticated session fields used by routes, or `null` for an anonymous request.
 */
export async function getRequestSession(
  event: AuthRequestEvent,
  lookup: AuthSessionLookup = lookupAuthSession
): Promise<RequestSession | null> {
  const platform = event.platform;
  if (platform === undefined) {
    error(503, 'Authentication service unavailable');
  }

  const session = await lookup({
    env: platform.env,
    headers: event.request.headers,
    requestUrl: event.url,
  });
  if (session === null) {
    return null;
  }

  return {
    session: {
      expiresAt: parseServerDate(session.session.expiresAt).toISOString(),
    },
    user: {
      email: session.user.email,
      emailVerified: session.user.emailVerified,
    },
  };
}

/**
 * Keep post-auth navigation on the same-origin protected dashboard or admin surface.
 *
 * @param url - The current auth-entry URL, including an optional `next` query.
 * @returns A safe dashboard- or admin-relative destination.
 */
export function authEntryDestination(url: URL): string {
  const next = url.searchParams.get('next');
  if (
    next === null ||
    next.length === 0 ||
    next.length > 256 ||
    (!next.startsWith('/dashboard/') && !next.startsWith('/admin/')) ||
    next.includes('\\')
  ) {
    return DEFAULT_AUTH_DESTINATION;
  }
  return next;
}

export async function loadAuthEntry(event: AuthRequestEvent): Promise<{ readonly next: string }> {
  const next = authEntryDestination(event.url);
  const session = await getRequestSession(event);
  if (session !== null) {
    redirect(302, next);
  }

  return { next };
}

const GITHUB_CALLBACK_PATH = '/api/auth/callback/github';
const EMAIL_SIGN_IN_PATH = '/api/auth/sign-in/email';
const MAX_EMAIL_RATE_LIMIT_BODY_BYTES = 8 * 1024;

const SignInEmailBodySchema = Schema.Struct({
  email: Schema.String,
});

const AuthUserRevocationRowSchema = Schema.Struct({
  email: Schema.NonEmptyString,
  role: Schema.optional(Schema.NullOr(Schema.String)),
});

interface SiteSessionRevokePayload {
  action: 'revoke';
  email: string;
  betterAuthUserId: string;
  betterAuthSessionId?: string;
  role: 'admin' | 'user';
}

async function extractSignInEmailKey(request: Request): Promise<string | null> {
  try {
    const raw = await request.clone().text();
    if (raw.length === 0 || raw.length > MAX_EMAIL_RATE_LIMIT_BODY_BYTES) {
      return null;
    }
    const decoded = Schema.decodeUnknownExit(SignInEmailBodySchema)(JSON.parse(raw));
    if (Exit.isFailure(decoded)) {
      return null;
    }
    const normalized = decoded.value.email.trim().toLowerCase();
    if (normalized.length === 0 || normalized.length > 320) {
      return null;
    }
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalized));
    const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join(
      ''
    );
    return `sign-in:email:${hex}`;
  } catch {
    return null;
  }
}

export async function enforceAuthMutationRateLimit(
  request: Request,
  limiter: AuthRateLimiter
): Promise<Response | null> {
  const pathname = URL.parse(request.url)?.pathname ?? '';
  const isGithubCallback = request.method === 'GET' && pathname === GITHUB_CALLBACK_PATH;
  if (request.method !== 'POST' && !isGithubCallback) {
    return null;
  }

  const clientIp = request.headers.get('CF-Connecting-IP');
  if (clientIp === null) {
    return Response.json(
      { error: 'Authentication service unavailable' },
      { headers: RATE_LIMIT_FAILURE_HEADERS, status: 503 }
    );
  }

  try {
    const ipResult = await limiter.limit({ key: clientIp });
    if (!ipResult.success) {
      return Response.json(
        { error: 'Too many authentication attempts' },
        { headers: RATE_LIMITED_HEADERS, status: 429 }
      );
    }

    if (request.method === 'POST' && pathname === EMAIL_SIGN_IN_PATH) {
      const emailKey = await extractSignInEmailKey(request);
      if (emailKey !== null) {
        const emailResult = await limiter.limit({ key: emailKey });
        if (!emailResult.success) {
          return Response.json(
            { error: 'Too many authentication attempts' },
            { headers: RATE_LIMITED_HEADERS, status: 429 }
          );
        }
      }
    }

    return null;
  } catch {
    return Response.json(
      { error: 'Authentication service unavailable' },
      { headers: RATE_LIMIT_FAILURE_HEADERS, status: 503 }
    );
  }
}

export function createShadowAuth(env: AuthEnvironment, requestUrl: URL) {
  const proxy = oauthProxyConfiguration(env, requestUrl);
  return betterAuth({
    database: env.DB,
    secret: env.BETTER_AUTH_SECRET,
    baseURL: requestUrl.origin,
    trustedOrigins: proxy.trustedOrigins,
    advanced: {
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: 'lax',
        secure: true,
      },
    },
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      requireEmailVerification: true,
    },
    socialProviders: {
      github: {
        clientId: env.GITHUB_CLIENT_ID,
        clientSecret: env.DEPLOYMENT_STAGE === 'staging' ? '' : env.GITHUB_CLIENT_SECRET,
        redirectURI: `${proxy.callbackOrigin}/api/auth/callback/github`,
      },
    },
    user: {
      modelName: 'auth_user',
      fields: {
        emailVerified: 'email_verified',
        createdAt: 'created_at',
        updatedAt: 'updated_at',
      },
    },
    session: {
      modelName: 'auth_session',
      fields: {
        expiresAt: 'expires_at',
        createdAt: 'created_at',
        updatedAt: 'updated_at',
        ipAddress: 'ip_address',
        userAgent: 'user_agent',
        userId: 'user_id',
      },
    },
    account: {
      modelName: 'auth_account',
      fields: {
        accountId: 'account_id',
        providerId: 'provider_id',
        userId: 'user_id',
        accessToken: 'access_token',
        refreshToken: 'refresh_token',
        idToken: 'id_token',
        accessTokenExpiresAt: 'access_token_expires_at',
        refreshTokenExpiresAt: 'refresh_token_expires_at',
        createdAt: 'created_at',
        updatedAt: 'updated_at',
      },
    },
    verification: {
      modelName: 'auth_verification',
      fields: {
        expiresAt: 'expires_at',
        createdAt: 'created_at',
        updatedAt: 'updated_at',
      },
    },
    databaseHooks: {
      session: {
        delete: {
          after: async session => {
            if (!env.SVELTE_BFF_SECRET || !session.userId) return;
            try {
              const userRow = await env.DB.prepare('SELECT email, role FROM auth_user WHERE id = ?')
                .bind(session.userId)
                .first();
              const decodedUser = Schema.decodeUnknownExit(AuthUserRevocationRowSchema)(userRow);
              if (Exit.isFailure(decodedUser)) return;
              const role = decodedUser.value.role === 'admin' ? 'admin' : 'user';
              const revokePayload: SiteSessionRevokePayload = {
                action: 'revoke',
                email: decodedUser.value.email,
                betterAuthUserId: session.userId,
                role,
              };
              if (session.token.length > 0) {
                revokePayload.betterAuthSessionId = session.token;
              }
              const response = await env.LICENSING_API.fetch(
                new Request('https://omg-saas.internal/api/internal/site-session', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    'X-Admin-Secret': env.SVELTE_BFF_SECRET,
                    'X-Internal-Call': 'service-binding',
                  },
                  body: JSON.stringify(revokePayload),
                })
              );
              await response.body?.cancel().catch(() => undefined);
            } catch {
              // Best-effort revocation: never block Better Auth sign-out if Worker is unavailable.
            }
          },
        },
      },
    },
    plugins: [
      ...proxy.plugins,
      organization({
        allowUserToCreateOrganization: false,
        organizationLimit: 1,
        creatorRole: 'owner',
        membershipLimit: (_user, currentOrganization) =>
          loadOrganizationMembershipLimit(env.DB, currentOrganization.id),
        ac: organizationAccess,
        roles: {
          owner: invitationOrganizationRole,
          admin: invitationOrganizationRole,
          member: bootstrapOnlyOrganizationRole,
        },
        invitationExpiresIn: 60 * 60 * 48,
        invitationLimit: 100,
        cancelPendingInvitationsOnReInvite: true,
        sendInvitationEmail: async data => {
          await sendOrganizationInvitationEmail(
            {
              email: data.email,
              expiresAt: data.invitation.expiresAt,
              invitationId: data.id,
              organizationName: data.organization.name,
              role: data.role,
            },
            env,
            requestUrl
          );
        },
        requireEmailVerificationOnInvitation: true,
        disableOrganizationDeletion: true,
        teams: { enabled: false },
        schema: {
          session: {
            fields: {
              activeOrganizationId: 'active_organization_id',
            },
          },
          organization: {
            modelName: 'auth_organization',
            fields: {
              createdAt: 'created_at',
            },
            additionalFields: {
              billingCustomerId: {
                type: 'string',
                required: true,
                input: false,
                returned: false,
                fieldName: 'billing_customer_id',
              },
            },
          },
          member: {
            modelName: 'auth_member',
            fields: {
              organizationId: 'organization_id',
              userId: 'user_id',
              createdAt: 'created_at',
            },
          },
          invitation: {
            modelName: 'auth_invitation',
            fields: {
              organizationId: 'organization_id',
              expiresAt: 'expires_at',
              createdAt: 'created_at',
              inviterId: 'inviter_id',
            },
          },
        },
      }),
    ],
  });
}
