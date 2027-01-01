const VERSION_PATTERN = /^v\d+\.\d+\.\d+$/u;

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
    try {
      const response = await fetch('/api/latest-release/', { signal: controller.signal });
      if (!response.ok) {
        if (!controller.signal.aborted) this.#version = null;
        return;
      }
      const value = await response.text();
      if (!controller.signal.aborted) {
        this.#version = VERSION_PATTERN.test(value) ? value : null;
      }
    } catch {
      if (!controller.signal.aborted) this.#version = null;
    }
  }
}
