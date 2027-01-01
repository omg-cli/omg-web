import { SECURITY_ORIGIN, SITE_ORIGIN } from '../../../../shared/public-site';
import { agentResponse, documentationEntries } from '../../lib/docs/documentation.server';
import { release } from '../../lib/docs/source-review.json';
import type { RequestHandler } from './$types';

export const prerender = false;
export const GET: RequestHandler = async () => {
  const entries = await documentationEntries();
  return agentResponse(
    [
      '# OMG Package Manager',
      '',
      '> OMG manages system packages and language versions on supported x86_64 Linux and Apple Silicon macOS, including Linux inside WSL2. Native Windows is not supported.',
      '',
      `The handbook and new operational guides describe released ${release.version}. Development-only changes are labeled. Each page provides its reviewed sources and date. Source review does not certify execution on every host. Compare a guide’s own sources before assuming version-specific behavior.`,
      '',
      'npm, pnpm, and Bun retain ownership of JavaScript dependency installation and lockfiles. Environment capture and drift checks are available on Arch, Debian, and Ubuntu and do not capture application dependency graphs or system package versions.',
      '',
      'Docs, guides, runtimes, and comparison pages support Beginner, Intermediate, and Expert reading tracks via the `?level=` query parameter (`?level=beginner`, `?level=intermediate`, `?level=expert`).',
      '',
      '## Machine-readable entry points',
      `- [Documentation MCP server](${SITE_ORIGIN}/mcp): Connect with Streamable HTTP to search public guides and read individual sections or code examples.`,
      'Request a guide URL with Accept: text/markdown, use its Markdown link, or append .md to its slug. For a specific section, use the Markdown URL in its JSON search result. The documentation index is also available at /docs/index.md.',
      `- [Documentation manifest](${SITE_ORIGIN}/docs/manifest.json): Page URLs, Markdown URLs, release scope, dates, sources, and section anchors.`,
      `- [Complete documentation](${SITE_ORIGIN}/llms-full.txt): Full text of all published handbook and guide pages.`,
      `- [Search](${SITE_ORIGIN}/docs/search.json?q=env%20capture): Public JSON search. Use q with 2–160 characters. Results link directly to matching sections.`,
      `- [API catalog](${SITE_ORIGIN}/.well-known/api-catalog): RFC 9727 Linkset catalog of public documentation, search, and agent endpoints.`,
      `- [MCP server card](${SITE_ORIGIN}/.well-known/mcp/server-card.json): Machine-readable metadata for the OMG documentation MCP server.`,
      `- [Agent card](${SITE_ORIGIN}/.well-known/agent-card.json): A2A agent discovery card describing OMG capabilities and endpoints.`,
      `- [Agent skills index](${SITE_ORIGIN}/.well-known/agent-skills/index.json): Discoverable agent skills for working with OMG.`,
      `- [Security and compliance portal](${SECURITY_ORIGIN}): Trust, security posture, advisories, and compliance documentation.`,
      '',
      ...['Handbook', 'Guides', 'Runtime guides', 'Comparisons'].flatMap(category => [
        `## ${category}`,
        ...entries
          .filter(entry => entry.category === category)
          .map(
            entry =>
              `- [${entry.title}](${SITE_ORIGIN}${entry.markdownHref}): ${entry.description} HTML: ${SITE_ORIGIN}${entry.href}`
          ),
        '',
      ]),
      '## Source',
      `- [Released source](https://github.com/omg-cli/omg/tree/${release.commit})`,
      '- [Releases](https://github.com/omg-cli/omg/releases)',
      '',
    ].join('\n'),
    'text/plain; charset=utf-8'
  );
};
