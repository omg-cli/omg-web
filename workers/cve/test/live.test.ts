import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { test } from 'node:test';
import { Schema } from 'effect';
import { advisoryOrigin, type RecordDetails } from '../src/advisories.ts';
import enrichmentWorker from '../src/enrichment-worker.ts';
import { AdvisoryStream, dashboardSnapshot, isIntakeEvent } from '../src/stream.ts';
import { readTracker, type ExploitationReport } from '../src/zero-days.ts';
import { parseChrome } from '../src/vendor-signals.ts';
import { detail, renderLive } from '../src/views.ts';

test('publishes committed evidence to an open stream independently of archive intake', async () => {
  const stored = new Map<string, unknown>();
  const storage: ConstructorParameters<typeof AdvisoryStream>[0]['storage'] = {
    async get<A>(key: string) {
      // SAFETY: The test stores values through the same typed storage interface.
      return stored.get(key) as A | undefined;
    },
    async put<A>(key: string, value: A) {
      stored.set(key, value);
    },
    async getAlarm() {
      return null;
    },
    async setAlarm() {},
    async transaction(callback) {
      return callback(storage);
    },
  };
  const delivered: string[] = [];
  const socket = {
    send: (value: Parameters<WebSocket['send']>[0]) => delivered.push(String(value)),
    close() {},
  };
  const stream = new AdvisoryStream(
    { storage, acceptWebSocket() {}, getWebSockets: () => [socket] },
    {}
  );
  const newer = '2026-11-25T14:42:05.000Z';
  const older = '2026-11-25T14:41:05.000Z';
  const send = (checkedAt: string) =>
    stream.fetch(
      new Request('https://dashboard-stream.internal/evidence', {
        method: 'POST',
        body: JSON.stringify({
          generation: Date.parse(checkedAt),
          zeroDays: { entries: [], checkedAt, current: true },
        }),
      })
    );

  assert.equal((await send(newer)).status, 202);
  assert.equal((await send(older)).status, 202);
  const snapshot = await (
    await stream.fetch(new Request('https://dashboard-stream.internal/snapshot'))
  ).json();
  assert.equal(snapshot.status, null);
  assert.equal(snapshot.zeroDays.checkedAt, newer);
  assert.deepEqual(delivered, [snapshot.version]);
});

test('uses only documented tracker rows with a valid CVE identity', () => {
  const data = [
    '"CVE","Vendor","Product","Date Discovered","Date Patched","Advisory"',
    '"CVE-2026-12017","Example, Inc.","Client ""Pro""","2026-11-07","2026-11-08","https://support.apple.com/guide"',
    '"CVE-2026-12345","Example","Suite","???","2026-02-30","http://outside.example/"',
    '"???","Example","Client","???","2026-02-14",""',
  ].join('\r\n');
  const entries = readTracker(data);
  assert.equal(entries.length, 2);
  assert.equal(entries[0]?.product, 'Example, Inc. Client "Pro"');
  assert.equal(entries[0]?.patched, '2026-11-08');
  assert.equal(entries[0]?.discovered, '2026-11-07');
  assert.equal(entries[0]?.vendorAdvisory, 'https://support.apple.com/guide');
  assert.equal(entries[1]?.patched, null);
  assert.equal(entries[1]?.vendorAdvisory, null);
  assert.throws(() => readTracker('<html>Upstream unavailable</html>'), /export changed/);
});

test('reacts to producer intake completion and ignores public reads and refused writes', () => {
  const producer = { scriptName: 'omg-advisories', outcome: 'ok' };
  const request = { method: 'POST', url: 'https://advisories.latham.cloud/internal/ingest' };
  assert.equal(isIntakeEvent({ ...producer, event: { cron: '*/5 * * * *' } }), true);
  assert.equal(isIntakeEvent({ ...producer, event: { request, response: { status: 200 } } }), true);
  assert.equal(
    isIntakeEvent({ ...producer, event: { request, response: { status: 401 } } }),
    false
  );
  assert.equal(
    isIntakeEvent({
      ...producer,
      event: { request: { ...request, method: 'GET' }, response: { status: 200 } },
    }),
    false
  );
  assert.equal(isIntakeEvent({ ...producer, scriptName: 'omg-cve', event: null }), false);
  assert.equal(
    isIntakeEvent({ ...producer, scriptName: 'omg-cve-enrichment', event: null }),
    false
  );
});

