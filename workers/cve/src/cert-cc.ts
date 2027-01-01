import type postgres from 'postgres';
import { cveId } from './advisories.ts';
import { discardResponseBody, readLimitedText } from './sources.ts';
import type { VendorSignalInput } from './vendor-signals.ts';

const certCcProvider = 'CERT/CC';
const atomFeedUrl = 'https://kb.cert.org/vuls/atomfeed/';
const feedLimitBytes = 512 * 1024;
const cvePattern = /\bCVE-\d{4}-\d{4,19}\b/gu;
const exploitationCue =
  /\b(?:actively exploited|exploited in the wild|known to be exploited|active exploitation)\b/iu;

type CertCcSignal = VendorSignalInput;

function decodeXmlEntities(text: string) {
  return text
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&apos;', "'");
}

function extractTag(block: string, tag: string): string | null {
  const open = `<${tag}`;
  const start = block.indexOf(open);
  if (start === -1) return null;
  const gt = block.indexOf('>', start + open.length);
  if (gt === -1) return null;
  const close = `</${tag}>`;
  const end = block.indexOf(close, gt + 1);
  if (end === -1) return null;
  return decodeXmlEntities(block.slice(gt + 1, end).trim());
}

function extractLink(block: string): string | null {
  const match = /<link\b[^>]*\bhref="([^"]+)"[^>]*\/?>/iu.exec(block);
  if (!match?.[1]) return null;
  const href = decodeXmlEntities(match[1].trim());
  try {
    const parsed = new URL(href);
    if (
      parsed.protocol !== 'https:' ||
      (parsed.hostname !== 'www.kb.cert.org' && parsed.hostname !== 'kb.cert.org') ||
      !/^\/vuls\/id\/\d+\/?$/u.test(parsed.pathname)
    ) {
      return null;
    }
    return `https://www.kb.cert.org${parsed.pathname}`;
  } catch {
    return null;
  }
}

function isoTime(value: string) {
  const millis = Date.parse(value);
  if (!Number.isFinite(millis)) throw new Error('Malformed CERT/CC Atom timestamp');
  return new Date(millis).toISOString();
}

export function parseCertCcAtom(xml: string): CertCcSignal[] {
  const results: CertCcSignal[] = [];
  let cursor = 0;
  let entries = 0;
  while (cursor < xml.length) {
    const start = xml.indexOf('<entry', cursor);
    if (start === -1) break;
    const end = xml.indexOf('</entry>', start);
    if (end === -1) break;
    cursor = end + '</entry>'.length;
    entries += 1;
    if (entries > 100) throw new Error('CERT/CC Atom entry limit exceeded');

    const block = xml.slice(start, end);
    const advisoryUrl = extractLink(block);
    if (!advisoryUrl) continue;

    const updatedRaw = extractTag(block, 'updated');
    const publishedRaw = extractTag(block, 'published') ?? updatedRaw;
    if (!publishedRaw || !updatedRaw) continue;

    const published = isoTime(publishedRaw);
    const modified = isoTime(updatedRaw);
    const title = extractTag(block, 'title') ?? '';
    const summary = extractTag(block, 'summary') ?? '';
    const content = extractTag(block, 'content') ?? '';
    const combined = `${title} ${summary} ${content}`;
    const cves = new Set(combined.match(cvePattern) ?? []);
    const exploited =
      exploitationCue.test(combined) &&
      !/\b(?:not(?:\s+actively|\s+known\s+to\s+be)?\s+exploited|no\s+(?:known|evidence\s+of)\s+exploit(?:ation|s)?|unexploited)\b/iu.test(
        combined
      );

    for (const id of cves) {
      if (!cveId.test(id)) continue;
      results.push({
        cve_id: id,
        advisory_url: advisoryUrl,
        published,
        modified: modified >= published ? modified : published,
        exploited,
      });
      if (results.length > 500) throw new Error('CERT/CC CVE signal limit exceeded');
    }
  }
  return results;
}

