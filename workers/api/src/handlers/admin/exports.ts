/** Admin CSV export handlers (usage, audit log, and customer roster). */
import { apiSecurityHeaders, type Env } from '../../api';
import * as AdminStore from '../../store/admin-store';
import { logAdminAudit, storeResponse, withAdminContext } from './shared';

/**
 * Render one CSV cell, neutralizing spreadsheet formula injection.
 *
 * Values beginning with `=`, `+`, `-`, `@`, or a tab would execute as formulas
 * when the export opens in Excel or LibreOffice — even double-quoted — because
 * those applications reparse the cell content. Such cells are prefixed with a
 * single quote and quoted; cells containing delimiters or newlines are quoted.
 */
function escapeCSV<T>(value: T): string {
  const text = String(value ?? '');
  const isFormulaLike = /^[=+\-@\t\r]/.test(text);
  const needsQuoting = /[",\n\r]/.test(text);
  if (!isFormulaLike && !needsQuoting) return text;
  const neutralized = isFormulaLike ? `'${text}` : text;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function csvResponse(
  filename: string,
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<unknown>>
): Response {
  // UTF-8 BOM keeps Excel/LibreOffice from mojibaking non-ASCII values; the
  // trailing newline matches RFC 4180's final CRLF expectation.
  const body = `\uFEFF${[headers.join(','), ...rows.map(row => row.map(escapeCSV).join(','))].join('\n')}\n`;
  return new Response(body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      ...apiSecurityHeaders,
      'Cache-Control': 'private, no-store, no-cache, must-revalidate',
    },
  });
}

/**
 * Export aggregate usage as CSV.
 *
 * Audited: bulk data access is recorded before streaming.
 *
 * @param request - Incoming GET request.
 * @param env - Worker bindings.
 * @returns CSV attachment of daily usage rows (capped at 1000).
 */
export async function handleAdminExportUsage(request: Request, env: Env): Promise<Response> {
  return withAdminContext(request, env, context =>
    storeResponse(AdminStore.exportUsage(env.DB), 'Failed to export usage', usage => {
      const response = csvResponse(
        'usage.csv',
        ['date', 'license_id', 'commands_run', 'time_saved_ms'],
        usage.map(row => [row.date, row.license_id, row.commands_run, row.time_saved_ms])
      );
      return logAdminAudit(env.DB, {
        action: 'admin.export_usage',
        userId: context.user.id,
        request,
        metadata: { rows: usage.length },
      }).then(() => response);
    })
  );
}

/**
 * Export the admin audit trail as CSV.
 *
 * Audited: bulk data access is recorded before streaming.
 *
 * @param request - Incoming GET request.
 * @param env - Worker bindings.
 * @returns CSV attachment of audit rows (capped at 1000).
 */
export async function handleAdminExportAudit(request: Request, env: Env): Promise<Response> {
  return withAdminContext(request, env, context =>
    storeResponse(AdminStore.exportAudit(env.DB), 'Failed to export audit log', logs => {
      const response = csvResponse(
        'audit.csv',
        ['created_at', 'action', 'customer_id', 'ip_address'],
        logs.map(row => [row.created_at, row.action, row.customer_id, row.ip_address])
      );
      return logAdminAudit(env.DB, {
        action: 'admin.export_audit',
        userId: context.user.id,
        request,
        metadata: { rows: logs.length },
      }).then(() => response);
    })
  );
}

/**
 * Export the full customer roster as CSV.
 *
 * Audited: this is a bulk PII export (emails, companies, tiers) and is recorded
 * with its row count before streaming.
 *
 * @param request - Incoming GET request.
 * @param env - Worker bindings.
 * @returns CSV attachment of customer rows (capped at 1000).
 */
export async function handleAdminExportUsers(request: Request, env: Env): Promise<Response> {
  return withAdminContext(request, env, context =>
    storeResponse(AdminStore.exportUsers(env.DB), 'Failed to export users', users => {
      const response = csvResponse(
        'omg-users.csv',
        [
          'id',
          'email',
          'company',
          'created_at',
          'tier',
          'status',
          'active_machines',
          'total_commands',
        ],
        users.map(row => [
          row.id,
          row.email,
          row.company,
          row.created_at,
          row.tier,
          row.status,
          row.active_machines,
          row.total_commands,
        ])
      );
      return logAdminAudit(env.DB, {
        action: 'admin.export_users',
        userId: context.user.id,
        request,
        resourceType: 'customer',
        metadata: { rows: users.length },
      }).then(() => response);
    })
  );
}