test('separates published Chrome CVEs from explicit reports of exploitation', () => {
  const out = parseChrome({
    feed: {
      entry: [
        {
          title: { $t: 'Stable Channel Update for Desktop' },
          published: { $t: '2026-11-09T12:52:57.820-08:00' },
          updated: { $t: '2026-11-11T12:10:24.691-08:00' },
          link: [
            {
              rel: 'alternate',
              href: 'https://chromereleases.googleblog.com/2026/11/stable-channel-update.html',
            },
          ],
          content: {
            $t: '<p>CVE-2026-12345 and CVE-2026-23456 are fixed.</p><p>Google is aware that an exploit for <strong>CVE-2026-12345</strong> exists in the wild.</p>',
          },
        },
      ],
    },
  });
  assert.deepEqual(
    out.map(({ cve_id, exploited }) => [cve_id, exploited]),
    [
      ['CVE-2026-12345', true],
      ['CVE-2026-23456', false],
    ]
  );
  assert.equal(out[0]?.published, '2026-11-09T20:52:57.820Z');
});

test('links a publisher exploitation report before the canonical CVE is available', () => {
  const now = '2026-11-09T20:52:57.820Z';
  const advisoryUrl = 'https://chromereleases.googleblog.com/2026/11/stable-channel-update.html';
  const html = renderLive(
    {
      version: 'test',
      status: null,
      recent: null,
      zeroDays: {
        entries: [],
        checkedAt: now,
        current: true,
        publisher: {
          checkedAt: now,
          complete: true,
          lastNewSignal: now,
          signals: 1,
          knownExploited: 1,
          recentExploitation: [
            { id: 'CVE-2026-12345', published: now, advisoryUrl, archived: false },
          ],
        },
      },
    },
    Date.parse(now)
  );
  assert.ok(html.includes('Reported exploitation'));
  assert.ok(
    html.includes(`<a href="${advisoryUrl}">CVE-2026-12345</a><span>CVE record pending</span>`)
  );
  assert.ok(!html.includes('href="/cves/CVE-2026-12345"'));
});

test('shows a pending Project Zero CVE and an install-relevant report with no CVE', () => {
  const checkedAt = '2026-11-25T14:42:05.000Z';
  const html = renderLive(
    {
      version: 'test',
      status: null,
      recent: null,
      zeroDays: {
        entries: [
          {
            id: 'CVE-2026-12345',
            source: 'Project Zero',
            product: 'Example runtime',
            patched: null,
            evidence: 'https://projectzero.google/0day.html',
            archived: false,
          },
        ],
        checkedAt,
        current: true,
        packages: {
          sources: [],
          recent: [
            {
              id: 'GHSA-1234-5678-abcd',
              cveId: null,
              kind: 'malware',
              advisoryUrl: 'https://github.com/advisories/GHSA-1234-5678-abcd',
              publishedAt: checkedAt,
              observedAt: checkedAt,
              packages: [
                { ecosystem: 'npm', name: 'example-package', range: '= 1.2.3', fixed: null },
              ],
            },
          ],
        },
      },
    },
    Date.parse(checkedAt)
  );
  assert.ok(html.includes('CVE record pending'));
  assert.ok(!html.includes('href="/cves/CVE-2026-12345"'));
  assert.ok(html.includes('https://github.com/advisories/GHSA-1234-5678-abcd'));
  assert.ok(html.includes('example-package'));
  assert.ok(html.includes('= 1.2.3'));
});

function createMemoryStream(environment: ConstructorParameters<typeof AdvisoryStream>[1] = {}) {
  const stored = new Map<string, unknown>();
  const alarms: number[] = [];
  const storage: ConstructorParameters<typeof AdvisoryStream>[0]['storage'] = {
    async get<A>(key: string) {
      // SAFETY: The test stores values through the same typed storage interface.
      return stored.get(key) as A | undefined;
    },
    async put<A>(key: string, value: A) {
      stored.set(key, value);
    },
    async getAlarm() {
      return null;
    },
    async setAlarm(time) {
      alarms.push(time);
    },
    async transaction(callback) {
      return callback(storage);
    },
  };
  const delivered: string[] = [];
  const socket = {
    send: (value: Parameters<WebSocket['send']>[0]) => delivered.push(String(value)),
    close() {},
  };
  const stream = new AdvisoryStream(
    { storage, acceptWebSocket() {}, getWebSockets: () => [socket] },
    environment
  );
  return { stream, delivered, alarms };
}

