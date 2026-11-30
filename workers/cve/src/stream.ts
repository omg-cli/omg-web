import { Schema } from 'effect';
import { cveId, feedStatus, recentPage, recentPath } from './advisories.ts';
import { advisoryJson, discardResponseBody } from './sources.ts';
import { cveInventory } from './inventory.ts';
import { checkZeroDays, watchedPublishers, zeroDayView } from './zero-days.ts';
const clock = recentPage.fields.as_of;
const indexObservation = Schema.Struct({
  id: Schema.String.pipe(Schema.pattern(cveId)),
  publishedAt: clock,
  confirmedAt: clock,
  source: Schema.optional(Schema.String),
  sourceUrl: Schema.optional(Schema.String.pipe(Schema.startsWith('https://'))),
});
export type IndexObservation = typeof indexObservation.Type;

export const dashboardSnapshot = Schema.Struct({
  version: Schema.String,
  status: Schema.NullOr(feedStatus),
  recent: Schema.NullOr(recentPage),
  inventory: Schema.optional(Schema.NullOr(cveInventory)),
  zeroDays: zeroDayView,
  cveIndex: Schema.optional(Schema.NullOr(indexObservation)),
  zeroDayIndex: Schema.optional(Schema.NullOr(indexObservation)),
});
export type DashboardSnapshot = typeof dashboardSnapshot.Type;

export const streamPath = 'https://dashboard-stream.internal';
export const streamName = 'public-dashboard';
const key = 'dashboard-v4';
const evidenceGenerationKey = 'evidence-generation';
const emptyZeroDays = { entries: [], checkedAt: null, current: false };
export const archiveOrigin = 'https://enrichment.internal';
const evidenceUpdate = Schema.Struct({
  generation: Schema.Number.pipe(Schema.int(), Schema.nonNegative()),
  zeroDays: zeroDayView,
});

export interface EvidenceBinding {
  EVIDENCE_ARCHIVE?: { fetch(request: Request): Promise<Response> };
}

export interface DashboardBinding {
  ADVISORY_STREAM: { getByName(name: string): { fetch(request: Request): Promise<Response> } };
}

interface SnapshotStorage {
  get<A>(name: string): Promise<A | undefined>;
  put<A>(name: string, value: A): Promise<void>;
}

interface StreamStorage extends SnapshotStorage {
  transaction<A>(callback: (transaction: SnapshotStorage) => Promise<A>): Promise<A>;
  getAlarm(): Promise<number | null>;
  setAlarm(time: number): Promise<void>;
}

interface StreamState {
  storage: StreamStorage;
  acceptWebSocket(socket: WebSocket): void;
  getWebSockets(): Pick<WebSocket, 'send' | 'close'>[];
}

declare const WebSocketPair: new () => { 0: WebSocket; 1: WebSocket };

export interface TailEvent {
  scriptName?: string | null;
  outcome: string;
  event:
    | null
    | { cron: string }
    | {
        request: { method: string; url: string };
        response?: { status: number };
      }
    | { scheduledTime: number };
}

const publishingRoutes = new Set([
  '/internal/ingest',
  '/internal/cve-refresh',
  '/internal/baseline',
  '/internal/baseline/verify',
]);

export function isIntakeEvent(trace: TailEvent) {
  if (trace.scriptName !== 'omg-advisories') return false;
  const event = trace.event;
  if (event === null || 'cron' in event || 'scheduledTime' in event) return true;
  return (
    trace.outcome === 'ok' &&
    'request' in event &&
    event.request.method === 'POST' &&
    event.response?.status === 200 &&
    publishingRoutes.has(new URL(event.request.url).pathname)
  );
}

function latestIndexObservation(
  candidates: ReadonlyArray<Omit<IndexObservation, 'confirmedAt'>>,
  previous: IndexObservation | null,
  confirmedAt: string
) {
  let latest = previous;
  for (const candidate of candidates) {
    if (
      candidate.publishedAt > confirmedAt ||
      (latest && candidate.publishedAt <= latest.publishedAt)
    )
      continue;
    latest = { ...candidate, confirmedAt };
  }
  return latest;
}

export class AdvisoryStream {
  private readonly state: StreamState;
  private readonly environment: EvidenceBinding;
  private refreshing: Promise<void> | null = null;
  private pending = false;

  constructor(state: StreamState, environment: EvidenceBinding) {
    this.state = state;
    this.environment = environment;
  }

  async fetch(request: Request): Promise<Response> {
    const path = new URL(request.url).pathname;
    if (path === '/evidence' && request.method === 'POST') {
      let evidence;
      try {
        evidence = Schema.decodeUnknownSync(evidenceUpdate)(await request.json());
      } catch {
        return new Response(null, { status: 400 });
      }
      await this.merge({ zeroDays: evidence.zeroDays }, evidence.generation);
      return new Response(null, { status: 202 });
    }
    if (path === '/refresh' && request.method === 'POST') {
      if ((await this.state.storage.getAlarm()) === null) {
        await this.state.storage.setAlarm(Date.now());
      }
      return new Response(null, { status: 202 });
    }

    if (path !== '/snapshot' && path !== '/subscribe') return new Response(null, { status: 404 });
    let snapshot = await this.state.storage.get<DashboardSnapshot>(key);
    if (path === '/snapshot' && !snapshot) {
      await this.refresh();
      snapshot = await this.state.storage.get<DashboardSnapshot>(key);
    }
    if (path === '/snapshot') return Response.json(snapshot ?? null);

    if (this.state.getWebSockets().length >= 2000) return new Response(null, { status: 503 });
    const pair = new WebSocketPair();
    this.state.acceptWebSocket(pair[1]);
    if (snapshot) pair[1].send(snapshot.version);
    const upgrade: ResponseInit & { webSocket: WebSocket } = { status: 101, webSocket: pair[0] };
    return new Response(null, upgrade);
  }

