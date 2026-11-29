// Boundary parser internals decode untrusted license-validation JSON and D1 rows.

import * as Schema from 'effect/Schema';
import { D1Number, NullableStringSchema } from '../../../../shared/d1-rows';
import { EMAIL_PATTERN } from '../../../../shared/email';
import { LicenseKey } from './license-key';
import { createRowDecoders } from './primitives';

/** A failure decoding a validate-license payload or D1 row. */
export class ValidateLicenseParseError extends Error {
  readonly _tag = 'ValidateLicenseParseError';
  constructor(
    readonly reason: string,
    override readonly cause?: unknown
  ) {
    super(reason);
  }
}

const NullableString = NullableStringSchema;

/** Untrusted GET query or POST JSON fields for license validation. */
const Capped = (max: number) => Schema.NullOr(Schema.String.pipe(Schema.maxLength(max)));
const NullableEmail = Schema.NullOr(Schema.String.pipe(Schema.pattern(EMAIL_PATTERN)));

export const ValidateLicenseFieldsSchema = Schema.Struct({
  key: Schema.optional(Capped(128)),
  license_key: Schema.optional(Capped(128)),
  machine_id: Schema.optional(Capped(128)),
  user_name: Schema.optional(Capped(128)),
  user_email: Schema.optional(NullableEmail),
});
type ValidateLicenseFields = Schema.Schema.Type<typeof ValidateLicenseFieldsSchema>;

/** Normalized CLI activation request. */
export interface ValidateLicenseRequest {
  readonly licenseKey: LicenseKey;
  readonly machineId: string | null;
  readonly userName: string | null;
  readonly userEmail: string | null;
}

/** License + customer columns required to validate and mint a JWT. */
export const ValidateLicenseRowSchema = Schema.Struct({
  id: Schema.String.pipe(Schema.minLength(1)),
  customer_id: Schema.String.pipe(Schema.minLength(1)),
  license_key: LicenseKey,
  tier: Schema.String,
  status: Schema.String,
  max_seats: Schema.optional(Schema.Union(Schema.Null, Schema.Number)),
  max_machines: Schema.optional(Schema.Union(Schema.Null, Schema.Number)),
  expires_at: NullableString,
  email: Schema.String,
  customer_name: NullableString,
});
export type ValidateLicenseRow = Schema.Schema.Type<typeof ValidateLicenseRowSchema>;

/** Existing machine lookup row. */
export const ExistingMachineRowSchema = Schema.Struct({
  id: Schema.String.pipe(Schema.minLength(1)),
});

/** Machine row returned to the CLI for dashboard sync. */
export const ActiveMachineRowSchema = Schema.Struct({
  machine_id: Schema.String,
  hostname: NullableString,
  os: NullableString,
  arch: NullableString,
  omg_version: NullableString,
  is_active: D1Number,
  first_seen_at: NullableString,
  last_seen_at: NullableString,
});
export type ActiveMachineRow = Schema.Schema.Type<typeof ActiveMachineRowSchema>;

/** Daily usage row returned to the CLI for dashboard sync. */
export const LicenseUsageRowSchema = Schema.Struct({
  date: Schema.String,
  commands_run: D1Number,
  packages_installed: D1Number,
  packages_searched: D1Number,
  runtimes_switched: D1Number,
  sbom_generated: D1Number,
  vulnerabilities_found: D1Number,
  time_saved_ms: D1Number,
});
export type LicenseUsageRow = Schema.Schema.Type<typeof LicenseUsageRowSchema>;

function nonempty(value: string | null | undefined): string | null {
  if (value === undefined || value === null || value.length === 0) {
    return null;
  }
  return value;
}

/**
 * Pick `key` over `license_key` and drop empty optional identifiers.
 *
 * @param fields - Decoded wire fields.
 * @returns The normalized request, or `null` when no license key is present.
 */
export function toValidateLicenseRequest(
  fields: ValidateLicenseFields
): ValidateLicenseRequest | null {
  const rawKey = nonempty(fields.key) ?? nonempty(fields.license_key);
  if (rawKey === null) {
    return null;
  }
  const decoded = Schema.decodeUnknownEither(LicenseKey)(rawKey);
  if (decoded._tag === 'Left') {
    return null;
  }
  return {
    licenseKey: decoded.right,
    machineId: nonempty(fields.machine_id),
    userName: fields.user_name === undefined ? null : fields.user_name,
    userEmail: fields.user_email === undefined ? null : fields.user_email,
  };
}

/** Decode a single D1 row or `.all().results` array into typed values, or fail with `ValidateLicenseParseError`. */
export const { decodeRow, decodeRowArray } = createRowDecoders(ValidateLicenseParseError);