const decodeSnapshot = Schema.decodeUnknownSync(Schema.NullOr(dashboardSnapshot));

test('cold snapshot readers share one refresh without scheduling a second refresh', async t => {
  const { stream, alarms, delivered } = createMemoryStream({
    EVIDENCE_ARCHIVE: { fetch: async () => new Response(null, { status: 404 }) },
  });
  const { promise, resolve } = Promise.withResolvers<void>();
  const api = t.mock.method(globalThis, 'fetch', async () => {
    await promise;
    return new Response(null, { status: 503 });
  });
  const snapshot = () => stream.fetch(new Request('https://dashboard-stream.internal/snapshot'));
  const first = snapshot();
  const second = snapshot();
  try {
    await setImmediate();
    assert.equal(api.mock.callCount(), 2);
  } finally {
    resolve();
    await Promise.all([first, second]);
  }
  assert.equal(alarms.length, 0);
  assert.equal(delivered.length, 1);
});

test('an intake alarm during cold hydration schedules one follow-up refresh', async t => {
  const { stream, alarms } = createMemoryStream({
    EVIDENCE_ARCHIVE: { fetch: async () => new Response(null, { status: 404 }) },
  });
  const { promise, resolve } = Promise.withResolvers<void>();
  t.mock.method(globalThis, 'fetch', async () => {
    await promise;
    return new Response(null, { status: 503 });
  });
  const first = stream.fetch(new Request('https://dashboard-stream.internal/snapshot'));
  try {
    await setImmediate();
    const pending = stream.alarm();
    resolve();
    await pending;
  } finally {
    resolve();
    await first;
  }
  assert.equal(alarms.length, 1);
});

