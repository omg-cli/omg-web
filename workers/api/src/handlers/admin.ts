/** Admin HTTP handlers. Persistence lives in the admin and CRM stores. */
export {
  handleAdminAdvancedMetrics,
  handleAdminAnalytics,
  handleAdminCohorts,
  handleAdminRevenue,
} from './admin/analytics';
export {
  handleAdminAssignTag,
  handleAdminCreateNote,
  handleAdminCreateTag,
  handleAdminDeleteNote,
  handleAdminGetCustomerTags,
  handleAdminGetNotes,
  handleAdminGetTags,
  handleAdminRemoveTag,
  handleAdminUpdateNote,
} from './admin/crm';
export {
  handleAdminCRMUsers,
  handleAdminGetCustomerHealth,
  handleAdminUpdateUser,
  handleAdminUserDetail,
} from './admin/customers';
export {
  handleAdminExportAudit,
  handleAdminExportUsage,
  handleAdminExportUsers,
} from './admin/exports';
export {
  handleAdminActivity,
  handleAdminAuditLog,
  handleAdminDashboard,
  handleAdminHealth,
} from './admin/overview';
export { withAdminQuery } from './admin/shared';
