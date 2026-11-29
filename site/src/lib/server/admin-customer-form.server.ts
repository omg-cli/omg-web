import { Effect } from 'effect';
import * as Schema from 'effect/Schema';
import {
  ADMIN_CUSTOMER_NOTE_TYPES,
  ADMIN_CUSTOMER_STATUSES,
  ADMIN_CUSTOMER_TIERS,
  type AdminCustomerStatus,
  type AdminCustomerTier,
} from '../../../../shared/admin-customers';
import {
  readBoundedUrlEncodedForm,
  type BoundedFormRejected,
  type BoundedFormUnavailable,
} from './bounded-form.server';
import { NormalizedEmail, TagColor } from './shared-schemas.server';

const MAX_ADMIN_CUSTOMER_FORM_BYTES = 8 * 1024;
const CustomerUpdateFormSchema = Schema.Struct({
  email: NormalizedEmail,
  tier: Schema.Literals(ADMIN_CUSTOMER_TIERS),
  status: Schema.Literals(ADMIN_CUSTOMER_STATUSES),
  confirmation: Schema.Literal('confirmed'),
});
const NoteContentSchema = Schema.String.check(
  Schema.isTrimmed(),
  Schema.isMinLength(1),
  Schema.isMaxLength(4000)
);
export const NoteCreateSchema = Schema.Struct({
  email: NormalizedEmail,
  content: NoteContentSchema,
  noteType: Schema.Literals(ADMIN_CUSTOMER_NOTE_TYPES),
});
export const NoteDeleteSchema = Schema.Struct({
  email: NormalizedEmail,
  content: NoteContentSchema,
  createdAt: Schema.String.check(
    Schema.isMaxLength(64),
    Schema.makeFilter(value => Number.isFinite(Date.parse(value)))
  ),
});
const NoteDeleteFormSchema = Schema.Struct({
  ...NoteDeleteSchema.fields,
  confirmation: Schema.Literal('delete-note'),
});
export const TagAssignmentSchema = Schema.Struct({
  email: NormalizedEmail,
  tagName: Schema.String.check(Schema.isTrimmed(), Schema.isMinLength(1), Schema.isMaxLength(64)),
  intent: Schema.Literals(['assign', 'remove']),
});
export const TagCreateSchema = Schema.Struct({
  email: NormalizedEmail,
  name: Schema.String.check(Schema.isTrimmed(), Schema.isMinLength(1), Schema.isMaxLength(64)),
  color: TagColor,
  description: Schema.optional(
    Schema.String.check(Schema.isTrimmed(), Schema.isMinLength(1), Schema.isMaxLength(256))
  ),
});
const BillingPortalFormSchema = Schema.Struct({
  email: NormalizedEmail,
  confirmation: Schema.Literal('open-billing'),
});

interface AdminCustomerLicenseFormInput {
  readonly email: string;
  readonly tier: AdminCustomerTier;
  readonly status: AdminCustomerStatus;
}

export interface AdminCustomerNoteCreateInput {
  readonly email: string;
  readonly content: string;
  readonly noteType: (typeof ADMIN_CUSTOMER_NOTE_TYPES)[number];
}

export interface AdminCustomerNoteDeleteInput {
  readonly email: string;
  readonly content: string;
  readonly createdAt: string;
}

export interface AdminCustomerTagAssignmentInput {
  readonly email: string;
  readonly tagName: string;
  readonly intent: 'assign' | 'remove';
}

export interface AdminCustomerTagCreateInput {
  readonly email: string;
  readonly name: string;
  readonly color: string;
  readonly description?: string;
}

class AdminCustomerFormInvalid extends Error {
  readonly _tag = 'AdminCustomerFormInvalid';
  constructor(override readonly cause?: unknown) {
    super('Admin customer form is invalid');
  }
}

type AdminCustomerFormError =
  AdminCustomerFormInvalid | BoundedFormRejected | BoundedFormUnavailable;

