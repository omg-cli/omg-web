import { agentResponse, documentationEntries } from '../../../lib/docs/documentation.server';
import { release } from '../../../lib/docs/source-review.json';
import { SITE_ORIGIN } from '../../../../../shared/public-site';
import type { RequestHandler } from './$types';

export const prerender = false;
export const GET: RequestHandler = async () => {
  const entries = await documentationEntries();
  return agentResponse(
    JSON.stringify(
      {
        schemaVersion: 1,
        origin: SITE_ORIGIN,
        releaseBaseline: release.version,
        mcp: `${SITE_ORIGIN}/mcp`,
        apiCatalog: `${SITE_ORIGIN}/.well-known/api-catalog`,
        mcpServerCard: `${SITE_ORIGIN}/.well-known/mcp/server-card.json`,
        agentCard: `${SITE_ORIGIN}/.well-known/agent-card.json`,
        agentSkills: `${SITE_ORIGIN}/.well-known/agent-skills/index.json`,
        verification:
          'Source-reviewed. Published release behavior is distinguished from development changes. Examples were not executed on every supported host.',
        search: `${SITE_ORIGIN}/docs/search.json?q={query}`,
        sectionMarkdown: '{markdownHref}?section={section.id}',
        fullText: `${SITE_ORIGIN}/llms-full.txt`,
        pages: entries.map(({ markdown: _markdown, ...entry }) => ({
          ...entry,
          href: `${SITE_ORIGIN}${entry.href}`,
          markdownHref: `${SITE_ORIGIN}${entry.markdownHref}`,
        })),
      },
      null,
      2
    ),
    'application/json; charset=utf-8'
  );
};
