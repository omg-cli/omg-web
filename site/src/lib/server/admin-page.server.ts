import { error, redirect } from '@sveltejs/kit';
import { Cause, Exit, Option } from 'effect';
import { loadAccountIdentity } from './account-dashboard.server';
import { AdminOverviewForbidden } from './licensing-service.server';

interface AccountPageEvent {
  readonly platform: App.Platform | undefined;
  readonly request: Request;
  readonly url: URL;
  readonly setHeaders?: (headers: Record<string, string>) => void;
}

const privateNoStoreRequests = new WeakSet<Request>();

/** Apply private no-store response caching once per request across layout and page loads. */
export function ensurePrivateNoStoreHeaders(
  event: Pick<AccountPageEvent, 'request' | 'setHeaders'>
) {
  if (privateNoStoreRequests.has(event.request)) {
    return;
  }
  privateNoStoreRequests.add(event.request);
  event.setHeaders?.({ 'Cache-Control': 'private, no-store' });
}

/** Establish one private verified account context before loading a capability. */
export async function requireAccountPageContext(
  event: AccountPageEvent,
  unavailableMessage: string
) {
  ensurePrivateNoStoreHeaders(event);
  if (event.platform === undefined) {
    error(503, unavailableMessage);
  }
  const identity = await loadAccountIdentity(event);
  if (identity === null) {
    const next = `${event.url.pathname}${event.url.search}`;
    redirect(302, `/login/?next=${encodeURIComponent(next)}`);
  }
  return {
    env: event.platform.env,
    identity: {
      ...identity,
      user: {
        ...identity.user,
        sessionId: identity.sessionToken,
      },
    },
  };
}

/** Establish one private verified operator context before loading a capability. */
export async function requireAdminPageContext(event: AccountPageEvent) {
  const { env, identity } = await requireAccountPageContext(event, 'Admin service unavailable');
  return { env, identity: identity.user };
}

/** Map a typed admin service exit without exposing transport or persistence details. */
export function adminPageValue<A>(exit: Exit.Exit<A, unknown>, unavailableMessage: string): A {
  if (Exit.isSuccess(exit)) return exit.value;
  const failure = Option.getOrNull(Cause.findErrorOption(exit.cause));
  if (failure instanceof AdminOverviewForbidden) {
    error(403, 'Admin access required');
  }
  error(503, unavailableMessage);
}
