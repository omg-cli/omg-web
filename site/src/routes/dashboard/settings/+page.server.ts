import { error, fail, redirect } from '@sveltejs/kit';
import { Effect, Exit } from 'effect';
import * as Schema from 'effect/Schema';
import { loadAccountDashboardContext } from '../../../lib/server/account-dashboard.server';
import { requireAccountPageContext } from '../../../lib/server/admin-page.server';
import {
  readBoundedUrlEncodedForm,
  readSingleFormParameter,
  readBoundedUtf8,
} from '../../../lib/server/bounded-form.server';
import {
  loadPrivateWorkerPayload,
  loadUserServiceSession,
  sendPrivateWorkerPayload,
} from '../../../lib/server/licensing-service.server';
import type { Actions, PageServerLoad } from './$types';

const SETTINGS_FORM_LIMIT = 4 * 1024;
const PRIVACY_STATUS_LIMIT = 32 * 1024;
const PRIVACY_ACTION_LIMIT = 32 * 1024;
const PRIVACY_EXPORT_LIMIT = 2 * 1024 * 1024;
const INTERNAL_ORIGIN = 'https://omg-saas.internal';

const PrivacyStatusSchema = Schema.Struct({
  user_status: Schema.optional(
    Schema.Struct({
      telemetry_opt_out: Schema.Boolean,
    })
  ),
});

const OptOutResponseSchema = Schema.Struct({
  success: Schema.Literal(true),
  telemetry_opt_out: Schema.Boolean,
});

const DeleteResponseSchema = Schema.Struct({
  success: Schema.Literal(true),
});

export const load: PageServerLoad = async event => {
  if (event.platform === undefined) {
    error(503, 'Settings service unavailable');
  }
  event.setHeaders({ 'Cache-Control': 'private, no-store' });
  const context = await loadAccountDashboardContext(event);
  if (context === null) {
    redirect(302, '/login/');
  }

  let telemetryOptOut: boolean | null = null;
  if (context.identity.user.emailVerified) {
    const statusExit = await Effect.runPromiseExit(
      loadUserServiceSession(context.identity.user, event.platform.env).pipe(
        Effect.flatMap(session =>
          loadPrivateWorkerPayload(
            event.platform!.env,
            session,
            '/api/privacy/status',
            'dashboard',
            PRIVACY_STATUS_LIMIT,
            PrivacyStatusSchema
          )
        )
      )
    );
    if (Exit.isSuccess(statusExit) && statusExit.value.user_status !== undefined) {
      telemetryOptOut = statusExit.value.user_status.telemetry_opt_out;
    }
  }

  const result: {
    readonly dashboard: typeof context.dashboard;
    readonly telemetryOptOut?: boolean | null;
  } = {
    dashboard: context.dashboard,
    telemetryOptOut,
  };
  return result;
};

