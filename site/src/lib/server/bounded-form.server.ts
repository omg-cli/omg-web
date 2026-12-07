import { Effect } from 'effect';
import { BoundedBodyTooLarge, BoundedBodyUnavailable, readBoundedBody } from '../bounded-body';

export class BoundedFormRejected extends Error {
  readonly _tag = 'BoundedFormRejected';
  constructor(
    readonly status: 400 | 413,
    readonly reason: 'invalid' | 'too-large'
  ) {
    super(`Form request is ${reason}`);
  }
}

export class BoundedFormUnavailable extends Error {
  readonly _tag = 'BoundedFormUnavailable';
  constructor(override readonly cause?: unknown) {
    super('Form request is unavailable');
  }
}

/** Return one unambiguous form parameter and reject missing or repeated values. */
export function readSingleFormParameter(params: URLSearchParams, name: string): string | null {
  const values = params.getAll(name);
  return values.length === 1 ? (values[0] ?? null) : null;
}

/** Read and strictly decode one UTF-8 request or response body under a fixed byte limit. */
export async function readBoundedUtf8(source: Request | Response, limit: number): Promise<string> {
  const bytes = new Uint8Array(await readBoundedBody(source, limit));
  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(bytes);
}

/** Read one URL-encoded request body without allowing an unbounded allocation. */
export function readBoundedUrlEncodedForm(
  request: Request,
  limit: number
): Effect.Effect<URLSearchParams, BoundedFormRejected | BoundedFormUnavailable> {
  const contentType = request.headers.get('Content-Type')?.split(';', 1)[0]?.trim().toLowerCase();
  if (contentType !== 'application/x-www-form-urlencoded') {
    return Effect.fail(new BoundedFormRejected(400, 'invalid'));
  }
  return Effect.tryPromise({
    try: async () => {
      try {
        return new URLSearchParams(await readBoundedUtf8(request, limit));
      } catch (cause) {
        if (cause instanceof BoundedBodyTooLarge || cause instanceof BoundedBodyUnavailable) {
          throw cause;
        }
        throw new BoundedFormRejected(400, 'invalid');
      }
    },
    catch: cause => {
      if (cause instanceof BoundedFormRejected) return cause;
      if (cause instanceof BoundedBodyTooLarge) {
        return new BoundedFormRejected(413, 'too-large');
      }
      if (cause instanceof BoundedBodyUnavailable) {
        return new BoundedFormRejected(400, 'invalid');
      }
      return new BoundedFormUnavailable(cause);
    },
  });
}
