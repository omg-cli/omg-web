import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker from '../src/index.ts';

test('the intelligence API returns current evidence and omits expired sections', async t => {
  const now = new Date().toISOString();
  t.mock.timers.enable({ apis: ['Date'], now: new Date(now) });
  const environment = {
    SEARCH_RATE_LIMIT: { limit: async () => ({ success: true }) },
    ASSETS: { fetch: async () => new Response(null) },
    ADVISORY_STREAM: {
      getByName: () => ({
        fetch: async () =>
          Response.json({
            version: 'verified',
            status: null,
            recent: null,
            inventory: { asOf: now, windowStart: now, stored: 123, published: 7 },
            zeroDays: { checkedAt: '2026-01-01T00:00:00.000Z', current: true, entries: [] },
          }),
      }),
    },
  };
  const response = await worker.fetch(
    new Request('https://cve.example/api/v1/intelligence'),
    environment,
    { waitUntil() {} }
  );
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.deepEqual(await response.json(), {
    schema_version: 1,
    snapshot_version: 'verified',
    served_at: now,
    cve_inventory: { asOf: now, windowStart: now, stored: 123, published: 7 },
    cve_index_confirmation: null,
    zero_day_index_confirmation: null,
    recent_cves: null,
    documented_zero_days: null,
    package_advisories: null,
    data_notices: '/sources#data-notices',
  });
});

test(
  'dashboard and asset HEAD return before discarded bodies finish cleaning up',
  { timeout: 500 },
  async () => {
    const cleanup = new AbortController();
    const pendingBody = () =>
      new ReadableStream<Uint8Array>({
        cancel() {
          return new Promise<void>(resolve => {
            cleanup.signal.addEventListener('abort', () => resolve(), { once: true });
          });
        },
      });
    const environment = {
      SEARCH_RATE_LIMIT: { limit: async () => ({ success: true }) },
      ASSETS: { fetch: async () => new Response(pendingBody()) },
      ADVISORY_STREAM: {
        getByName: () => ({ fetch: async () => new Response(pendingBody(), { status: 503 }) }),
      },
    };
    const context = { waitUntil() {} };

    try {
      const [index, asset] = await Promise.all([
        worker.fetch(new Request('https://cve.example/'), environment, context),
        worker.fetch(
          new Request('https://cve.example/dashboard.css', { method: 'HEAD' }),
          environment,
          context
        ),
      ]);
      assert.equal(index.status, 503);
      assert.equal(asset.status, 200);
      assert.equal(asset.body, null);
    } finally {
      cleanup.abort();
    }
  }
);

test('intake publication reports the queue error even when body cleanup fails', async () => {
  const body = new ReadableStream<Uint8Array>({
    cancel() {
      throw new Error('queue body cleanup failed');
    },
  });
  const environment = {
    SEARCH_RATE_LIMIT: { limit: async () => ({ success: true }) },
    ASSETS: { fetch: async () => new Response(null) },
    ADVISORY_STREAM: {
      getByName: () => ({ fetch: async () => new Response(body, { status: 503 }) }),
    },
  };

  await assert.rejects(
    worker.tail(
      [{ scriptName: 'omg-advisories', outcome: 'ok', event: { cron: '* * * * *' } }],
      environment
    ),
    /Could not queue advisory dashboard update/u
  );
});

test('routes keyword searches to fresh private evidence and CVE IDs to exact records', async () => {
  const searched: string[] = [];
  const environment = {
    SEARCH_RATE_LIMIT: { limit: async () => ({ success: true }) },
    ASSETS: { fetch: async () => new Response(null) },
    ADVISORY_STREAM: {
      getByName: () => ({
        fetch: async () =>
          Response.json({
            version: 'current-evidence',
            status: null,
            recent: null,
            zeroDays: {
              checkedAt: new Date().toISOString(),
              current: true,
              entries: [
                {
                  id: 'CVE-2026-18765',
                  product: 'Example WordPress plugin',
                  source: 'Project Zero',
                  patched: null,
                  archived: false,
                  evidence: 'https://projectzero.google/0day.html',
                },
              ],
            },
          }),
      }),
    },
    EVIDENCE_ARCHIVE: {
      async fetch(request: Request) {
        const url = new URL(request.url);
        assert.equal(url.pathname, '/cve-search');
        const query = url.searchParams.get('q');
        if (query === null) return new Response(null, { status: 400 });
        searched.push(query);
        return Response.json({
          query,
          asOf: '2026-11-30T16:25:00.000Z',
          windowStart: '2026-10-31T16:25:00.000Z',
          cves: [
            {
              id: 'CVE-2026-12345',
              title: '<Example> WordPress',
              modifiedAt: '2026-11-30T16:20:00.000Z',
            },
          ],
          packages: [],
          cveCandidatesLimited: true,
          cveResultsLimited: false,
          packageCandidatesLimited: false,
          packageResultsLimited: false,
        });
      },
    },
  };
  const context = { waitUntil() {} };
  const keyword = await worker.fetch(
    new Request('https://cve.example/search?q=Example++WordPress'),
    environment,
    context
  );
  assert.equal(keyword.status, 200);
  assert.equal(keyword.headers.get('Cache-Control'), 'no-store');
  const html = await keyword.text();
  assert.match(html, /&lt;Example&gt; WordPress/u);
  assert.match(html, /Documented zero-days<\/h2>/u);
  assert.match(html, /Example WordPress plugin/u);
  assert.doesNotMatch(html, /href="\/cves\/CVE-2026-18765"/u);
  assert.match(html, /limited set of recent records/u);

  const id = await worker.fetch(
    new Request('https://cve.example/search?q=cve-2026-12345'),
    environment,
    context
  );
  assert.equal(id.status, 303);
  assert.equal(id.headers.get('Location'), '/cves/CVE-2026-12345');
  const invalid = await worker.fetch(
    new Request('https://cve.example/search?q=a&q=b'),
    environment,
    context
  );
  assert.equal(invalid.status, 400);
  const limited = await worker.fetch(
    new Request('https://cve.example/search?q=linux'),
    {
      ...environment,
      SEARCH_RATE_LIMIT: { limit: async () => ({ success: false }) },
    },
    context
  );
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('Retry-After'), '60');
  assert.deepEqual(searched, ['Example WordPress']);
});