test('preserves baseline counts and marks feeds stale when /v1/status fails', async () => {
  const { stream, delivered } = createMemoryStream({
    EVIDENCE_ARCHIVE: {
      async fetch() {
        return new Response(null, { status: 404 });
      },
    },
  });
  const checkedAt = '2026-11-29T07:30:00.000Z';
  let failStatus = false;
  let canceledErrorBody = false;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input: string | URL | Request): Promise<Response> => {
    const url = input instanceof Request ? input.url : String(input);
    if (url.startsWith(`${advisoryOrigin}/v1/status`)) {
      if (failStatus) {
        return new Response(
          new ReadableStream({
            cancel() {
              canceledErrorBody = true;
            },
          }),
          { status: 503 }
        );
      }
      return Response.json({
        schema_version: 1,
        baseline: { imported: 1234, caught_up: true, archive_verified: true },
        bootstrap_complete: true,
        feeds: [
          {
            source: 'cve',
            checked_at: checkedAt,
            fetched_at: checkedAt,
            complete: true,
            fresh: true,
            error: null,
          },
        ],
      });
    }
    if (url.startsWith(`${advisoryOrigin}/v1/cves/recent`)) {
      return Response.json({
        schema_version: 1,
        as_of: checkedAt,
        window_start: '2026-10-30T07:30:00.000Z',
        checked_at: checkedAt,
        complete: true,
        next_cursor: null,
        records: [],
      });
    }
    throw new Error(`Unexpected fetch URL: ${url}`);
  };

  try {
    await stream.alarm();
    const initial = decodeSnapshot(
      await (await stream.fetch(new Request('https://dashboard-stream.internal/snapshot'))).json()
    );
    assert.ok(initial);
    assert.equal(initial.status?.baseline.imported, 1234);
    assert.equal(initial.status?.feeds[0]?.fresh, true);
    assert.equal(delivered.length, 1);

    failStatus = true;
    await stream.alarm();
    assert.equal(canceledErrorBody, true);
    const stale = decodeSnapshot(
      await (await stream.fetch(new Request('https://dashboard-stream.internal/snapshot'))).json()
    );
    assert.ok(stale);
    assert.notEqual(stale.version, initial.version);
    assert.equal(stale.status?.baseline.imported, 1234);
    assert.equal(stale.status?.feeds[0]?.checked_at, checkedAt);
    assert.equal(stale.status?.feeds[0]?.fresh, false);
    assert.equal(delivered.length, 2);

    const html = renderLive(stale, Date.parse(checkedAt));
    assert.ok(html.includes('1,234'));
    assert.ok(html.includes('CVE feed stale'));
    assert.ok(!html.includes('CVE feed unavailable'));

    await stream.alarm();
    const repeated = decodeSnapshot(
      await (await stream.fetch(new Request('https://dashboard-stream.internal/snapshot'))).json()
    );
    assert.equal(repeated?.version, stale.version);
    assert.equal(delivered.length, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('returns 404 for removed POST /sync endpoint on enrichment worker', async () => {
  const response = await enrichmentWorker.fetch(
    new Request('https://enrichment.internal/sync', { method: 'POST' }),
    {
      ADVISORY_DATABASE: { connectionString: 'postgres://localhost/unused' },
      ADVISORY_STREAM: {
        getByName: () => ({ fetch: async () => new Response(null, { status: 202 }) }),
      },
    }
  );
  assert.equal(response.status, 404);
});

test('applies consecutive same-millisecond evidence updates when generation is strictly monotonic', async () => {
  const { stream, delivered } = createMemoryStream();
  const checkedAt = '2026-11-29T07:30:00.000Z';
  const baseGeneration = Date.parse(checkedAt);
  const publish = (generation: number, current: boolean) =>
    stream.fetch(
      new Request('https://dashboard-stream.internal/evidence', {
        method: 'POST',
        body: JSON.stringify({
          generation,
          zeroDays: { entries: [], checkedAt, current },
        }),
      })
    );

  assert.equal((await publish(baseGeneration, false)).status, 202);
  const first = decodeSnapshot(
    await (await stream.fetch(new Request('https://dashboard-stream.internal/snapshot'))).json()
  );
  assert.equal(first?.zeroDays.current, false);
  assert.equal(delivered.length, 1);

  assert.equal((await publish(baseGeneration, true)).status, 202);
  const duplicate = decodeSnapshot(
    await (await stream.fetch(new Request('https://dashboard-stream.internal/snapshot'))).json()
  );
  assert.equal(duplicate?.version, first?.version);
  assert.equal(duplicate?.zeroDays.current, false);
  assert.equal(delivered.length, 1);

  assert.equal((await publish(Math.max(baseGeneration, baseGeneration + 1), true)).status, 202);
  const updated = decodeSnapshot(
    await (await stream.fetch(new Request('https://dashboard-stream.internal/snapshot'))).json()
  );
  assert.notEqual(updated?.version, first?.version);
  assert.equal(updated?.zeroDays.current, true);
  assert.equal(delivered.length, 2);
});

test('hydrates the live publication tile from later revision pages', async t => {
  const { stream } = createMemoryStream({
    EVIDENCE_ARCHIVE: { fetch: async () => new Response(null, { status: 404 }) },
  });
  const checkedAt = '2026-11-30T16:25:00.000Z';
  const published = {
    id: 'CVE-2026-5678',
    state: 'PUBLISHED',
    modified_at: checkedAt,
    published_at: checkedAt,
    fetched_at: checkedAt,
  };
  const read: string[] = [];
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.pathname === '/v1/status') return new Response(null, { status: 503 });
    const cursor = url.searchParams.get('cursor');
    read.push(cursor ?? 'first');
    return Response.json({
      schema_version: 1,
      as_of: checkedAt,
      window_start: '2026-10-31T16:25:00.000Z',
      checked_at: checkedAt,
      complete: false,
      next_cursor: cursor ? null : 'cGFnZS0y',
      records: cursor
        ? [published]
        : [{ ...published, id: 'CVE-2026-6789', published_at: '2026-11-01T00:00:00.000Z' }],
    });
  });

  const snapshot = new Request('https://dashboard-stream.internal/snapshot');
  const state = decodeSnapshot(await (await stream.fetch(snapshot)).json());
  assert.ok(state?.recent);
  assert.deepEqual(read, ['first', 'cGFnZS0y']);
  assert.deepEqual(state.recent.publications_24h, { count: 1, lowerBound: true });
  assert.match(
    renderLive(state, Date.parse(checkedAt)),
    /New CVEs · 24h<\/dt><dd>≥1<span>Partial publication count/u
  );
  assert.match(
    renderLive(
      { ...state, recent: { ...state.recent, publications_24h: { count: 0, lowerBound: true } } },
      Date.parse(checkedAt)
    ),
    /New CVEs · 24h<\/dt><dd>—<span>Partial publication count/u
  );
});