export const actions = {
  updateProfile: async event => {
    const { env, identity } = await requireAccountPageContext(event, 'Settings service unavailable');
    const formExit = await Effect.runPromiseExit(
      readBoundedUrlEncodedForm(event.request, SETTINGS_FORM_LIMIT)
    );
    if (Exit.isFailure(formExit)) {
      return fail(400, {
        kind: 'profile-error' as const,
        message: 'Invalid profile update request.',
      });
    }

    const name = (readSingleFormParameter(formExit.value, 'name') ?? '').trim();
    if (name.length < 2 || name.length > 80) {
      return fail(400, {
        kind: 'profile-error' as const,
        message: 'Display name must be between 2 and 80 characters.',
      });
    }

    try {
      await env.DB.prepare('UPDATE auth_user SET name = ?, updated_at = ? WHERE id = ?')
        .bind(name, Date.now(), identity.user.id)
        .run();
    } catch {
      return fail(503, {
        kind: 'profile-error' as const,
        message: 'Could not update display name right now. Please try again.',
      });
    }

    return {
      kind: 'profile-saved' as const,
      message: 'Display name updated.',
    };
  },

  updateTelemetry: async event => {
    const { env, identity } = await requireAccountPageContext(event, 'Settings service unavailable');
    if (!identity.user.emailVerified) {
      return fail(403, {
        kind: 'telemetry-error' as const,
        message: 'Verify your email before updating telemetry preferences.',
      });
    }

    const formExit = await Effect.runPromiseExit(
      readBoundedUrlEncodedForm(event.request, SETTINGS_FORM_LIMIT)
    );
    if (Exit.isFailure(formExit)) {
      return fail(400, {
        kind: 'telemetry-error' as const,
        message: 'Invalid telemetry preference request.',
      });
    }

    const optOutParam = readSingleFormParameter(formExit.value, 'optOut');
    if (optOutParam !== 'true' && optOutParam !== 'false') {
      return fail(400, {
        kind: 'telemetry-error' as const,
        message: 'Select a valid telemetry setting.',
      });
    }

    const optOut = optOutParam === 'true';
    const updateExit = await Effect.runPromiseExit(
      loadUserServiceSession(identity.user, env).pipe(
        Effect.flatMap(session =>
          sendPrivateWorkerPayload(
            env,
            session,
            '/api/privacy/opt-out',
            'dashboard',
            PRIVACY_ACTION_LIMIT,
            OptOutResponseSchema,
            { opt_out: optOut }
          )
        )
      )
    );

    if (Exit.isFailure(updateExit)) {
      return fail(503, {
        kind: 'telemetry-error' as const,
        message: 'Could not save telemetry preference right now. Please try again.',
      });
    }

    return {
      kind: 'telemetry-saved' as const,
      optOut: updateExit.value.telemetry_opt_out,
      message: updateExit.value.telemetry_opt_out
        ? 'CLI telemetry disabled for this account.'
        : 'CLI telemetry enabled for this account.',
    };
  },

  exportData: async event => {
    const { env, identity } = await requireAccountPageContext(event, 'Settings service unavailable');
    if (!identity.user.emailVerified) {
      return fail(403, {
        kind: 'export-error' as const,
        message: 'Verify your email before exporting account data.',
      });
    }

    const sessionExit = await Effect.runPromiseExit(loadUserServiceSession(identity.user, env));
    if (Exit.isFailure(sessionExit)) {
      return fail(503, {
        kind: 'export-error' as const,
        message: 'Data export is temporarily unavailable.',
      });
    }

    try {
      const response = await env.LICENSING_API.fetch(
        new Request(`${INTERNAL_ORIGIN}/api/privacy/export`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${sessionExit.value.token}` },
        })
      );
      if (!response.ok) {
        return fail(503, {
          kind: 'export-error' as const,
          message: 'Data export could not be generated right now. Please try again.',
        });
      }
      const payloadJson = await readBoundedUtf8(response, PRIVACY_EXPORT_LIMIT);
      const dateStamp = new Date().toISOString().slice(0, 10);
      return {
        kind: 'export-ready' as const,
        filename: `omg-data-export-${dateStamp}.json`,
        payloadJson,
        message: 'Your personal data export is ready.',
      };
    } catch {
      return fail(503, {
        kind: 'export-error' as const,
        message: 'Data export is temporarily unavailable.',
      });
    }
  },

  deleteAccount: async event => {
    const { env, identity } = await requireAccountPageContext(event, 'Settings service unavailable');
    if (!identity.user.emailVerified) {
      return fail(403, {
        kind: 'delete-error' as const,
        message: 'Verify your email before requesting account deletion.',
      });
    }

    const formExit = await Effect.runPromiseExit(
      readBoundedUrlEncodedForm(event.request, SETTINGS_FORM_LIMIT)
    );
    if (Exit.isFailure(formExit)) {
      return fail(400, {
        kind: 'delete-error' as const,
        message: 'Invalid deletion request.',
      });
    }

    const confirmation = (readSingleFormParameter(formExit.value, 'confirmation') ?? '').trim();
    const confirmChecked = readSingleFormParameter(formExit.value, 'confirm');
    if (confirmation !== 'DELETE' || confirmChecked !== 'yes') {
      return fail(400, {
        kind: 'delete-error' as const,
        message: 'Type DELETE and check the confirmation box to proceed.',
      });
    }

    const deleteExit = await Effect.runPromiseExit(
      loadUserServiceSession(identity.user, env).pipe(
        Effect.flatMap(session =>
          sendPrivateWorkerPayload(
            env,
            session,
            '/api/privacy/delete',
            'dashboard',
            PRIVACY_ACTION_LIMIT,
            DeleteResponseSchema,
            { confirm: true }
          )
        )
      )
    );

    if (Exit.isFailure(deleteExit)) {
      return fail(503, {
        kind: 'delete-error' as const,
        message: 'Could not process account deletion right now. Please contact support@latham.cloud.',
      });
    }

    redirect(303, '/?deleted=1');
  },
} satisfies Actions;
