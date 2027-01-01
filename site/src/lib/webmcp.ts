/**
 * Progressive-enhancement W3C WebMCP tool registration for in-browser AI agents.
 * Registers structured read-only / safe tools when `document.modelContext` or
 * `navigator.modelContext` is exposed by the browser, and is a no-op otherwise.
 */
import { Effect } from 'effect';
import { SITE_ORIGIN } from '../../../shared/public-site';
import { persistAudience, type DocsAudienceFilter } from './docs/audience';

interface WebMcpToolAnnotations {
  readonly readOnlyHint?: boolean;
}

interface WebMcpSchemaProperty {
  readonly type: 'string';
  readonly description: string;
  readonly minLength?: number;
  readonly maxLength?: number;
  readonly enum?: readonly string[];
  readonly pattern?: string;
}

interface WebMcpInputSchema {
  readonly type: 'object';
  readonly properties: { readonly [key: string]: WebMcpSchemaProperty };
  readonly required?: readonly string[];
  readonly additionalProperties?: boolean;
}

interface WebMcpTextContent {
  readonly type: 'text';
  readonly text: string;
}

interface WebMcpToolResult {
  readonly content: readonly WebMcpTextContent[];
  readonly isError?: boolean;
}

interface WebMcpToolInput {
  readonly query?: string;
  readonly platform?: string;
  readonly pinnedVersion?: string;
  readonly level?: string;
}

interface WebMcpToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: WebMcpInputSchema;
  readonly annotations: WebMcpToolAnnotations;
  readonly execute: (input?: WebMcpToolInput) => WebMcpToolResult | Promise<WebMcpToolResult>;
}

interface WebMcpModelContext {
  registerTool(tool: WebMcpToolDefinition): void;
  unregisterTool?(name: string): void;
}

declare global {
  interface Document {
    readonly modelContext?: WebMcpModelContext;
  }

  interface Navigator {
    readonly modelContext?: WebMcpModelContext;
  }
}

type InstallPlatform = 'linux' | 'macos' | 'wsl2';

interface SearchApiResult {
  readonly title: string;
  readonly heading: string;
  readonly category: string;
  readonly href: string;
  readonly markdownHref?: string;
  readonly excerpt: string;
}

interface SearchApiResponse {
  readonly query?: string;
  readonly total?: number;
  readonly results?: readonly SearchApiResult[];
}

interface ManagedRuntimeInfo {
  readonly id: string;
  readonly name: string;
  readonly exampleCommand: string;
  readonly versionFiles: readonly string[];
}

