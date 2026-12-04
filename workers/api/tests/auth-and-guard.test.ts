import '../src/cloudflare-test.d.ts';
import { Effect } from 'effect';
import * as Schema from 'effect/Schema';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { env, createExecutionContext, waitOnExecutionContext } from 'cloudflare:test';
import worker from '../src/worker';
import { sendVerificationCode } from '../src/handlers/auth';
import { handleCheckoutSessionStatus } from '../src/handlers/billing';
import secureOtpMigration from '../migrations/012_secure_otp.sql?raw';
import { LicensingRoutes } from '../../../shared/licensing-routes';

const TEST_EMAIL = 'otp@example.com';
const VICTIM_EMAIL = 'victim@example.com';
const TEST_JWT_SECRET = 'test-jwt-secret-for-otp-hmac';
const TEST_TURNSTILE_SECRET = 'test-turnstile-secret';

/** Stub only the provider transport; keep verification, OTP and D1 logic real. */
function mockTurnstileTransport() {
  env.TURNSTILE_SECRET_KEY = TEST_TURNSTILE_SECRET;
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const request = new Request(input, init);
    if (request.url !== 'https://challenges.cloudflare.com/turnstile/v0/siteverify') {
      throw new Error(`Unexpected network request in OTP test: ${request.url}`);
    }
    expect(request.method).toBe('POST');
    const body = new URLSearchParams(await request.text());
    expect(body.get('secret')).toBe(TEST_TURNSTILE_SECRET);
    expect(body.get('response')).toBe('XXXXXXX');
    return Response.json({ success: true });
  });
}

afterEach(() => vi.restoreAllMocks());
const ALLOW_ALL_RATE_LIMITER: NonNullable<(typeof env)['AUTH_RATE_LIMITER']> = {
  limit: async () => ({ success: true }),
};
const StoredAuthCodeSchema = Schema.Struct({
  code: Schema.String,
  attempt_count: Schema.Number,
  used: Schema.Number,
});
const VerifyCodeResponseSchema = Schema.Struct({
  token: Schema.String,
  success: Schema.Boolean,
});
const CheckoutFulfillmentTestSchema = Schema.Struct({
  status: Schema.String,
  license: Schema.Union(
    Schema.Null,
    Schema.Struct({ license_key: Schema.String, tier: Schema.String })
  ),
});
const AdminAuditPageTestSchema = Schema.Struct({
  logs: Schema.Array(Schema.Struct({ action: Schema.String })),
  pagination: Schema.Struct({ total: Schema.Number }),
});
const AdminAnalyticsEmptyTestSchema = Schema.Struct({
  time_saved: Schema.Struct({ total_hours: Schema.Number }),
  funnel: Schema.Struct({ power_users: Schema.Number }),
  performance: Schema.Struct({
    avg_latency_ms: Schema.Number,
    min_ms: Schema.Number,
    max_ms: Schema.Number,
  }),
  sessions: Schema.Struct({
    avg_duration_seconds: Schema.Number,
    max_duration_seconds: Schema.Number,
  }),
  user_journey: Schema.Struct({
    funnel: Schema.Struct({
      installed: Schema.Number,
      activated: Schema.Number,
      first_command: Schema.Number,
      exploring: Schema.Number,
      engaged: Schema.Number,
      power_user: Schema.Number,
    }),
  }),
});
const AdminAdvancedMetricsEmptyTestSchema = Schema.Struct({
  feature_adoption: Schema.Struct({
    total_installs: Schema.Number,
    total_searches: Schema.Number,
    total_runtime_switches: Schema.Number,
    total_sbom: Schema.Number,
    total_vulns: Schema.Number,
    install_adopters: Schema.Number,
    search_adopters: Schema.Number,
    runtime_adopters: Schema.Number,
    sbom_adopters: Schema.Number,
    total_active_users: Schema.Number,
  }),
  revenue_metrics: Schema.Struct({ current_mrr: Schema.Number }),
});

