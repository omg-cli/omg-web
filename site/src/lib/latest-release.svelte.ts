import { Effect } from 'effect';

const VERSION_PATTERN = /^v\d+\.\d+\.\d+$/u;

class LatestReleaseFetchError {
  readonly _tag = 'LatestReleaseFetchError';
  constructor(readonly cause: unknown) {}
}

function fetchLatestRelease(
  signal: AbortSignal
): Effect.Effect<string | null, LatestReleaseFetchError> {
  return Effect.gen(function* () {
    const response = yield* Effect.tryPromise({
      try: () => fetch('/api/latest-release/', { signal }),
      catch: cause => new LatestReleaseFetchError(cause),
    });
    if (!response.ok) {
      return null;
    }
    const value = yield* Effect.tryPromise({
      try: () => response.text(),
      catch: cause => new LatestReleaseFetchError(cause),
    });
    return VERSION_PATTERN.test(value) ? value : null;
  });
}

/** Read the site's R2-backed release marker after hydration. */
export class LatestReleaseView {
  #version = $state<string | null>(null);
  #controller: AbortController | null = null;

  get version(): string | null {
    return this.#version;
  }

  load(): () => void {
    this.#controller?.abort();
    const controller = new AbortController();
    this.#controller = controller;
    void this.#fetchRelease(controller);
    return () => {
      controller.abort();
      if (this.#controller === controller) this.#controller = null;
    };
  }

  async #fetchRelease(controller: AbortController): Promise<void> {
    const version = await Effect.runPromise(
      fetchLatestRelease(controller.signal).pipe(
        Effect.match({
          onFailure: () => null,
          onSuccess: value => value,
        })
      )
    );
    if (!controller.signal.aborted) {
      this.#version = version;
    }
  }
}
