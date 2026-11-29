// Boundary parser internals decode untrusted JSON and D1 rows into branded OTP auth types.

import * as Schema from 'effect/Schema';
import { CustomerId, EmailAddress, SessionToken } from '../../../../shared/site-session';
import { createRowDecoders } from './primitives';

export { CustomerId, EmailAddress, SessionToken };

/** A failure decoding an OTP auth payload or D1 row. */
class AuthParseError extends Error {
  readonly _tag = 'AuthParseError';
  constructor(
    readonly reason: string,
    override readonly cause?: unknown
  ) {
    super(reason);
  }
}

/** A one-time verification code. */
const OtpCode = Schema.String.pipe(Schema.pattern(/^\d{6}$/u), Schema.brand('OtpCode'));
type OtpCode = Schema.Schema.Type<typeof OtpCode>;

/** Body posted to send an OTP. */
export const SendCodeRequestSchema = Schema.Struct({
  email: EmailAddress,
  turnstileToken: Schema.optional(Schema.String),
});

/** Body posted to verify an OTP. */
export const VerifyCodeRequestSchema = Schema.Struct({
  email: EmailAddress,
  code: OtpCode,
});

/** Body posted with a session token. */
export const SessionTokenRequestSchema = Schema.Struct({
  token: SessionToken,
});

/** Payload returned after sending an OTP. */
const SendCodeResponseSchema = Schema.Struct({
  success: Schema.Literal(true),
  message: Schema.String,
});
export type SendCodeResponse = Schema.Schema.Type<typeof SendCodeResponseSchema>;

/** Payload returned after verifying an OTP. */
const VerifyCodeResponseSchema = Schema.Struct({
  success: Schema.Literal(true),
  token: SessionToken,
  expires_at: Schema.String.pipe(Schema.minLength(1)),
  user: Schema.Struct({
    id: CustomerId,
    // Display-only echo of the stored customer email; it is not accepted back
    // as input, so the branded request-side EmailAddress is intentionally not
    // reused here (branding would also re-validate every legacy stored email).
    email: Schema.String,
    name: Schema.Union(Schema.Null, Schema.String),
  }),
});
export type VerifyCodeResponse = Schema.Schema.Type<typeof VerifyCodeResponseSchema>;

/** A valid unused OTP row. */
const AuthCodeRowSchema = Schema.Struct({
  id: Schema.String.pipe(Schema.minLength(1)),
});
export type AuthCodeRow = Schema.Schema.Type<typeof AuthCodeRowSchema>;

/** A customer row used while creating a session. */
const AuthCustomerRowSchema = Schema.Struct({
  id: CustomerId,
  email: Schema.String,
  company: Schema.optional(Schema.Union(Schema.Null, Schema.String)),
});
export type AuthCustomerRow = Schema.Schema.Type<typeof AuthCustomerRowSchema>;

const { decodeRow } = createRowDecoders(AuthParseError);

/** Decode a D1 OTP row selected for verification, or fail with `AuthParseError`. */
export const decodeAuthCodeRow = (value: Schema.Schema.Encoded<Schema.Schema.Any>) =>
  decodeRow(AuthCodeRowSchema, 'Auth code row has an invalid shape', value);

/** Decode a D1 customer row used while creating a session, or fail with `AuthParseError`. */
export const decodeAuthCustomerRow = (value: Schema.Schema.Encoded<Schema.Schema.Any>) =>
  decodeRow(AuthCustomerRowSchema, 'Customer row has an invalid shape', value);