async function ensureSchema(): Promise<void> {
  env.AUTH_RATE_LIMITER = ALLOW_ALL_RATE_LIMITER;
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS auth_codes (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      code TEXT NOT NULL,
      expires_at DATETIME NOT NULL,
      used INTEGER DEFAULT 0,
      attempt_count INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
  try {
    await env.DB.prepare(`ALTER TABLE customers ADD COLUMN admin INTEGER DEFAULT 0`).run();
  } catch {
    // The shared test database may already include this column.
  }
  try {
    await env.DB.prepare(`ALTER TABLE licenses ADD COLUMN max_seats INTEGER DEFAULT 1`).run();
  } catch {
    // The shared test database may already include this column.
  }
}

function postJson(path: string, serializedBody: string, token: string | null = null): Request {
  const headers = new Headers({ 'Content-Type': 'application/json' });
  if (token !== null) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return new Request(`http://localhost${path}`, {
    method: 'POST',
    headers,
    body: serializedBody,
  });
}

function getPath(path: string, token: string | null = null): Request {
  const headers = new Headers();
  if (token !== null) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return new Request(`http://localhost${path}`, { method: 'GET', headers });
}

async function dispatch(path: string, method = 'GET'): Promise<Response> {
  const context = createExecutionContext();
  const response = await worker.fetch(
    new Request(`http://localhost${path}`, { method }),
    env,
    context
  );
  await waitOnExecutionContext(context);
  return response;
}

async function sendCodeWithTestMailer(generatedCode = '123456'): Promise<string> {
  let deliveredCode: string | null = null;
  const request = postJson(
    '/api/auth/send-code',
    JSON.stringify({ email: TEST_EMAIL, turnstileToken: 'XXXXXXX' })
  );
  const exit = await Effect.runPromiseExit(
    sendVerificationCode(
      request,
      env,
      (_email, code) =>
        Effect.sync(() => {
          deliveredCode = code;
        }),
      () => generatedCode
    )
  );
  if (exit._tag === 'Failure' || deliveredCode === null) {
    throw new Error('Expected the test OTP mailer to receive a code');
  }
  return deliveredCode;
}

async function readLatestStoredCode() {
  const row = await env.DB.prepare(
    `SELECT code, attempt_count, used FROM auth_codes WHERE email = ? ORDER BY created_at DESC LIMIT 1`
  )
    .bind(TEST_EMAIL)
    .first();
  return Schema.decodeUnknownSync(StoredAuthCodeSchema)(row);
}

async function applySql(sql: string): Promise<void> {
  const statements = sql
    .split(';')
    .map(statement => statement.trim())
    .filter(statement => statement.length > 0);
  for (const statement of statements) {
    await env.DB.prepare(statement).run();
  }
}

describe('Worker response baseline', () => {
  it('applies security headers to JSON responses', async () => {
    const response = await dispatch('/health');

    expect(response.headers.get('Strict-Transport-Security')).toContain('max-age=31536000');
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(response.headers.get('X-Frame-Options')).toBe('DENY');
    expect(response.headers.get('Cross-Origin-Resource-Policy')).toBe('same-site');
  });
});

describe('secure OTP migration', () => {
  it('invalidates legacy plaintext codes and adds an attempt counter', async () => {
    await env.DB.prepare(`DROP TABLE IF EXISTS auth_codes`).run();
    await env.DB.prepare(
      `CREATE TABLE auth_codes (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL,
        code TEXT NOT NULL,
        expires_at DATETIME NOT NULL,
        used INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    await env.DB.prepare(`INSERT INTO auth_codes (id, email, code, expires_at) VALUES (?, ?, ?, ?)`)
      .bind('legacy-code', TEST_EMAIL, '123456', new Date(Date.now() + 60_000).toISOString())
      .run();

    await applySql(secureOtpMigration);

    expect(await readLatestStoredCode()).toEqual({
      code: '123456',
      attempt_count: 0,
      used: 1,
    });
  });
});

describe('POST /api/auth/send-code', () => {
  beforeEach(async () => {
    mockTurnstileTransport();
    await ensureSchema();
    env.JWT_SECRET = TEST_JWT_SECRET;
    env.RESEND_API_KEY = undefined;
  });

  afterEach(async () => {
    await env.DB.prepare(`DELETE FROM auth_codes WHERE email = ?`).bind(TEST_EMAIL).run();
  });

  it('returns 400 when the email is invalid', async () => {
    const ctx = createExecutionContext();
    const response = await worker.fetch(
      postJson('/api/auth/send-code', JSON.stringify({ email: 'not-an-email' })),
      env,
      ctx
    );
    await waitOnExecutionContext(ctx);
    expect(response.status).toBe(400);
  });

  it('returns 503 for OTP delivery when Turnstile verification is unavailable', async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new Error('Siteverify unavailable'));
    const ctx = createExecutionContext();
    const response = await worker.fetch(
      postJson(
        '/api/auth/send-code',
        JSON.stringify({ email: TEST_EMAIL, turnstileToken: 'XXXXXXX' })
      ),
      env,
      ctx
    );
    await waitOnExecutionContext(ctx);
    expect(response.status).toBe(503);
    expect(
      await env.DB.prepare('SELECT id FROM auth_codes WHERE email = ?').bind(TEST_EMAIL).first()
    ).toBeNull();
  });

  it.each([
    { decision: { success: false, 'error-codes': ['invalid-input-response'] }, status: 403 },
    { decision: { success: 'yes' }, status: 503 },
  ])(
    'rejects provider decision $decision with $status before creating an OTP',
    async ({ decision, status }) => {
      vi.mocked(fetch).mockResolvedValueOnce(Response.json(decision));
      const ctx = createExecutionContext();
      const response = await worker.fetch(
        postJson(
          '/api/auth/send-code',
          JSON.stringify({ email: TEST_EMAIL, turnstileToken: 'XXXXXXX' })
        ),
        env,
        ctx
      );
      await waitOnExecutionContext(ctx);
      expect(response.status).toBe(status);
      expect(
        await env.DB.prepare('SELECT id FROM auth_codes WHERE email = ?').bind(TEST_EMAIL).first()
      ).toBeNull();
    }
  );

  it('stores only a keyed digest of the delivered code', async () => {
    const deliveredCode = await sendCodeWithTestMailer();
    const stored = await readLatestStoredCode();

    expect(deliveredCode).toMatch(/^\d{6}$/u);
    expect(stored.code).not.toBe(deliveredCode);
    expect(stored.code).toMatch(/^hmac-sha256:v1:[0-9a-f]{64}$/u);
  });

  it('invalidates an earlier code when a replacement is sent', async () => {
    const firstCode = await sendCodeWithTestMailer('123456');
    const secondCode = await sendCodeWithTestMailer('654321');
    const ctx = createExecutionContext();

    const firstResponse = await worker.fetch(
      postJson('/api/auth/verify-code', JSON.stringify({ email: TEST_EMAIL, code: firstCode })),
      env,
      ctx
    );
    await waitOnExecutionContext(ctx);

    expect(firstCode).not.toBe(secondCode);
    expect(firstResponse.status).toBe(401);
  });
});

describe('POST /api/auth/verify-code', () => {
  beforeEach(async () => {
    mockTurnstileTransport();
    await ensureSchema();
    env.JWT_SECRET = TEST_JWT_SECRET;
  });

  afterEach(async () => {
    await env.DB.prepare(
      `DELETE FROM sessions WHERE customer_id IN (SELECT id FROM customers WHERE email = ?)`
    )
      .bind(TEST_EMAIL)
      .run();
    await env.DB.prepare(
      `DELETE FROM licenses WHERE customer_id IN (SELECT id FROM customers WHERE email = ?)`
    )
      .bind(TEST_EMAIL)
      .run();
    await env.DB.prepare(`DELETE FROM customers WHERE email = ?`).bind(TEST_EMAIL).run();
    await env.DB.prepare(`DELETE FROM auth_codes WHERE email = ?`).bind(TEST_EMAIL).run();
  });

  it('repairs partial provisioning after a fresh OTP login', async () => {
    const code = await sendCodeWithTestMailer();
    await env.DB.prepare(
      `CREATE TRIGGER reject_otp_license BEFORE INSERT ON licenses
       BEGIN SELECT RAISE(ABORT, 'license store unavailable'); END`
    ).run();
    try {
      const context = createExecutionContext();
      const response = await worker.fetch(
        postJson('/api/auth/verify-code', JSON.stringify({ email: TEST_EMAIL, code })),
        env,
        context
      );
      await waitOnExecutionContext(context);
      expect(response.status).toBe(500);
      expect(
        await env.DB.prepare('SELECT id FROM customers WHERE email = ?').bind(TEST_EMAIL).first()
      ).not.toBeNull();
    } finally {
      await env.DB.prepare('DROP TRIGGER reject_otp_license').run();
    }
    const retryCode = await sendCodeWithTestMailer('654321');
    const context = createExecutionContext();
    const response = await worker.fetch(
      postJson('/api/auth/verify-code', JSON.stringify({ email: TEST_EMAIL, code: retryCode })),
      env,
      context
    );
    await waitOnExecutionContext(context);
    expect(response.status).toBe(200);
    const licenses = await env.DB.prepare(
      `SELECT l.tier, l.status, l.max_seats FROM licenses l
       JOIN customers c ON c.id = l.customer_id WHERE c.email = ?`
    )
      .bind(TEST_EMAIL)
      .all();
    expect(licenses.results).toEqual([{ tier: 'free', status: 'active', max_seats: 1 }]);
    const session = Schema.decodeUnknownSync(VerifyCodeResponseSchema)(await response.json());
    const dashboardContext = createExecutionContext();
    const dashboard = await worker.fetch(
      getPath('/api/dashboard', session.token),
      env,
      dashboardContext
    );
    await waitOnExecutionContext(dashboardContext);
    expect(dashboard.status).toBe(200);
  });

  it('preserves a paid license through OTP login', async () => {
    await env.DB.prepare("INSERT INTO customers (id, email, tier) VALUES ('otp-paid', ?, 'pro')")
      .bind(TEST_EMAIL)
      .run();
    await env.DB.prepare(
      `INSERT INTO licenses (id, customer_id, license_key, tier, status, max_seats)
       VALUES ('otp-paid-license', 'otp-paid', 'otp-paid-key', 'pro', 'cancelled', 7)`
    ).run();
    const code = await sendCodeWithTestMailer();
    const context = createExecutionContext();
    const response = await worker.fetch(
      postJson('/api/auth/verify-code', JSON.stringify({ email: TEST_EMAIL, code })),
      env,
      context
    );
    await waitOnExecutionContext(context);
    expect(response.status).toBe(200);
    expect(
      await env.DB.prepare(
        'SELECT license_key, tier, status, max_seats FROM licenses WHERE customer_id = ?'
      )
        .bind('otp-paid')
        .first()
    ).toEqual({ license_key: 'otp-paid-key', tier: 'pro', status: 'cancelled', max_seats: 7 });
  });

  it('returns 401 for an unknown code', async () => {
    const ctx = createExecutionContext();
    const response = await worker.fetch(
      postJson('/api/auth/verify-code', JSON.stringify({ email: TEST_EMAIL, code: '000000' })),
      env,
      ctx
    );
    await waitOnExecutionContext(ctx);
    expect(response.status).toBe(401);
  });

  it('mints a session for a valid delivered code', async () => {
    const deliveredCode = await sendCodeWithTestMailer();
    const ctx = createExecutionContext();
    const response = await worker.fetch(
      postJson('/api/auth/verify-code', JSON.stringify({ email: TEST_EMAIL, code: deliveredCode })),
      env,
      ctx
    );
    await waitOnExecutionContext(ctx);
    expect(response.status).toBe(200);
    const payload = Schema.decodeUnknownSync(VerifyCodeResponseSchema)(await response.json());
    expect(payload.success).toBe(true);
    expect(payload.token.length).toBeGreaterThan(0);

    const stored = Schema.decodeUnknownSync(
      Schema.Struct({ token: Schema.String, token_hash: Schema.String })
    )(
      await env.DB.prepare(
        `SELECT s.token, s.token_hash FROM sessions s
         JOIN customers c ON c.id = s.customer_id WHERE c.email = ?`
      )
        .bind(TEST_EMAIL)
        .first()
    );
    expect(stored.token).not.toBe(payload.token);
    expect(stored.token_hash).toMatch(/^sha256:v1:[0-9a-f]{64}$/);

    const verifyContext = createExecutionContext();
    const verified = await worker.fetch(
      postJson('/api/auth/verify-session', JSON.stringify({ token: payload.token })),
      env,
      verifyContext
    );
    await waitOnExecutionContext(verifyContext);
    expect(verified.status).toBe(200);
    expect(await verified.json()).toMatchObject({ valid: true });
  });

  it('upgrades a legacy plaintext session after successful validation', async () => {
    const customerId = 'legacy-session-customer';
    const legacyToken = 'legacy-plaintext-session-token';
    await env.DB.prepare(
      `INSERT INTO customers (id, email, company, tier, admin)
       VALUES (?, ?, 'Legacy session', 'free', 0)`
    )
      .bind(customerId, TEST_EMAIL)
      .run();
    await env.DB.prepare(
      `INSERT INTO sessions (id, customer_id, token, expires_at)
       VALUES ('legacy-session', ?, ?, datetime('now', '+1 hour'))`
    )
      .bind(customerId, legacyToken)
      .run();

    const context = createExecutionContext();
    const response = await worker.fetch(
      postJson('/api/auth/verify-session', JSON.stringify({ token: legacyToken })),
      env,
      context
    );
    await waitOnExecutionContext(context);
    const stored = Schema.decodeUnknownSync(
      Schema.Struct({ token: Schema.String, token_hash: Schema.String })
    )(
      await env.DB.prepare(
        `SELECT token, token_hash FROM sessions WHERE id = 'legacy-session'`
      ).first()
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ valid: true });
    expect(stored.token).not.toBe(legacyToken);
    expect(stored.token_hash).toMatch(/^sha256:v1:[0-9a-f]{64}$/);
  });

  it('rejects a valid code before claiming it when the account bucket is exhausted', async () => {
    const deliveredCode = await sendCodeWithTestMailer();
    env.AUTH_RATE_LIMITER = {
      limit: async ({ key }: RateLimitOptions) => ({
        success: !key.startsWith('verify_code_email:'),
      }),
    };

    const ctx = createExecutionContext();
    const response = await worker.fetch(
      postJson('/api/auth/verify-code', JSON.stringify({ email: TEST_EMAIL, code: deliveredCode })),
      env,
      ctx
    );
    await waitOnExecutionContext(ctx);

    expect(response.status).toBe(429);
    expect((await readLatestStoredCode()).used).toBe(0);
  });

  it.each([
    ['past ISO', -60_000, true, false],
    ['past day', -86_400_000, true, false],
    ['now ISO', 0, true, false],
    ['past SQLite', -60_000, false, false],
    ['future ISO', 60_000, true, true],
    ['future SQLite', 60_000, false, true],
  ] as const)('enforces OTP expiry for %s', async (_label, offset, iso, accepted) => {
    const code = await sendCodeWithTestMailer();
    const timestamp = new Date(Date.now() + offset).toISOString();
    const expires = iso ? timestamp : timestamp.replace('T', ' ').replace('Z', '');
    await env.DB.prepare('UPDATE auth_codes SET expires_at = ? WHERE email = ?')
      .bind(expires, TEST_EMAIL)
      .run();
    const context = createExecutionContext();
    const response = await worker.fetch(
      postJson('/api/auth/verify-code', JSON.stringify({ email: TEST_EMAIL, code })),
      env,
      context
    );
    await waitOnExecutionContext(context);
    expect(response.status).toBe(accepted ? 200 : 401);
  });

  it('rejects malformed OTP expiry without consuming the code', async () => {
    const code = await sendCodeWithTestMailer();
    await env.DB.prepare("UPDATE auth_codes SET expires_at = 'not-a-date' WHERE email = ?")
      .bind(TEST_EMAIL)
      .run();
    const context = createExecutionContext();
    const response = await worker.fetch(
      postJson('/api/auth/verify-code', JSON.stringify({ email: TEST_EMAIL, code })),
      env,
      context
    );
    await waitOnExecutionContext(context);
    expect(response.status).toBe(401);
    expect((await readLatestStoredCode()).used).toBe(0);
  });

  it('sweeps malformed OTP expiration on the next issuance', async () => {
    await sendCodeWithTestMailer();
    await env.DB.prepare("UPDATE auth_codes SET expires_at = 'bad-date' WHERE email = ?")
      .bind(TEST_EMAIL)
      .run();
    await sendCodeWithTestMailer();
    const rows = await env.DB.prepare('SELECT COUNT(*) AS n FROM auth_codes WHERE email = ?')
      .bind(TEST_EMAIL)
      .first('n');
    expect(rows).toBe(1);
    expect((await readLatestStoredCode()).used).toBe(0);
  });

  it.each(['expired ISO', 'now ISO', 'malformed', 'future ISO', 'future SQLite'])(
    'enforces session expiry for %s',
    async variant => {
      const id = crypto.randomUUID();
      await env.DB.prepare("INSERT INTO customers (id, email, tier) VALUES (?, ?, 'free')")
        .bind(id, TEST_EMAIL)
        .run();
      const expires =
        variant === 'malformed'
          ? 'bad-date'
          : new Date(
              Date.now() +
                (variant.startsWith('future') ? 60_000 : variant.startsWith('now') ? 0 : -60_000)
            ).toISOString();
      await env.DB.prepare(
        'INSERT INTO sessions (id, customer_id, token, expires_at) VALUES (?, ?, ?, ?)'
      )
        .bind(
          id,
          id,
          id,
          variant.endsWith('SQLite') ? expires.replace('T', ' ').replace('Z', '') : expires
        )
        .run();
      const context = createExecutionContext();
      const response = await worker.fetch(
        postJson('/api/auth/verify-session', JSON.stringify({ token: id })),
        env,
        context
      );
      await waitOnExecutionContext(context);
      expect(await response.json()).toMatchObject({ valid: variant.startsWith('future') });
    }
  );

  it('atomically caps successful login sessions at five', async () => {
    const customerId = 'session-cap-customer';
    await env.DB.prepare(
      `INSERT INTO customers (id, email, company, tier, admin)
       VALUES (?, ?, 'Session cap', 'free', 0)`
    )
      .bind(customerId, TEST_EMAIL)
      .run();
    await env.DB.batch(
      Array.from({ length: 5 }, (_, index) =>
        env.DB.prepare(
          `INSERT INTO sessions (id, customer_id, token, expires_at)
             VALUES (?, ?, ?, datetime('now', '+1 hour'))`
        ).bind(`old-session-${index}`, customerId, `old-token-${index}`)
      )
    );

    const deliveredCode = await sendCodeWithTestMailer();
    const ctx = createExecutionContext();
    const response = await worker.fetch(
      postJson('/api/auth/verify-code', JSON.stringify({ email: TEST_EMAIL, code: deliveredCode })),
      env,
      ctx
    );
    await waitOnExecutionContext(ctx);

    expect(response.status).toBe(200);
    const payload = Schema.decodeUnknownSync(VerifyCodeResponseSchema)(await response.json());
    const sessions = await env.DB.prepare(
      `SELECT COUNT(*) as count,
              SUM(CASE WHEN token_hash IS NOT NULL AND token <> ? THEN 1 ELSE 0 END) as protected
       FROM sessions WHERE customer_id = ?`
    )
      .bind(payload.token, customerId)
      .first<{ count: number; protected: number }>();
    expect(sessions).toEqual({ count: 5, protected: 1 });
  });

  it('allows only one concurrent verification of the same code', async () => {
    const deliveredCode = await sendCodeWithTestMailer();
    const firstContext = createExecutionContext();
    const secondContext = createExecutionContext();
    const serializedBody = JSON.stringify({ email: TEST_EMAIL, code: deliveredCode });

    const [firstResponse, secondResponse] = await Promise.all([
      worker.fetch(postJson('/api/auth/verify-code', serializedBody), env, firstContext),
      worker.fetch(postJson('/api/auth/verify-code', serializedBody), env, secondContext),
    ]);
    await Promise.all([
      waitOnExecutionContext(firstContext),
      waitOnExecutionContext(secondContext),
    ]);

    expect([firstResponse.status, secondResponse.status].toSorted()).toEqual([200, 401]);
  });
});

describe('admin analytics endpoints require an admin session', () => {
  it.each(['/api/docs/analytics/dashboard', '/api/site/analytics/overview'])(
    'limits %s before any session database query',
    async path => {
      const prior = env.ADMIN_RATE_LIMITER;
      const prepare = env.DB.prepare;
      let queries = 0;
      env.DB.prepare = function (sql: string) {
        queries += 1;
        return prepare.call(env.DB, sql);
      };
      try {
        for (const limiter of [
          undefined,
          { limit: async () => ({ success: false }) },
          {
            limit: async () => {
              throw new Error('unavailable');
            },
          },
        ]) {
          env.ADMIN_RATE_LIMITER = limiter;
          const context = createExecutionContext();
          const response = await worker.fetch(getPath(path, 'untrusted-token'), env, context);
          await waitOnExecutionContext(context);
          expect([429, 503]).toContain(response.status);
        }
        expect(queries).toBe(0);
      } finally {
        env.ADMIN_RATE_LIMITER = prior;
        env.DB.prepare = prepare;
      }
    }
  );

  it('returns 401 for GET /api/docs/analytics/dashboard without a token', async () => {
    const ctx = createExecutionContext();
    const response = await worker.fetch(getPath('/api/docs/analytics/dashboard'), env, ctx);
    await waitOnExecutionContext(ctx);
    expect(response.status).toBe(401);
  });

  it('returns 401 for GET /api/site/analytics/overview without a token', async () => {
    const ctx = createExecutionContext();
    const response = await worker.fetch(getPath('/api/site/analytics/overview'), env, ctx);
    await waitOnExecutionContext(ctx);
    expect(response.status).toBe(401);
  });
});

describe('admin handler authorization', () => {
  const adminCustomerId = 'admin-gate-admin';
  const userCustomerId = 'admin-gate-user';
  const adminToken = crypto.randomUUID();
  const userToken = crypto.randomUUID();

  beforeEach(async () => {
    await ensureSchema();
    env.ADMIN_RATE_LIMITER = { limit: async () => ({ success: true }) };
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO customers (id, email, company, tier, admin)
         VALUES (?, 'admin-gate-admin@example.com', 'Admin', 'free', 1)`
      ).bind(adminCustomerId),
      env.DB.prepare(
        `INSERT INTO customers (id, email, company, tier, admin)
         VALUES (?, 'admin-gate-user@example.com', 'User', 'free', 0)`
      ).bind(userCustomerId),
      env.DB.prepare(
        `INSERT INTO sessions (id, customer_id, token, expires_at)
         VALUES ('admin-gate-admin-session', ?, ?, datetime('now', '+1 hour'))`
      ).bind(adminCustomerId, adminToken),
      env.DB.prepare(
        `INSERT INTO sessions (id, customer_id, token, expires_at)
         VALUES ('admin-gate-user-session', ?, ?, datetime('now', '+1 hour'))`
      ).bind(userCustomerId, userToken),
    ]);
  });

  afterEach(async () => {
    await env.DB.prepare(`DELETE FROM customer_notes WHERE customer_id IN (?, ?)`)
      .bind(adminCustomerId, userCustomerId)
      .run();
    await env.DB.prepare(
      `DELETE FROM machines WHERE license_id IN (SELECT id FROM licenses WHERE customer_id IN (?, ?))`
    )
      .bind(adminCustomerId, userCustomerId)
      .run();
    await env.DB.prepare(`DELETE FROM audit_log WHERE customer_id IN (?, ?)`)
      .bind(adminCustomerId, userCustomerId)
      .run();
    await env.DB.prepare(`DELETE FROM licenses WHERE customer_id IN (?, ?)`)
      .bind(adminCustomerId, userCustomerId)
      .run();
    await env.DB.prepare(`DELETE FROM sessions WHERE customer_id IN (?, ?)`)
      .bind(adminCustomerId, userCustomerId)
      .run();
    await env.DB.prepare(`DELETE FROM customers WHERE id IN (?, ?)`)
      .bind(adminCustomerId, userCustomerId)
      .run();
  });

  it.each(['/api/admin/health', '/api/docs/analytics/dashboard'])(
    'allows an admin session but denies an authenticated non-admin on %s',
    async path => {
      const userContext = createExecutionContext();
      const userResponse = await worker.fetch(getPath(path, userToken), env, userContext);
      await waitOnExecutionContext(userContext);

      const adminContext = createExecutionContext();
      const adminResponse = await worker.fetch(getPath(path, adminToken), env, adminContext);
      await waitOnExecutionContext(adminContext);

      expect(userResponse.status).toBe(403);
      expect(adminResponse.status).toBe(200);
    }
  );

  it('allows only the Svelte Service Binding to poll the internal firehose', async () => {
    const previousSecret = env.SVELTE_BFF_SECRET;
    env.SVELTE_BFF_SECRET = 'firehose-private-secret';
    try {
      const acceptedContext = createExecutionContext();
      const accepted = await worker.fetch(
        new Request('http://localhost/api/internal/admin/firehose?limit=1', {
          headers: {
            'X-Admin-Secret': 'firehose-private-secret',
            'X-Internal-Call': 'service-binding',
          },
        }),
        env,
        acceptedContext
      );
      await waitOnExecutionContext(acceptedContext);

      const rejectedContext = createExecutionContext();
      const rejected = await worker.fetch(
        new Request('http://localhost/api/internal/admin/firehose?limit=1', {
          headers: {
            'X-Admin-Secret': 'wrong-secret',
            'X-Internal-Call': 'service-binding',
          },
        }),
        env,
        rejectedContext
      );
      await waitOnExecutionContext(rejectedContext);

      expect(accepted.status).toBe(200);
      expect(rejected.status).toBe(404);
    } finally {
      env.SVELTE_BFF_SECRET = previousSecret;
    }
  });

  it('filters audit history by one bounded exact action', async () => {
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO audit_log (id, customer_id, action, created_at)
         VALUES ('admin-gate-audit-login', ?, 'test.filter_one', CURRENT_TIMESTAMP)`
      ).bind(userCustomerId),
      env.DB.prepare(
        `INSERT INTO audit_log (id, customer_id, action, created_at)
         VALUES ('admin-gate-audit-logout', ?, 'test.filter_two', CURRENT_TIMESTAMP)`
      ).bind(userCustomerId),
    ]);

    const context = createExecutionContext();
    const response = await worker.fetch(
      getPath('/api/admin/audit-log?page=1&limit=25&action=test.filter_one', adminToken),
      env,
      context
    );
    await waitOnExecutionContext(context);

    expect(response.status).toBe(200);
    const payload = Schema.decodeUnknownSync(AdminAuditPageTestSchema)(await response.json());
    expect(payload.logs.map(log => log.action)).toEqual(['test.filter_one']);
    expect(payload.pagination.total).toBe(1);

    const invalidContext = createExecutionContext();
    const invalidResponse = await worker.fetch(
      getPath('/api/admin/audit-log?action=DROP%20TABLE', adminToken),
      env,
      invalidContext
    );
    await waitOnExecutionContext(invalidContext);
    expect(invalidResponse.status).toBe(400);
  });

  it('rate limits admin routes before running their handlers', async () => {
    env.ADMIN_RATE_LIMITER = { limit: async () => ({ success: false }) };
    const context = createExecutionContext();
    const response = await worker.fetch(getPath('/api/admin/health', adminToken), env, context);
    await waitOnExecutionContext(context);

    expect(response.status).toBe(429);
  });

  it('isolates private admin token budgets and still checks administrator privileges', async () => {
    const keys: string[] = [];
    env.ADMIN_RATE_LIMITER = {
      limit: async ({ key }: RateLimitOptions) => {
        keys.push(key);
        return { success: true };
      },
    };
    for (const [token, status] of [
      [adminToken, 200],
      [userToken, 403],
      [adminToken, 200],
    ] as const) {
      const context = createExecutionContext();
      const response = await worker.fetch(getPath('/api/admin/health', token), env, context);
      await waitOnExecutionContext(context);
      expect(response.status).toBe(status);
    }
    expect(keys).toHaveLength(3);
    expect(keys[0]).not.toBe(keys[1]);
    expect(keys[2]).toBe(keys[0]);
    expect(keys.every(key => key.startsWith('admin_token:sha256:v1:'))).toBe(true);
    expect(keys.join()).not.toContain(adminToken);
    expect(keys.join()).not.toContain(userToken);
  });

  it('retains the public IP budget for admin requests with a connecting address', async () => {
    const keys: string[] = [];
    env.ADMIN_RATE_LIMITER = {
      limit: async ({ key }: RateLimitOptions) => {
        keys.push(key);
        return { success: true };
      },
    };
    const request = getPath('/api/admin/health', adminToken);
    request.headers.set('CF-Connecting-IP', '203.0.113.9');
    const context = createExecutionContext();
    const response = await worker.fetch(request, env, context);
    await waitOnExecutionContext(context);
    expect(response.status).toBe(200);
    expect(keys).toEqual(['admin:203.0.113.9']);
  });

  it.each([
    ['free', 1, 'pro', 'cancelled', 'pro', 3],
    ['free', 1, 'team', 'active', 'team', 10],
    ['team', 10, 'free', 'active', 'free', 1],
    ['enterprise', 42, undefined, 'cancelled', 'enterprise', 42],
    ['team', 17, 'team', 'cancelled', 'team', 17],
    ['team', 17, 'enterprise', 'active', 'enterprise', 17],
    ['enterprise', 42, 'pro', 'active', 'pro', 3],
  ] as const)(
    'updates %s to %s with matching standard limits and preserved custom limits',
    async (initialTier, initialLimit, tier, status, expectedTier, expectedLimit) => {
      await env.DB.prepare(
        `INSERT INTO licenses (id, customer_id, license_key, tier, status, max_machines, max_seats)
       VALUES ('admin-update-license', ?, 'admin-update-key', ?, 'active', ?, ?)`
      )
        .bind(userCustomerId, initialTier, initialLimit, initialLimit)
        .run();

      const context = createExecutionContext();
      const response = await worker.fetch(
        new Request('http://localhost/api/admin/user', {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${adminToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ userId: userCustomerId, tier, status }),
        }),
        env,
        context
      );
      await waitOnExecutionContext(context);

      expect(response.status).toBe(200);
      const license = await env.DB.prepare(
        `SELECT tier, status, max_seats, max_machines FROM licenses WHERE id = ?`
      )
        .bind('admin-update-license')
        .first();
      expect(license).toEqual({
        tier: expectedTier,
        status,
        max_seats: expectedLimit,
        max_machines: expectedLimit,
      });
      if (expectedTier === 'free') {
        await env.DB.prepare(
          `INSERT INTO machines (id, license_id, machine_id, is_active)
           VALUES ('admin-existing-machine', 'admin-update-license', 'machine-a', 1)`
        ).run();
        const validationContext = createExecutionContext();
        const validation = await worker.fetch(
          postJson(
            '/api/validate-license',
            JSON.stringify({ key: 'admin-update-key', machine_id: 'machine-b' })
          ),
          env,
          validationContext
        );
        await waitOnExecutionContext(validationContext);
        expect(validation.status).toBe(200);
        expect(await validation.json()).toEqual({
          valid: false,
          error: 'Machine limit reached (1). Revoke a machine in your dashboard or upgrade.',
        });
        expect(
          await env.DB.prepare(
            "SELECT COUNT(*) count FROM machines WHERE license_id = 'admin-update-license'"
          ).first()
        ).toEqual({ count: 1 });
      }
    }
  );

  it('accepts every note type offered by the admin customer workspace', async () => {
    const context = createExecutionContext();
    const response = await worker.fetch(
      new Request('http://localhost/api/admin/notes', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          customerId: userCustomerId,
          content: 'Customer reached the activation milestone.',
          noteType: 'success',
        }),
      }),
      env,
      context
    );
    await waitOnExecutionContext(context);

    expect(response.status).toBe(200);
    const note = await env.DB.prepare(
      `SELECT note_type, content FROM customer_notes WHERE customer_id = ?`
    )
      .bind(userCustomerId)
      .first<{ note_type: string; content: string }>();
    expect(note).toEqual({
      note_type: 'success',
      content: 'Customer reached the activation milestone.',
    });
  });

  it('returns zero-valued analytics when telemetry tables are empty', async () => {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM analytics_events'),
      env.DB.prepare('DELETE FROM usage_daily'),
    ]);

    const context = createExecutionContext();
    const response = await worker.fetch(getPath('/api/admin/analytics', adminToken), env, context);
    await waitOnExecutionContext(context);

    expect(response.status).toBe(200);
    const payload = Schema.decodeUnknownSync(AdminAnalyticsEmptyTestSchema)(await response.json());
    expect(payload).toEqual({
      time_saved: { total_hours: 0 },
      funnel: { power_users: 0 },
      performance: { avg_latency_ms: 0, min_ms: 0, max_ms: 0 },
      sessions: { avg_duration_seconds: 0, max_duration_seconds: 0 },
      user_journey: {
        funnel: {
          installed: 0,
          activated: 0,
          first_command: 0,
          exploring: 0,
          engaged: 0,
          power_user: 0,
        },
      },
    });
  });

  it('returns complete zero-valued advanced metrics when retained data is empty', async () => {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM usage_daily'),
      env.DB.prepare('DELETE FROM subscriptions'),
    ]);

    const context = createExecutionContext();
    const response = await worker.fetch(
      getPath('/api/admin/advanced-metrics', adminToken),
      env,
      context
    );
    await waitOnExecutionContext(context);

    expect(response.status).toBe(200);
    const payload = Schema.decodeUnknownSync(AdminAdvancedMetricsEmptyTestSchema)(
      await response.json()
    );
    expect(payload).toEqual({
      feature_adoption: {
        total_installs: 0,
        total_searches: 0,
        total_runtime_switches: 0,
        total_sbom: 0,
        total_vulns: 0,
        install_adopters: 0,
        search_adopters: 0,
        runtime_adopters: 0,
        sbom_adopters: 0,
        total_active_users: 0,
      },
      revenue_metrics: { current_mrr: 0 },
    });
  });

  it('lists users with a count from the independently batched query', async () => {
    const context = createExecutionContext();
    const response = await worker.fetch(
      getPath('/api/admin/users?page=1&limit=25', adminToken),
      env,
      context
    );
    await waitOnExecutionContext(context);

    expect(response.status).toBe(200);
  });

  it('aggregates churn risk segments per license with inactive NULL rows and avoids Cartesian expansion totals', async () => {
    const suffix = crypto.randomUUID();
    const customerIds = [
      `adv-free-inactive-${suffix}`,
      `adv-free-critical-${suffix}`,
      `adv-pro-healthy-1-${suffix}`,
      `adv-pro-healthy-2-${suffix}`,
      `adv-free-upsell-${suffix}`,
    ] as const;
    const licenseIds = [
      `adv-lic-inactive-${suffix}`,
      `adv-lic-critical-${suffix}`,
      `adv-lic-healthy-1-${suffix}`,
      `adv-lic-healthy-2-${suffix}`,
      `adv-lic-upsell-${suffix}`,
    ] as const;

    try {
      await env.DB.batch([
        env.DB.prepare('DELETE FROM usage_daily'),
        env.DB.prepare('DELETE FROM machines'),
        env.DB.prepare('DELETE FROM licenses'),
        env.DB.prepare(`INSERT INTO customers (id, email, tier) VALUES (?, ?, 'free')`).bind(
          customerIds[0],
          `inactive-${suffix}@example.com`
        ),
        env.DB.prepare(`INSERT INTO customers (id, email, tier) VALUES (?, ?, 'free')`).bind(
          customerIds[1],
          `critical-${suffix}@example.com`
        ),
        env.DB.prepare(`INSERT INTO customers (id, email, tier) VALUES (?, ?, 'pro')`).bind(
          customerIds[2],
          `healthy1-${suffix}@example.com`
        ),
        env.DB.prepare(`INSERT INTO customers (id, email, tier) VALUES (?, ?, 'pro')`).bind(
          customerIds[3],
          `healthy2-${suffix}@example.com`
        ),
        env.DB.prepare(`INSERT INTO customers (id, email, tier) VALUES (?, ?, 'free')`).bind(
          customerIds[4],
          `upsell-${suffix}@example.com`
        ),
        // 1. Free active license with zero usage_daily rows -> 'inactive'
        env.DB.prepare(
          `INSERT INTO licenses (id, customer_id, license_key, tier, status) VALUES (?, ?, ?, 'free', 'active')`
        ).bind(licenseIds[0], customerIds[0], `key-0-${suffix}`),
        // 2. Free active license with last usage > 14 days ago -> 'critical'
        env.DB.prepare(
          `INSERT INTO licenses (id, customer_id, license_key, tier, status) VALUES (?, ?, ?, 'free', 'active')`
        ).bind(licenseIds[1], customerIds[1], `key-1-${suffix}`),
        // 3. Pro active license #1 with multiple daily rows -> 'healthy' (counted once!)
        env.DB.prepare(
          `INSERT INTO licenses (id, customer_id, license_key, tier, status) VALUES (?, ?, ?, 'pro', 'active')`
        ).bind(licenseIds[2], customerIds[2], `key-2-${suffix}`),
        // 4. Pro active license #2 with multiple daily rows -> 'healthy' (user_count = 2 for pro/healthy)
        env.DB.prepare(
          `INSERT INTO licenses (id, customer_id, license_key, tier, status) VALUES (?, ?, ?, 'pro', 'active')`
        ).bind(licenseIds[3], customerIds[3], `key-3-${suffix}`),
        // 5. Free active license with 3 active machines and 200 commands in last 30d -> NOT >500 (no Cartesian inflation!)
        env.DB.prepare(
          `INSERT INTO licenses (id, customer_id, license_key, tier, status) VALUES (?, ?, ?, 'free', 'active')`
        ).bind(licenseIds[4], customerIds[4], `key-4-${suffix}`),
        env.DB.prepare(
          `INSERT INTO usage_daily (id, license_id, date, commands_run) VALUES (?, ?, date('now', '-20 days'), 15)`
        ).bind(`u-crit-${suffix}`, licenseIds[1]),
        env.DB.prepare(
          `INSERT INTO usage_daily (id, license_id, date, commands_run) VALUES (?, ?, date('now'), 10)`
        ).bind(`u-h1-a-${suffix}`, licenseIds[2]),
        env.DB.prepare(
          `INSERT INTO usage_daily (id, license_id, date, commands_run) VALUES (?, ?, date('now', '-1 day'), 20)`
        ).bind(`u-h1-b-${suffix}`, licenseIds[2]),
        env.DB.prepare(
          `INSERT INTO usage_daily (id, license_id, date, commands_run) VALUES (?, ?, date('now'), 5)`
        ).bind(`u-h2-a-${suffix}`, licenseIds[3]),
        env.DB.prepare(
          `INSERT INTO usage_daily (id, license_id, date, commands_run) VALUES (?, ?, date('now', '-2 days'), 5)`
        ).bind(`u-h2-b-${suffix}`, licenseIds[3]),
        env.DB.prepare(
          `INSERT INTO usage_daily (id, license_id, date, commands_run) VALUES (?, ?, date('now'), 120)`
        ).bind(`u-up-a-${suffix}`, licenseIds[4]),
        env.DB.prepare(
          `INSERT INTO usage_daily (id, license_id, date, commands_run) VALUES (?, ?, date('now', '-1 day'), 80)`
        ).bind(`u-up-b-${suffix}`, licenseIds[4]),
        // 3 active machines on the free license (200 * 3 = 600 would falsely trigger upsell_to_pro if Cartesian)
        env.DB.prepare(
          `INSERT INTO machines (id, license_id, machine_id, is_active) VALUES (?, ?, ?, 1)`
        ).bind(`m-up-1-${suffix}`, licenseIds[4], `mac-1-${suffix}`),
        env.DB.prepare(
          `INSERT INTO machines (id, license_id, machine_id, is_active) VALUES (?, ?, ?, 1)`
        ).bind(`m-up-2-${suffix}`, licenseIds[4], `mac-2-${suffix}`),
        env.DB.prepare(
          `INSERT INTO machines (id, license_id, machine_id, is_active) VALUES (?, ?, ?, 1)`
        ).bind(`m-up-3-${suffix}`, licenseIds[4], `mac-3-${suffix}`),
        // 3 active machines on pro license #1 -> triggers upsell_to_team with exact total_commands_30d = 30
        env.DB.prepare(
          `INSERT INTO machines (id, license_id, machine_id, is_active) VALUES (?, ?, ?, 1)`
        ).bind(`m-pro-1-${suffix}`, licenseIds[2], `pmac-1-${suffix}`),
        env.DB.prepare(
          `INSERT INTO machines (id, license_id, machine_id, is_active) VALUES (?, ?, ?, 1)`
        ).bind(`m-pro-2-${suffix}`, licenseIds[2], `pmac-2-${suffix}`),
        env.DB.prepare(
          `INSERT INTO machines (id, license_id, machine_id, is_active) VALUES (?, ?, ?, 1)`
        ).bind(`m-pro-3-${suffix}`, licenseIds[2], `pmac-3-${suffix}`),
      ]);

      const context = createExecutionContext();
      const response = await worker.fetch(
        getPath('/api/admin/advanced-metrics', adminToken),
        env,
        context
      );
      await waitOnExecutionContext(context);

      expect(response.status).toBe(200);
      const AdvancedMetricsRegressionSchema = Schema.Struct({
        churn_risk_segments: Schema.Array(
          Schema.Struct({
            tier: Schema.NullOr(Schema.String),
            user_count: Schema.Number,
            risk_segment: Schema.String,
          })
        ),
        expansion_opportunities: Schema.Array(
          Schema.Struct({
            email: Schema.NullOr(Schema.String),
            tier: Schema.NullOr(Schema.String),
            active_machines: Schema.Number,
            total_commands_30d: Schema.Number,
            opportunity_type: Schema.NullOr(Schema.String),
          })
        ),
      });
      const payload = Schema.decodeUnknownSync(AdvancedMetricsRegressionSchema)(
        await response.json()
      );
      expect(payload.churn_risk_segments).toEqual([
        { tier: 'free', user_count: 1, risk_segment: 'critical' },
        { tier: 'free', user_count: 1, risk_segment: 'healthy' },
        { tier: 'free', user_count: 1, risk_segment: 'inactive' },
        { tier: 'pro', user_count: 2, risk_segment: 'healthy' },
      ]);
      expect(payload.expansion_opportunities).toEqual([
        {
          email: `healthy1-${suffix}@example.com`,
          tier: 'pro',
          active_machines: 3,
          total_commands_30d: 30,
          opportunity_type: 'upsell_to_team',
        },
      ]);
    } finally {
      await env.DB.batch([
        env.DB.prepare('DELETE FROM usage_daily'),
        env.DB.prepare('DELETE FROM machines'),
        env.DB.prepare('DELETE FROM licenses'),
        env.DB.prepare('DELETE FROM customers WHERE id IN (?, ?, ?, ?, ?)').bind(...customerIds),
      ]);
    }
  });
});

describe('POST /api/billing/portal email override', () => {
  const attackerToken = 'attacker-token';

  beforeEach(async () => {
    await ensureSchema();
    await env.DB.prepare(
      `INSERT INTO customers (id, email, company, tier, admin, stripe_customer_id)
       VALUES (?, ?, ?, 'free', 0, NULL)`
    )
      .bind('attacker', TEST_EMAIL, 'Attacker')
      .run();
    await env.DB.prepare(
      `INSERT INTO customers (id, email, company, tier, admin, stripe_customer_id)
       VALUES (?, ?, ?, 'pro', 0, ?)`
    )
      .bind('victim', VICTIM_EMAIL, 'Victim', 'cus_victim')
      .run();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    await env.DB.prepare(
      `INSERT INTO sessions (id, customer_id, token, expires_at) VALUES (?, ?, ?, ?)`
    )
      .bind('sess-attacker', 'attacker', attackerToken, expiresAt)
      .run();
  });

  afterEach(async () => {
    await env.DB.prepare(`DELETE FROM sessions WHERE id = ?`).bind('sess-attacker').run();
    await env.DB.prepare(`DELETE FROM customers WHERE id IN (?, ?)`)
      .bind('attacker', 'victim')
      .run();
  });

  it('does not open another customer portal for a non-admin', async () => {
    const ctx = createExecutionContext();
    const response = await worker.fetch(
      postJson('/api/billing/portal', JSON.stringify({ email: VICTIM_EMAIL }), attackerToken),
      env,
      ctx
    );
    await waitOnExecutionContext(ctx);
    expect(response.status).toBe(404);
  });
});

describe('GET /api/billing/checkout-session account binding', () => {
  const token = 'checkout-owner-token';
  const sessionId = 'cs_live_1234567890';

  beforeEach(async () => {
    await ensureSchema();
    env.STRIPE_SECRET_KEY = 'sk_test';
    await env.DB.prepare(
      `INSERT INTO customers (id, email, company, tier, admin, stripe_customer_id)
       VALUES (?, ?, ?, 'team', 0, ?)`
    )
      .bind('checkout-owner', TEST_EMAIL, 'Owner', 'cus_checkout_owner')
      .run();
    await env.DB.prepare(
      `INSERT INTO licenses (id, customer_id, license_key, tier, status, max_machines, max_seats)
       VALUES (?, ?, ?, 'team', 'active', 10, 10)`
    )
      .bind('checkout-license', 'checkout-owner', 'checkout-license-key')
      .run();
    await env.DB.prepare(
      `INSERT INTO sessions (id, customer_id, token, expires_at) VALUES (?, ?, ?, ?)`
    )
      .bind(
        'checkout-session',
        'checkout-owner',
        token,
        new Date(Date.now() + 60_000).toISOString()
      )
      .run();
  });

  afterEach(async () => {
    await env.DB.prepare(`DELETE FROM sessions WHERE id = 'checkout-session'`).run();
    await env.DB.prepare(`DELETE FROM licenses WHERE id = 'checkout-license'`).run();
    await env.DB.prepare(`DELETE FROM customers WHERE id = 'checkout-owner'`).run();
  });

  function request(): Request {
    return new Request(`http://localhost/api/billing/checkout-session?id=${sessionId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  }

  it('returns a provisioned license only for its authenticated owner', async () => {
    const stripeFetch: typeof fetch = async () =>
      Response.json({
        id: sessionId,
        payment_status: 'paid',
        customer: 'cus_checkout_owner',
        customer_details: { email: TEST_EMAIL },
      });
    const response = await handleCheckoutSessionStatus(request(), env, stripeFetch);

    expect(response.status).toBe(200);
    const body = Schema.decodeUnknownSync(CheckoutFulfillmentTestSchema)(await response.json());
    expect(body.license).toEqual({ license_key: 'checkout-license-key', tier: 'team' });
  });

  it('rejects a Stripe session whose email belongs to another account', async () => {
    const stripeFetch: typeof fetch = async () =>
      Response.json({
        id: sessionId,
        payment_status: 'paid',
        customer: 'cus_checkout_owner',
        customer_details: { email: VICTIM_EMAIL },
      });
    const response = await handleCheckoutSessionStatus(request(), env, stripeFetch);

    expect(response.status).toBe(403);
  });
});

describe('Worker route registry dispatch', () => {
  it('dispatches a canonical registered route', async () => {
    const response = await dispatch(LicensingRoutes.health.path, LicensingRoutes.health.method);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ status: 'ok' });
  });

  it('rejects a method not registered for a canonical path', async () => {
    const response = await dispatch(LicensingRoutes.dashboard.path, 'DELETE');

    expect(response.status).toBe(404);
  });

  it('does not expose the removed runtime database initializer', async () => {
    const response = await dispatch('/api/init-db', 'POST');

    expect(response.status).toBe(404);
  });

  it.each(['/api/fleet/status', '/api/team/analytics', '/api/admin/events'])(
    'rejects removed compatibility alias %s',
    async path => {
      const response = await dispatch(path);

      expect(response.status).toBe(404);
    }
  );
});
