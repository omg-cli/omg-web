import { documentationResponse } from './documentation-response';

type SiteHandler = (request: Request) => Promise<Response>;

/** The generated Alchemy shim caches responses using GET-only Cache API keys. */
export async function headSafeFetch(request: Request, dispatch: SiteHandler): Promise<Response> {
  if (request.method !== 'HEAD') return dispatch(request);

  const headers = new Headers(request.headers);
  headers.delete('content-length');
  headers.delete('content-type');
  const response = await dispatch(new Request(request.url, { method: 'GET', headers }));
  await response.body?.cancel().catch(() => undefined);
  return new Response(null, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}

/** Apply stage policy after adapter cache hits and prerendered asset responses. */
export async function websiteFetch(
  request: Request,
  fetch: SiteHandler,
  deploymentStage: string | undefined
): Promise<Response> {
  const read = (resource: Request) => headSafeFetch(resource, fetch);
  const response = await documentationResponse(request, () => read(request), read);
  if (
    deploymentStage === 'prod' ||
    (response.headers.get('Content-Type') ?? '').includes('application/xml')
  ) {
    return response;
  }

  const headers = new Headers(response.headers);
  headers.set('X-Robots-Tag', 'noindex, nofollow');
  return new Response(response.body, {
    headers,
    status: response.status,
    statusText: response.statusText,
  });
}