const PINNED_VERSION_PATTERN = /^v?[0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?$/u;
const LEVEL_QUERY_PREFIXES = ['/docs', '/runtimes', '/guides', '/compare'] as const;

const INSTALL_PLATFORM_NOTES = {
  linux:
    'Detects your Linux distribution and native package manager (APT 6 on Debian 12 / Ubuntu 24.04, APT 7 on Debian 13 / Ubuntu 26.04, pacman, dnf, zypper, or apk), verifies SHA-256 and GitHub/Sigstore release attestations, and installs omg and omgd into ~/.local/bin.',
  macos:
    'Installs published Apple Silicon (ARM64) omg and omgd binaries into ~/.local/bin with SHA-256 and release attestation verification, integrating with Homebrew package operations and Zsh/Bash/Fish shell hooks.',
  wsl2: 'Native Windows is not supported. Run this installer inside a supported WSL2 Linux guest so OMG uses the guest Linux package backend and installs omg and omgd into ~/.local/bin.',
} as const;

const OMG_MANAGED_RUNTIMES: readonly ManagedRuntimeInfo[] = [
  {
    id: 'node',
    name: 'Node.js',
    exampleCommand: 'omg use node 22',
    versionFiles: ['.node-version', '.nvmrc', '.tool-versions', 'package.json'],
  },
  {
    id: 'python',
    name: 'Python',
    exampleCommand: 'omg use python 3.12',
    versionFiles: ['.python-version', 'pyproject.toml', '.tool-versions'],
  },
  {
    id: 'go',
    name: 'Go',
    exampleCommand: 'omg use go 1.21',
    versionFiles: ['.go-version', 'go.mod', '.tool-versions'],
  },
  {
    id: 'rust',
    name: 'Rust',
    exampleCommand: 'omg use rust stable',
    versionFiles: ['rust-toolchain', 'rust-toolchain.toml', '.tool-versions'],
  },
  {
    id: 'ruby',
    name: 'Ruby',
    exampleCommand: 'omg use ruby 3.2',
    versionFiles: ['.ruby-version', '.tool-versions'],
  },
  {
    id: 'java',
    name: 'Java',
    exampleCommand: 'omg use java 21',
    versionFiles: ['.java-version', '.tool-versions'],
  },
  {
    id: 'bun',
    name: 'Bun',
    exampleCommand: 'omg use bun latest',
    versionFiles: ['.bun-version', '.tool-versions', 'package.json'],
  },
  {
    id: 'deno',
    name: 'Deno',
    exampleCommand: 'omg use deno latest',
    versionFiles: ['.deno-version', '.dvmrc', '.tool-versions'],
  },
  {
    id: 'pi',
    name: 'Pi',
    exampleCommand: 'omg use pi 0.83.0',
    versionFiles: ['.tool-versions'],
  },
  {
    id: 'zig',
    name: 'Zig',
    exampleCommand: 'omg use zig 0.13.0',
    versionFiles: ['.zig-version', '.tool-versions'],
  },
  {
    id: 'dotnet',
    name: '.NET',
    exampleCommand: 'omg use dotnet 8.0',
    versionFiles: ['global.json', '.tool-versions'],
  },
  {
    id: 'erlang',
    name: 'Erlang',
    exampleCommand: 'omg use erlang 26.2',
    versionFiles: ['.tool-versions'],
  },
  {
    id: 'php',
    name: 'PHP',
    exampleCommand: 'omg use php 8.3',
    versionFiles: ['.php-version', '.tool-versions'],
  },
  {
    id: 'swift',
    name: 'Swift',
    exampleCommand: 'omg use swift 5.10',
    versionFiles: ['.swift-version', '.tool-versions'],
  },
];

function textResult(text: string, isError = false): WebMcpToolResult {
  return isError
    ? { content: [{ type: 'text', text }], isError: true }
    : { content: [{ type: 'text', text }] };
}

function isInstallPlatform(value: string): value is InstallPlatform {
  return value === 'linux' || value === 'macos' || value === 'wsl2';
}

function isAudienceFilter(value: string): value is DocsAudienceFilter {
  return value === 'all' || value === 'beginner' || value === 'intermediate' || value === 'expert';
}

function supportsLevelQuery(pathname: string): boolean {
  return LEVEL_QUERY_PREFIXES.some(
    prefix => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function resolveModelContext(): WebMcpModelContext | undefined {
  if ('document' in globalThis && 'modelContext' in globalThis.document) {
    const context = globalThis.document.modelContext;
    if (context !== undefined && 'registerTool' in context) {
      return context;
    }
  }
  if ('navigator' in globalThis && 'modelContext' in globalThis.navigator) {
    const context = globalThis.navigator.modelContext;
    if (context !== undefined && 'registerTool' in context) {
      return context;
    }
  }
  return undefined;
}

class SearchDocsHttpError {
  readonly _tag = 'SearchDocsHttpError';
  constructor(readonly status: number) {}
}

class SearchDocsNetworkError {
  readonly _tag = 'SearchDocsNetworkError';
  constructor(readonly cause: unknown) {}
}

function fetchDocsSearch(
  query: string
): Effect.Effect<SearchApiResponse, SearchDocsHttpError | SearchDocsNetworkError> {
  return Effect.gen(function* () {
    const response = yield* Effect.tryPromise({
      try: () =>
        fetch(`/docs/search.json?q=${encodeURIComponent(query)}`, {
          headers: { Accept: 'application/json' },
        }),
      catch: cause => new SearchDocsNetworkError(cause),
    });
    if (!response.ok) {
      return yield* Effect.fail(new SearchDocsHttpError(response.status));
    }
    return yield* Effect.tryPromise({
      try: (): Promise<SearchApiResponse> => response.json(),
      catch: cause => new SearchDocsNetworkError(cause),
    });
  });
}

async function executeSearchOmgDocs(input?: WebMcpToolInput): Promise<WebMcpToolResult> {
  const query = (input?.query ?? '').trim();
  if (query.length < 2 || query.length > 160) {
    return textResult('Search query must be between 2 and 160 characters.', true);
  }
  return Effect.runPromise(
    fetchDocsSearch(query).pipe(
      Effect.match({
        onFailure: error =>
          error._tag === 'SearchDocsHttpError'
            ? textResult(`Documentation search failed with HTTP ${error.status}.`, true)
            : textResult('Documentation search request failed due to a network error.', true),
        onSuccess: payload => {
          const results = Array.isArray(payload.results) ? payload.results : [];
          if (results.length === 0) {
            return textResult(`No OMG documentation sections matched "${query}".`);
          }
          const total = payload.total ?? results.length;
          const lines: string[] = [
            `OMG documentation search results for "${query}" (${results.length} of ${total} matches):`,
          ];
          for (const [index, result] of results.entries()) {
            const pageUrl = `${SITE_ORIGIN}${result.href}`;
            lines.push(
              `${index + 1}. ${result.title} — ${result.heading} [${result.category}]`,
              `   URL: ${pageUrl}`
            );
            if (result.markdownHref !== undefined && result.markdownHref.length > 0) {
              lines.push(`   Markdown: ${SITE_ORIGIN}${result.markdownHref}`);
            }
            if (result.excerpt.length > 0) {
              lines.push(`   Excerpt: ${result.excerpt}`);
            }
          }
          return textResult(lines.join('\n'));
        },
      })
    )
  );
}

function executeGetOmgInstallCommand(input?: WebMcpToolInput): WebMcpToolResult {
  const rawPlatform = input?.platform?.trim();
  let platform: InstallPlatform = 'linux';
  if (rawPlatform !== undefined && rawPlatform.length > 0) {
    if (!isInstallPlatform(rawPlatform)) {
      return textResult('Unsupported platform. Expected one of: linux, macos, wsl2.', true);
    }
    platform = rawPlatform;
  }

  const rawVersion = input?.pinnedVersion?.trim();
  let command = `curl -fsSL ${SITE_ORIGIN}/install.sh | bash`;
  if (rawVersion !== undefined && rawVersion.length > 0) {
    if (!PINNED_VERSION_PATTERN.test(rawVersion)) {
      return textResult(
        'Invalid pinnedVersion format. Expected a semantic version such as v0.2.1 or 0.2.1.',
        true
      );
    }
    command = `curl -fsSL ${SITE_ORIGIN}/install.sh | OMG_VERSION=${rawVersion} bash`;
  }

  const lines = [
    `Platform: ${platform}`,
    `Install command: ${command}`,
    `Verify after install: omg --version && omg doctor`,
    `Notes: ${INSTALL_PLATFORM_NOTES[platform]}`,
  ];
  return textResult(lines.join('\n'));
}

function executeListOmgRuntimes(): WebMcpToolResult {
  const lines: string[] = [
    `OMG manages ${OMG_MANAGED_RUNTIMES.length} native language runtimes:`,
    ...OMG_MANAGED_RUNTIMES.map(
      runtime =>
        `- ${runtime.id} (${runtime.name}): ${runtime.exampleCommand} | version files: ${runtime.versionFiles.join(', ')}`
    ),
    'Portable environment plans use .omg.toml (omg env export / omg env plan). Migration compatibility is also available for mise.toml.',
  ];
  return textResult(lines.join('\n'));
}

function executeSetDocsExperienceLevel(input?: WebMcpToolInput): WebMcpToolResult {
  const level = input?.level?.trim() ?? '';
  if (!isAudienceFilter(level)) {
    return textResult('Invalid level. Expected one of: all, beginner, intermediate, expert.', true);
  }

  persistAudience(level);

  let updatedUrl: string | undefined;
  if ('window' in globalThis && supportsLevelQuery(globalThis.window.location.pathname)) {
    const url = new URL(globalThis.window.location.href);
    if (level === 'all') {
      url.searchParams.delete('level');
    } else {
      url.searchParams.set('level', level);
    }
    const nextHref = `${url.pathname}${url.search}${url.hash}`;
    globalThis.window.history.replaceState(globalThis.window.history.state, '', nextHref);
    updatedUrl = nextHref;
  }

  if (updatedUrl !== undefined) {
    return textResult(
      `Docs experience level set to "${level}" and persisted. Updated page URL to ${updatedUrl}.`
    );
  }
  return textResult(`Docs experience level set to "${level}" and persisted.`);
}

const WEBMCP_TOOLS: readonly WebMcpToolDefinition[] = [
  {
    name: 'search_omg_docs',
    description:
      'Search OMG documentation sections and return matching titles, excerpts, page URLs, and Markdown URLs.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Search query for OMG documentation (2 to 160 characters).',
          minLength: 2,
          maxLength: 160,
        },
      },
      required: ['query'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    execute: executeSearchOmgDocs,
  },
  {
    name: 'get_omg_install_command',
    description:
      'Return the verified OMG installer command and platform notes for Linux, macOS, or WSL2.',
    inputSchema: {
      type: 'object',
      properties: {
        platform: {
          type: 'string',
          description: 'Target platform for installation notes.',
          enum: ['linux', 'macos', 'wsl2'],
        },
        pinnedVersion: {
          type: 'string',
          description: 'Optional OMG release version to pin (for example, v0.2.1 or 0.2.1).',
          pattern: '^v?[0-9]+\\.[0-9]+\\.[0-9]+(?:-[0-9A-Za-z.-]+)?$',
        },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    execute: executeGetOmgInstallCommand,
  },
  {
    name: 'list_omg_runtimes',
    description:
      'List all 14 OMG-managed language runtimes, example omg use commands, and supported version files.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    execute: executeListOmgRuntimes,
  },
  {
    name: 'set_docs_experience_level',
    description:
      'Persist the OMG documentation experience level (all, beginner, intermediate, or expert) and update ?level= on docs, runtime, guide, and compare pages.',
    inputSchema: {
      type: 'object',
      properties: {
        level: {
          type: 'string',
          description: 'Documentation experience level filter.',
          enum: ['all', 'beginner', 'intermediate', 'expert'],
        },
      },
      required: ['level'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    execute: executeSetDocsExperienceLevel,
  },
];

/**
 * Register OMG's progressive-enhancement WebMCP tools when the browser exposes
 * `document.modelContext` or `navigator.modelContext`. Returns a cleanup callback
 * that unregisters registered tools if `unregisterTool` is supported.
 */
export function registerWebMcpTools(): () => void {
  const context = resolveModelContext();
  if (context === undefined) {
    return () => {};
  }

  const registeredNames: string[] = [];
  for (const tool of WEBMCP_TOOLS) {
    try {
      context.registerTool(tool);
      registeredNames.push(tool.name);
    } catch {
      // Ignore individual registration failures so remaining tools stay usable.
    }
  }

  return () => {
    if (context.unregisterTool === undefined) {
      return;
    }
    for (const name of registeredNames) {
      try {
        context.unregisterTool(name);
      } catch {
        // Ignore teardown errors if the browser already cleared the context.
      }
    }
  };
}
