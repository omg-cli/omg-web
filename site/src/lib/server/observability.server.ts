import { Cause, Effect, Logger, Option } from 'effect';

interface ServerFailureEvent {
  readonly event: string;
  readonly failureTag?: string;
}

function emitWarning(payload: ServerFailureEvent): void {
  Effect.runSync(
    Effect.logWarning(payload).pipe(Effect.provide(Logger.layer([Logger.consoleJson])))
  );
}

/** Emit one sanitized structured warning without a typed Effect Cause. */
export function reportServerWarning(event: string): void {
  emitWarning({ event });
}

/** Emit one sanitized structured warning for a grounded typed Effect failure. */
export function reportEffectFailure<E extends { readonly _tag: string }>(
  event: string,
  cause: Cause.Cause<E>
): void {
  const failure = Cause.findErrorOption(cause);
  emitWarning({
    event,
    failureTag: Option.isSome(failure) ? failure.value._tag : 'UnexpectedDefect',
  });
}