function decodeForm<S extends Schema.Top>(
  schema: S,
  value: Schema.Top['Encoded']
): Effect.Effect<S['Type'], AdminCustomerFormInvalid, S['DecodingServices']> {
  return Schema.decodeUnknownEffect(schema)(value).pipe(
    Effect.mapError(cause => new AdminCustomerFormInvalid(cause))
  );
}

function readForm<S extends Schema.Top>(
  request: Request,
  schema: S,
  extract: (form: URLSearchParams) => Schema.Top['Encoded']
): Effect.Effect<S['Type'], AdminCustomerFormError, S['DecodingServices']> {
  return readBoundedUrlEncodedForm(request, MAX_ADMIN_CUSTOMER_FORM_BYTES).pipe(
    Effect.flatMap(form => decodeForm(schema, extract(form)))
  );
}

/** Bound and decode the inspect action's sole customer selector. */
export function readAdminCustomerSelection(
  request: Request
): Effect.Effect<string, AdminCustomerFormError> {
  return readForm(request, NormalizedEmail, form => form.get('email'));
}

/** Bound and decode a confirmed license mutation into its trusted domain input. */
export function readAdminCustomerLicenseUpdate(
  request: Request
): Effect.Effect<AdminCustomerLicenseFormInput, AdminCustomerFormError> {
  return readForm(request, CustomerUpdateFormSchema, form => ({
    email: form.get('email'),
    tier: form.get('tier'),
    status: form.get('status'),
    confirmation: form.get('confirmation'),
  })).pipe(Effect.map(({ email, tier, status }) => ({ email, tier, status })));
}

/** Decode one CRM note creation without accepting a customer or note database key. */
export function readAdminCustomerNoteCreate(
  request: Request
): Effect.Effect<AdminCustomerNoteCreateInput, AdminCustomerFormError> {
  return readForm(request, NoteCreateSchema, form => ({
    email: form.get('email'),
    content: form.get('content')?.trim(),
    noteType: form.get('noteType'),
  }));
}

/** Decode an exactly confirmed note deletion using only already-visible note fields. */
export function readAdminCustomerNoteDelete(
  request: Request
): Effect.Effect<AdminCustomerNoteDeleteInput, AdminCustomerFormError> {
  return readForm(request, NoteDeleteFormSchema, form => ({
    email: form.get('email'),
    content: form.get('content')?.trim(),
    createdAt: form.get('createdAt'),
    confirmation: form.get('confirmation'),
  })).pipe(Effect.map(({ email, content, createdAt }) => ({ email, content, createdAt })));
}

/** Decode one existing catalog tag assignment or removal by its unique public name. */
export function readAdminCustomerTagAssignment(
  request: Request
): Effect.Effect<AdminCustomerTagAssignmentInput, AdminCustomerFormError> {
  return readForm(request, TagAssignmentSchema, form => ({
    email: form.get('email'),
    tagName: form.get('tagName')?.trim(),
    intent: form.get('intent'),
  }));
}

/** Decode a new bounded global CRM tag. */
export function readAdminCustomerTagCreate(
  request: Request
): Effect.Effect<AdminCustomerTagCreateInput, AdminCustomerFormError> {
  return readForm(request, TagCreateSchema, form => {
    const rawDescription = form.get('description')?.trim();
    return {
      email: form.get('email'),
      name: form.get('name')?.trim(),
      color: form.get('color'),
      ...(rawDescription !== undefined &&
        rawDescription.length > 0 && {
          description: rawDescription,
        }),
    };
  }).pipe(
    Effect.map(({ email, name, color, description }) =>
      description === undefined ? { email, name, color } : { email, name, color, description }
    )
  );
}

/** Decode an explicitly confirmed delegated Billing Portal request. */
export function readAdminBillingPortalRequest(
  request: Request
): Effect.Effect<string, AdminCustomerFormError> {
  return readForm(request, BillingPortalFormSchema, form => ({
    email: form.get('email'),
    confirmation: form.get('confirmation'),
  })).pipe(Effect.map(input => input.email));
}