async function fetchCertCc(etag: string | null) {
  const headers = new Headers({ Accept: 'application/atom+xml, application/xml, text/xml' });
  if (etag) headers.set('If-None-Match', etag);
  const response = await fetch(atomFeedUrl, {
    headers,
    redirect: 'manual',
    signal: AbortSignal.timeout(8_000),
  });
  if (response.status === 304) {
    discardResponseBody(response);
    return { etag, records: null };
  }
  if (!response.ok) {
    discardResponseBody(response);
    throw new Error(`CERT/CC Atom feed returned HTTP ${response.status}`);
  }
  const xml = await readLimitedText(response, feedLimitBytes);
  return { etag: response.headers.get('ETag'), records: parseCertCcAtom(xml) };
}

export async function collectCertCc(sql: postgres.Sql): Promise<void> {
  const now = new Date().toISOString();
  const [before] = await sql<{ etag: string | null; successful: Date | null }[]>`
    SELECT etag, successful_at AS successful
      FROM public.cve_vendor_signal_source WHERE provider = ${certCcProvider}
  `;
  try {
    const feed = await fetchCertCc(before?.etag ?? null);
    await sql.begin(async transaction => {
      await transaction`SET LOCAL statement_timeout = '8s'`;
      const [lock] = await transaction<{ locked: boolean }[]>`
        SELECT pg_try_advisory_xact_lock(213770071, 6) AS locked
      `;
      if (!lock?.locked) return;
      if (feed.records?.length) {
        await transaction`
          WITH distinct_input AS (
            SELECT DISTINCT ON (advisory_url, cve_id) *
              FROM jsonb_to_recordset(${JSON.stringify(feed.records)}::text::jsonb)
                AS r(cve_id text, advisory_url text, published timestamptz, modified timestamptz, exploited boolean)
             ORDER BY advisory_url, cve_id, modified DESC
          )
          INSERT INTO public.cve_vendor_signal AS existing (
            provider, cve_id, advisory_url, publisher_published_at, publisher_modified_at,
            reported_exploited, first_received_at, first_exploitation_received_at, baseline
          )
          SELECT ${certCcProvider}, cve_id, advisory_url, published, modified,
                 exploited, ${now}::timestamptz,
                 CASE WHEN exploited THEN ${now}::timestamptz END,
                 ${!before?.successful}
            FROM distinct_input
           ORDER BY advisory_url, cve_id
          ON CONFLICT (provider, advisory_url, cve_id) DO UPDATE SET
            publisher_modified_at = excluded.publisher_modified_at,
            reported_exploited = excluded.reported_exploited,
            first_exploitation_received_at = coalesce(existing.first_exploitation_received_at,
                                                      excluded.first_exploitation_received_at)
          WHERE excluded.publisher_modified_at > existing.publisher_modified_at
             OR (excluded.publisher_modified_at = existing.publisher_modified_at
                 AND existing.reported_exploited IS DISTINCT FROM excluded.reported_exploited)
        `;
      }
      await transaction`
        INSERT INTO public.cve_vendor_signal_source AS existing (
          provider, etag, checked_at, successful_at, complete
        ) VALUES (${certCcProvider}, ${feed.etag}, ${now}::timestamptz, ${now}::timestamptz, TRUE)
        ON CONFLICT (provider) DO UPDATE SET
          etag = excluded.etag,
          checked_at = excluded.checked_at,
          successful_at = excluded.successful_at,
          complete = excluded.complete
        WHERE existing.checked_at <= excluded.checked_at
      `;
    });
  } catch (error) {
    await sql`
      INSERT INTO public.cve_vendor_signal_source AS existing (provider, checked_at, complete)
      VALUES (${certCcProvider}, ${now}::timestamptz, FALSE)
      ON CONFLICT (provider) DO UPDATE SET checked_at = excluded.checked_at, complete = FALSE
      WHERE existing.checked_at <= excluded.checked_at
    `;
    throw error;
  }
}
