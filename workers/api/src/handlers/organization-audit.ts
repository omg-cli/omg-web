import { Effect } from 'effect';
import * as Schema from 'effect/Schema';
import type {
  OrganizationAuditFilter,
  OrganizationAuditResponse,
} from '../../../../shared/organization-audit';
import { type Env, errorResponse, respondFromEffect } from '../api';
import { decodeJsonBody, InvalidJsonBodyError } from '../body';
import {
  enforceInternalPrincipalRateLimit,
  InternalRateLimitError,
  requireInternalRequest,
} from '../internal-rate-limit';
import {
  OrganizationAuditMetadataSchema,
  OrganizationAuditRequestSchema,
  OrganizationAuditResponseSchema,
  OrganizationAuditRowSchema,
} from '../contracts/organization-audit';
import {
  loadOrganizationMemberContext,
  ORGANIZATION_AUDIT_BASE_QUERY,
  OrganizationContextStoreUnavailable,
  OrganizationNotFound,
  resolveOrganizationEntitlement,
} from '../organization-context';
import { casesHandled } from '../prelude';

const PRIVATE_BODY_LIMIT = 8 * 1024;
const PAGE_SIZE = 25;

class OrganizationAuditInvalidRow extends Error {
  readonly _tag = 'OrganizationAuditInvalidRow';

  constructor(
    readonly reason: string,
    override readonly cause?: unknown
  ) {
    super(reason);
  }
}

class OrganizationAuditStoreUnavailable extends Error {
  readonly _tag = 'OrganizationAuditStoreUnavailable';

  constructor(
    readonly operation: string,
    override readonly cause?: unknown
  ) {
    super(`Organization audit unavailable during ${operation}`);
  }
}

type OrganizationAuditError =
  | InternalRateLimitError
  | InvalidJsonBodyError
  | OrganizationAuditInvalidRow
  | OrganizationNotFound
  | OrganizationContextStoreUnavailable
  | OrganizationAuditStoreUnavailable;

type QueryParameter = string | number;

function queryAll(
  database: D1Database,
  sql: string,
  params: ReadonlyArray<QueryParameter>,
  operation: string
) {
  return Effect.tryPromise({
    try: () =>
      database
        .prepare(sql)
        .bind(...params)
        .all(),
    catch: cause => new OrganizationAuditStoreUnavailable(operation, cause),
  });
}

function decodeRows<S extends Schema.Schema.AnyNoContext>(
  schema: S,
  reason: string,
  value: Schema.Schema.Encoded<Schema.Schema.Any>
): Effect.Effect<ReadonlyArray<Schema.Schema.Type<S>>, OrganizationAuditInvalidRow> {
  if (!Array.isArray(value)) {
    return Effect.fail(new OrganizationAuditInvalidRow(reason));
  }
  return Effect.forEach(value, row =>
    Schema.decodeUnknown(schema)(row).pipe(
      Effect.mapError(cause => new OrganizationAuditInvalidRow(reason, cause))
    )
  );
}

function auditFilterClause(filter: OrganizationAuditFilter): string {
  switch (filter) {
    case 'all':
      return '';
    case 'invitations':
      return ` AND action LIKE 'organization.invitation.%'`;
    case 'members':
      return ` AND action LIKE 'organization.member.%'`;
  }
}

const SQLITE_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d+)?$/;

function parseOccurredAt(value: string): Effect.Effect<string, OrganizationAuditInvalidRow> {
  const normalized = SQLITE_TIMESTAMP_PATTERN.test(value) ? `${value.replace(' ', 'T')}Z` : value;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime())
    ? Effect.fail(new OrganizationAuditInvalidRow('Organization audit timestamp is invalid'))
    : Effect.succeed(date.toISOString());
}

function parseAuditRole(
  metadata: string | null
): Effect.Effect<'owner' | 'admin' | 'member' | null, OrganizationAuditInvalidRow> {
  if (metadata === null) {
    return Effect.succeed(null);
  }
  return Schema.decodeUnknown(Schema.parseJson(OrganizationAuditMetadataSchema))(metadata).pipe(
    Effect.map(value => value.role),
    Effect.mapError(
      cause => new OrganizationAuditInvalidRow('Organization audit metadata is invalid', cause)
    )
  );
}

function loadOrganizationAudit(
  request: Request,
  env: Env
): Effect.Effect<OrganizationAuditResponse, OrganizationAuditError> {
  return Effect.gen(function* () {
    const input = yield* decodeJsonBody(
      request,
      OrganizationAuditRequestSchema,
      PRIVATE_BODY_LIMIT
    );
    yield* enforceInternalPrincipalRateLimit(
      env,
      'internal_organization_audit:principal',
      JSON.stringify([input.organizationId, input.userId])
    );

    const context = yield* loadOrganizationMemberContext(
      env.DB,
      input.userId,
      input.organizationId
    );

    const offset = (input.page - 1) * PAGE_SIZE;
    const auditResult = yield* queryAll(
      env.DB,
      `${ORGANIZATION_AUDIT_BASE_QUERY}${auditFilterClause(input.filter)}
ORDER BY created_at DESC, id DESC
LIMIT ? OFFSET ?`,
      [context.billingCustomerId, PAGE_SIZE + 1, offset],
      'events'
    );
    const rows = yield* decodeRows(
      OrganizationAuditRowSchema,
      'Organization audit row is invalid',
      auditResult.results
    );
    const events = yield* Effect.forEach(rows.slice(0, PAGE_SIZE), row =>
      Effect.all({
        action: Effect.succeed(row.action),
        role: parseAuditRole(row.metadata),
        occurredAt: parseOccurredAt(row.occurredAt),
      })
    );

    const { status } = resolveOrganizationEntitlement(context);
    const payload = {
      organization: {
        name: context.name.trim(),
        role: context.role,
        status,
        tier: context.tier,
      },
      filter: input.filter,
      page: input.page,
      pageSize: PAGE_SIZE,
      hasMore: input.page < 40 && rows.length > PAGE_SIZE,
      events,
    };
    return yield* Schema.decodeUnknown(OrganizationAuditResponseSchema)(payload).pipe(
      Effect.mapError(
        cause => new OrganizationAuditInvalidRow('Organization audit response is invalid', cause)
      )
    );
  });
}

/** Return bounded organization history through the private service binding. */
export async function handleOrganizationAudit(request: Request, env: Env): Promise<Response> {
  const denied = await requireInternalRequest(request, env, {
    scope: 'internal_organization_audit',
    mode: 'secret-first',
    secrets: () => [env.SVELTE_BFF_SECRET],
  });
  if (denied !== null) {
    return denied;
  }

  return respondFromEffect(loadOrganizationAudit(request, env), auditError => {
    switch (auditError._tag) {
      case 'InternalRateLimitError':
        return auditError.response;
      case 'InvalidJsonBodyError':
        return errorResponse('Organization audit request is invalid', 400);
      case 'OrganizationNotFound':
        return errorResponse(auditError.message, 404);
      case 'OrganizationContextStoreUnavailable':
      case 'OrganizationAuditInvalidRow':
      case 'OrganizationAuditStoreUnavailable':
        return errorResponse('Organization audit unavailable', 503);
      default:
        return casesHandled(auditError);
    }
  });
}