test('keeps vendor, catalog and EPSS dates distinct on a CVE record', () => {
  const checkedAt = '2026-11-30T16:45:00.000Z';
  const id = 'CVE-2026-102764';
  const record: RecordDetails = {
    schema_version: 1,
    provenance: {
      id,
      state: 'PUBLISHED',
      published_at: '2026-10-15T18:00:00.000Z',
      modified_at: '2026-10-16T18:00:00.000Z',
      fetched_at: checkedAt,
      payload_sha256: 'a'.repeat(64),
    },
    kev: { cveID: id, dateAdded: '2026-10-16' },
    kev_complete: true,
    kev_checked_at: checkedAt,
  };
  const evidence: ExploitationReport = {
    zeroDay: {
      id,
      product: 'BeyondTrust Remote Support',
      source: 'Vendor disclosure',
      evidence: 'https://www.beyondtrust.com/blog/entry/bt26-05',
      firstObservedExploitation: '2026-08-29',
      patched: '2026-10-08',
      epss: 0.098,
      epssDate: '2026-11-23',
    },
    vendor: [
      {
        provider: 'ENISA EUVD',
        advisoryUrl: 'https://euvd.enisa.europa.eu/vulnerability/EUVD-2026-102427',
        published: '2026-10-15T00:00:00.000Z',
        received: checkedAt,
        exploited: true,
        exploitedSince: '2026-10-16',
        exploitationReceived: checkedAt,
      },
    ],
  };

  const now = Date.parse(checkedAt);
  const current = detail(record, evidence, now, { epss: 0.00976, date: '2026-11-30' });

  assert.match(current, /Vendor first observed exploitation 29 Aug/u);
  assert.match(current, /Patched 8 Oct/u);
  assert.match(current, /EUVD exploitation date/u);
  assert.match(current, /FIRST EPSS 0\.976% on 2026-11-30/u);
  assert.doesNotMatch(current, /9\.8%/u);
  assert.match(detail(record, evidence, now, null), /Stored EPSS snapshot 9\.8% on 2026-11-23/u);
});

test('uses the stored inventory count without paginating the revision sample', async t => {
  const asOf = '2026-11-30T16:25:00.000Z';
  const inventory = {
    asOf,
    windowStart: '2026-11-29T16:25:00.000Z',
    stored: 429403,
    published: 1542,
  };
  const { stream } = createMemoryStream({
    EVIDENCE_ARCHIVE: {
      async fetch(request) {
        assert.equal(new URL(request.url).pathname, '/cve-inventory');
        return Response.json(inventory);
      },
    },
  });
  const api = t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.pathname === '/v1/status') return new Response(null, { status: 503 });

    assert.equal(url.searchParams.has('cursor'), false);
    return Response.json({
      schema_version: 1,
      as_of: asOf,
      window_start: '2026-10-31T16:25:00.000Z',
      checked_at: asOf,
      complete: false,
      next_cursor: 'cGFnZS0y',
      records: [],
    });
  });
  const reply = await stream.fetch(new Request('https://dashboard-stream.internal/snapshot'));
  const snapshot = decodeSnapshot(await reply.json());

  assert.equal(api.mock.callCount(), 2);
  assert.deepEqual(snapshot?.inventory, inventory);

  const html = renderLive(snapshot, Date.parse(asOf));
  assert.match(html, /Stored CVEs<\/dt><dd>429,403<span>Measured/u);
  assert.match(html, /New CVEs · 24h<\/dt><dd>1,542<span>Stored publications/u);
});
