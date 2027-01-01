import { fail } from '@sveltejs/kit';
import { Effect, Exit } from 'effect';
import * as Schema from 'effect/Schema';
import { loadAccountMachinesState } from '../../../lib/server/account-machines.server';
import { requireAccountPageContext } from '../../../lib/server/admin-page.server';
import {
  readBoundedUrlEncodedForm,
  readSingleFormParameter,
} from '../../../lib/server/bounded-form.server';
import {
  loadUserServiceSession,
  sendPrivateWorkerPayload,
} from '../../../lib/server/licensing-service.server';
import type { Actions, PageServerLoad } from './$types';

const REVOKE_FORM_LIMIT = 4 * 1024;
const REVOKE_RESPONSE_LIMIT = 16 * 1024;
const RevokeResponseSchema = Schema.Struct({
  success: Schema.Literal(true),
});
const MachineLookupRowSchema = Schema.Struct({
  machineId: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(256)),
});

export const load: PageServerLoad = async event => {
  const { env, identity } = await requireAccountPageContext(event, 'Machine service unavailable');
  return {
    machines: await loadAccountMachinesState(identity.user, env),
  };
};

export const actions = {
  revokeMachine: async event => {
    const { env, identity } = await requireAccountPageContext(event, 'Machine service unavailable');
    if (!identity.user.emailVerified) {
      return fail(403, {
        kind: 'machine-error' as const,
        message: 'Verify your email before revoking machines.',
      });
    }

    const formExit = await Effect.runPromiseExit(
      readBoundedUrlEncodedForm(event.request, REVOKE_FORM_LIMIT)
    );
    if (Exit.isFailure(formExit)) {
      return fail(400, {
        kind: 'machine-error' as const,
        message: 'Invalid machine revocation request.',
      });
    }

    const hostname = (readSingleFormParameter(formExit.value, 'hostname') ?? '').trim();
    const firstSeenAt = (readSingleFormParameter(formExit.value, 'firstSeenAt') ?? '').trim();
    if (firstSeenAt.length === 0) {
      return fail(400, {
        kind: 'machine-error' as const,
        message: 'Select a valid machine to revoke.',
      });
    }

    interface MachineIdRow {
      readonly machineId?: string;
    }
    let machineRow: MachineIdRow | null = null;
    try {
      machineRow = await env.DB.prepare(
        `SELECT m.machine_id AS "machineId"
         FROM machines m
         JOIN licenses l ON l.id = m.license_id
         JOIN customers c ON c.id = l.customer_id
         WHERE lower(c.email) = lower(?)
           AND m.is_active = 1
           AND m.first_seen_at = ?
           AND (m.hostname = ? OR (? = '' AND m.hostname IS NULL))
         LIMIT 1`
      )
        .bind(identity.user.email, firstSeenAt, hostname, hostname)
        .first<MachineIdRow>();
    } catch {
      return fail(503, {
        kind: 'machine-error' as const,
        message: 'Machine revocation is temporarily unavailable.',
      });
    }

    const decodedRow = Schema.decodeUnknownExit(MachineLookupRowSchema)(machineRow);
    if (Exit.isFailure(decodedRow)) {
      return fail(404, {
        kind: 'machine-error' as const,
        message: 'That machine is no longer active on this account.',
      });
    }

    const revokeExit = await Effect.runPromiseExit(
      loadUserServiceSession(identity.user, env).pipe(
        Effect.flatMap(session =>
          sendPrivateWorkerPayload(
            env,
            session,
            '/api/dashboard/machines/revoke',
            'account-machines',
            REVOKE_RESPONSE_LIMIT,
            RevokeResponseSchema,
            { machine_id: decodedRow.value.machineId }
          )
        )
      )
    );

    if (Exit.isFailure(revokeExit)) {
      return fail(503, {
        kind: 'machine-error' as const,
        message: 'Could not revoke this machine right now. Please try again.',
      });
    }

    return {
      kind: 'machine-revoked' as const,
      message: hostname ? `Revoked ${hostname}.` : 'Machine revoked.',
    };
  },
} satisfies Actions;
