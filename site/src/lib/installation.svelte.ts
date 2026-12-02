import { Data, Effect } from 'effect';
import { SITE_ORIGIN } from '../../../shared/public-site';

const COPY_MESSAGES = {
  idle: '',
  copying: 'Copying install command…',
  copied: 'Install command copied.',
  failed: 'Could not copy. Select and copy the install command above.',
} as const;

class ClipboardUnavailable extends Data.TaggedError('ClipboardUnavailable')<{
  readonly cause: unknown;
}> {}

/** Own the supported installer command and its clipboard outcome. */
export class InstallationView {
  readonly command = `curl -fsSL ${SITE_ORIGIN}/install.sh | bash`;
  #state = $state<keyof typeof COPY_MESSAGES>('idle');
  #justCopied = $state(false);
  #resetTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly onCopied: () => void) {}

  get pending(): boolean {
    return this.#state === 'copying';
  }

  get copied(): boolean {
    return this.#justCopied;
  }

  get message(): string {
    return COPY_MESSAGES[this.#state];
  }

  dispose(): void {
    if (this.#resetTimer !== undefined) {
      clearTimeout(this.#resetTimer);
      this.#resetTimer = undefined;
    }
  }

  copy(): void {
    if (this.pending) return;
    this.#state = 'copying';
    Effect.runFork(
      Effect.tryPromise({
        try: () => navigator.clipboard.writeText(this.command),
        catch: cause => new ClipboardUnavailable({ cause }),
      }).pipe(
        Effect.match({
          onFailure: () => {
            this.#state = 'failed';
            this.#justCopied = false;
          },
          onSuccess: () => {
            this.#state = 'copied';
            this.#justCopied = true;
            this.dispose();
            this.#resetTimer = setTimeout(() => {
              this.#justCopied = false;
              this.#resetTimer = undefined;
            }, 2200);
            this.onCopied();
          },
        })
      )
    );
  }
}