  async alarm() {
    await this.refresh(true);
  }

  webSocketMessage(socket: WebSocket) {
    socket.close(1008, 'Read only');
  }

  private async refresh(fromAlarm = false) {
    if (this.refreshing) {
      if (fromAlarm) this.pending = true;
      return this.refreshing;
    }
    this.refreshing = this.update();
    try {
      await this.refreshing;
    } finally {
      this.refreshing = null;
      if (this.pending) {
        this.pending = false;
        await this.state.storage.setAlarm(Date.now());
      }
    }
  }

  private async readInventory() {
    const response = await this.environment.EVIDENCE_ARCHIVE?.fetch(
      new Request(archiveOrigin + '/cve-inventory', { signal: AbortSignal.timeout(3_000) })
    );

    if (!response?.ok) {
      discardResponseBody(response);
      return null;
    }

    return Schema.decodeUnknownSync(cveInventory)(await response.json());
  }

  private async update() {
    const [feeds, records, inventoryResult] = await Promise.allSettled([
      advisoryJson('/v1/status', feedStatus, true),
      advisoryJson(recentPath(null), recentPage, true),
      this.readInventory(),
    ]);
    const status = feeds.status === 'fulfilled' ? feeds.value : null;
    const recent = records.status === 'fulfilled' ? records.value : null;
    const inventory = inventoryResult.status === 'fulfilled' ? inventoryResult.value : null;
    await this.merge({ status, inventory, recent });
    if (!this.environment.EVIDENCE_ARCHIVE) {
      const old = await this.state.storage.get<DashboardSnapshot>(key);
      await this.merge({ zeroDays: await checkZeroDays(old?.zeroDays ?? null, new Date()) });
    }
  }

  private async merge(patch: Partial<Omit<DashboardSnapshot, 'version'>>, generation?: number) {
    const version = await this.state.storage.transaction(async transaction => {
      if (generation !== undefined) {
        const latest = await transaction.get<number>(evidenceGenerationKey);
        if (latest !== undefined && latest >= generation) return null;
        await transaction.put(evidenceGenerationKey, generation);
      }
      const previous =
        (await transaction.get<DashboardSnapshot>(key)) ??
        (await transaction.get<DashboardSnapshot>('dashboard-v3'));
      const fields = {
        status: previous?.status ?? null,
        recent: previous?.recent ?? null,
        inventory: previous?.inventory ?? null,
        zeroDays: previous?.zeroDays ?? emptyZeroDays,
        cveIndex: previous?.cveIndex ?? null,
        zeroDayIndex: previous?.zeroDayIndex ?? null,
      };
      const next = { ...fields, ...patch };
      if (patch.recent === null && previous?.recent)
        next.recent = { ...previous.recent, complete: false };
      if (patch.status === null && previous?.status) {
        next.status = {
          ...previous.status,
          feeds: previous.status.feeds.map(feed => ({ ...feed, fresh: false })),
        };
      }
      const confirmedAt = new Date().toISOString();
      if (patch.recent) {
        const observed = patch.recent.records.flatMap(record =>
          record.state === 'PUBLISHED' &&
          record.published_at === record.modified_at &&
          record.fetched_at >= record.published_at &&
          record.fetched_at <= confirmedAt
            ? [{ id: record.id, publishedAt: record.published_at }]
            : []
        );
        next.cveIndex = latestIndexObservation(observed, fields.cveIndex, confirmedAt);
      }
      if (patch.zeroDays?.current) {
        const documented = new Set(patch.zeroDays.entries.map(entry => entry.id));
        const observed = watchedPublishers(patch.zeroDays).flatMap(publisher =>
          publisher.complete
            ? (publisher.recentExploitation ?? []).flatMap(report =>
                report.originalExploitationReport && documented.has(report.id)
                  ? [
                      {
                        id: report.id,
                        publishedAt: report.published,
                        source: publisher.provider,
                        sourceUrl: report.advisoryUrl,
                      },
                    ]
                  : []
              )
            : []
        );
        next.zeroDayIndex = latestIndexObservation(observed, fields.zeroDayIndex, confirmedAt);
      }
      if (previous && JSON.stringify(fields) === JSON.stringify(next)) return null;
      const revision = crypto.randomUUID();
      await transaction.put(key, { version: revision, ...next });
      return revision;
    });
    if (!version) return;
    for (const socket of this.state.getWebSockets()) {
      try {
        socket.send(version);
      } catch {
        try {
          socket.close(1011, 'Reconnect for updates');
        } catch {
          // A disconnected socket will be dropped by the runtime.
        }
      }
    }
  }
}
