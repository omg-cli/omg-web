import * as Schema from 'effect/Schema';
import { EMAIL_PATTERN } from '../../../../shared/email';

/** One normalized email boundary for every authenticated BFF input. */
export const NormalizedEmail = Schema.String.check(
  Schema.isMinLength(3),
  Schema.isMaxLength(320),
  Schema.isTrimmed(),
  Schema.isLowercased(),
  Schema.isPattern(EMAIL_PATTERN)
);

/** URL slug shape shared by organization bootstrap and operator lookups. */
export const OrganizationSlug = Schema.String.check(
  Schema.isMinLength(3),
  Schema.isMaxLength(48),
  Schema.isPattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u)
);

/** Hex color accepted for CRM tag display. */
export const TagColor = Schema.String.check(Schema.isPattern(/^#[0-9a-fA-F]{6}$/u));

/** Machine hostname or label reported by the CLI. */
export const MachineText = Schema.String.check(Schema.isMaxLength(256));

/** ISO/RFC timestamp string accepted at private Worker boundaries. */
export const TimestampText = Schema.String.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(64),
  Schema.makeFilter(value => Number.isFinite(Date.parse(value)))
);

/** Calendar day (`YYYY-MM-DD`) accepted at private Worker boundaries. */
export const DayText = Schema.String.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(64),
  Schema.isPattern(/^\d{4}-\d{2}-\d{2}$/u),
  Schema.makeFilter(value => Number.isFinite(Date.parse(`${value}T00:00:00Z`)))
);

/** Normalize optional persisted text while preserving an explicit unavailable state. */
export function normalizedOptionalText(value: string | null): string | null {
  const normalized = value?.trim();
  return normalized ? normalized : null;
}

export function compactLabelRows<T extends object, P>(
  rows: ReadonlyArray<T>,
  labelOf: (row: T) => string | null,
  project: (row: T, label: string) => P
): ReadonlyArray<P> {
  const result: Array<P> = [];
  for (const row of rows) {
    const label = normalizedOptionalText(labelOf(row));
    if (label !== null) result.push(project(row, label));
  }
  return result;
}
