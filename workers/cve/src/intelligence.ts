import { freshAt } from './advisories.ts';
import { packageFeedLimit, type PackageFeed } from './package-advisories.ts';
import type { DashboardSnapshot, IndexObservation } from './stream.ts';
import type { ZeroDayView } from './zero-days.ts';

const liveMaxAge = 5 * 60_000;

export function currentRevisions(snapshot: DashboardSnapshot | null, now: number) {
  const page = snapshot?.recent;
  return page && freshAt(page.as_of, now, liveMaxAge) && freshAt(page.checked_at, now, liveMaxAge)
    ? page
    : null;
}

export function currentInventory(snapshot: DashboardSnapshot | null, now: number) {
  const inventory = snapshot?.inventory;
  return inventory && freshAt(inventory.asOf, now, liveMaxAge) ? inventory : null;
}

export function currentZeroDays(feed: ZeroDayView | null, now: number) {
  return feed?.current && freshAt(feed.checkedAt, now, liveMaxAge) ? feed.entries : null;
}

export function currentIndex(sample: IndexObservation | null | undefined, now: number) {
  return sample &&
    freshAt(sample.publishedAt, now, 24 * 60 * 60_000) &&
    Date.parse(sample.confirmedAt) >= Date.parse(sample.publishedAt) &&
    Date.parse(sample.confirmedAt) <= now
    ? sample
    : null;
}

export function currentPackages(feed: PackageFeed | undefined, now: number): PackageFeed {
  const sources =
    feed?.sources.filter(source => {
      const cadence = source.provider === 'OSV' ? 5 : 15;
      const age = now - Date.parse(source.checkedAt);
      return age >= 0 && age <= (2 * cadence + 2) * 60_000;
    }) ?? [];
  const recent = (['malware', 'reviewed'] as const).flatMap(kind => {
    const providers = new Set(
      sources.filter(source => source.kind === kind).map(source => source.provider ?? 'GitHub')
    );
    return (
      feed?.recent
        .filter(
          row =>
            row.kind === kind &&
            providers.has(
              row.advisoryUrl.startsWith('https://github.com/advisories/') ? 'GitHub' : 'OSV'
            )
        )
        .slice(0, packageFeedLimit) ?? []
    );
  });
  return { sources, recent };
}

export function publicIntelligence(snapshot: DashboardSnapshot | null, now: number) {
  const recent = currentRevisions(snapshot, now);
  const feed = snapshot?.zeroDays ?? null;
  const zeroDays = currentZeroDays(feed, now);
  const packages = currentPackages(feed?.packages, now);
  return {
    schema_version: 1,
    snapshot_version: snapshot?.version ?? null,
    served_at: new Date(now).toISOString(),
    cve_inventory: currentInventory(snapshot, now),
    cve_index_confirmation: recent ? currentIndex(snapshot?.cveIndex, now) : null,
    zero_day_index_confirmation: zeroDays ? currentIndex(snapshot?.zeroDayIndex, now) : null,
    recent_cves: recent
      ? {
          as_of: recent.as_of,
          checked_at: recent.checked_at,
          complete: recent.complete,
          records: recent.records,
        }
      : null,
    documented_zero_days: zeroDays
      ? {
          checked_at: feed?.checkedAt,
          records: zeroDays.map(({ id, product, source, evidence, patched, archived }) => ({
            id,
            product,
            source,
            evidence,
            patched,
            indexed: archived !== false,
          })),
        }
      : null,
    package_advisories: packages.sources.length
      ? {
          source_checks: packages.sources,
          complete:
            packages.sources.length === 4 && packages.sources.every(source => source.complete),
          records: packages.recent,
        }
      : null,
    data_notices: '/sources#data-notices',
  };
}
