export type LicensingServiceOperation =
  | 'session'
  | 'dashboard'
  | 'admin-overview'
  | 'admin-activity'
  | 'admin-customers'
  | 'admin-organizations'
  | 'admin-organization-support'
  | 'admin-customer-detail'
  | 'admin-customer-update'
  | 'admin-customer-health'
  | 'admin-customer-notes'
  | 'admin-customer-tags'
  | 'admin-tag-catalog'
  | 'admin-analytics'
  | 'admin-cohorts'
  | 'admin-insights'
  | 'admin-revenue'
  | 'admin-audit'
  | 'admin-firehose'
  | 'admin-export-users'
  | 'admin-export-usage'
  | 'admin-export-audit'
  | 'site-analytics'
  | 'site-geo'
  | 'docs-analytics'
  | 'account-analytics'
  | 'account-achievements'
  | 'account-machines'
  | 'billing-portal'
  | 'organization-invitation-email'
  | 'organization-usage'
  | 'organization-audit';

export class LicensingSummaryInvalidInput extends Error {
  readonly _tag = 'LicensingSummaryInvalidInput';
  constructor(
    readonly reason: string,
    override readonly cause?: unknown
  ) {
    super(reason);
  }
}

export class LicensingSummaryStoreUnavailable extends Error {
  readonly _tag = 'LicensingSummaryStoreUnavailable';
  constructor(override readonly cause?: unknown) {
    super('Licensing role lookup unavailable');
  }
}

export class LicensingSummaryServiceUnavailable extends Error {
  readonly _tag = 'LicensingSummaryServiceUnavailable';
  constructor(override readonly cause?: unknown) {
    super('Licensing service unavailable');
  }
}

export class LicensingSummaryWorkerRejected extends Error {
  readonly _tag = 'LicensingSummaryWorkerRejected';
  constructor(
    readonly operation: LicensingServiceOperation,
    readonly status: number
  ) {
    super(`Licensing Worker rejected ${operation}`);
  }
}

export class LicensingSummaryBodyTooLarge extends Error {
  readonly _tag = 'LicensingSummaryBodyTooLarge';
  constructor(readonly operation: LicensingServiceOperation) {
    super(`Licensing ${operation} response is too large`);
  }
}

export class LicensingSummaryInvalidPayload extends Error {
  readonly _tag = 'LicensingSummaryInvalidPayload';
  constructor(
    readonly operation: LicensingServiceOperation,
    override readonly cause?: unknown
  ) {
    super(`Licensing ${operation} response is invalid`);
  }
}

export class AdminOverviewForbidden extends Error {
  readonly _tag = 'AdminOverviewForbidden';
  constructor() {
    super('Admin access required');
  }
}

export type LicensingSummaryError =
  | LicensingSummaryInvalidInput
  | LicensingSummaryStoreUnavailable
  | LicensingSummaryServiceUnavailable
  | LicensingSummaryWorkerRejected
  | LicensingSummaryBodyTooLarge
  | LicensingSummaryInvalidPayload;
