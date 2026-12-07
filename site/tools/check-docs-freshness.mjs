import { access, readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { checkUpstreamReview, topicRegistry } from './check-upstream-review.mjs';

const docsDirectory = fileURLToPath(new URL('../src/lib/docs/', import.meta.url));
const routesDirectory = fileURLToPath(new URL('../src/routes/docs/', import.meta.url));
const CONTENT_DIRECTORY = 'content';
const failures = [];

function reportFailure(message) {
  failures.push(message);
  process.stderr.write(`[docs-freshness] ${message}\n`);
}

function reportSuccess(message) {
  process.stdout.write(`[docs-freshness] ${message}\n`);
}

function listContentModules() {
  return readdir(`${docsDirectory}${CONTENT_DIRECTORY}/`);
}

function loadRegistryEntries() {
  try {
    return Object.entries(topicRegistry()).map(([key, topic]) => ({ key, ...topic }));
  } catch (error) {
    reportFailure(
      `could not validate REGISTRY in src/lib/docs/topics.ts: ${error instanceof Error ? error.message : String(error)}`
    );
    return [];
  }
}

function validateTopicMetadata(topic) {
  const label = topic.slug || topic.key;
  if (topic.slug !== topic.key) {
    reportFailure(`registry entry "${topic.key}" declares slug ${JSON.stringify(topic.slug)}`);
  }
  for (const field of ['slug', 'navLabel', 'title', 'summary']) {
    const value = topic[field];
    if (value === undefined || value.length === 0) {
      reportFailure(`registry entry "${label}" is missing a non-empty ${field}`);
    }
  }
}

function collectDuplicateSlugs(topics) {
  const seen = new Map();
  for (const topic of topics) {
    const previous = seen.get(topic.slug);
    if (previous !== undefined) {
      reportFailure(`duplicate registry slug "${topic.slug}" (also declared by "${previous}")`);
    } else {
      seen.set(topic.slug, topic.key);
    }
  }
  return seen;
}

async function collectContentModuleSlugs() {
  const moduleSlugs = new Map();
  const files = await listContentModules();
  for (const fileName of files) {
    if (!fileName.endsWith('.ts')) continue;
    const source = await readFile(`${docsDirectory}${CONTENT_DIRECTORY}/${fileName}`, 'utf8');
    const references = [...source.matchAll(/docsTopicMeta\('([a-z0-9-]+)'\)/gu)].map(m => m[1]);
    const unique = [...new Set(references)];
    if (unique.length !== 1) {
      reportFailure(
        `content module "${fileName}" must reference exactly one registry slug; found ${JSON.stringify(unique)}`
      );
      continue;
    }
    if (moduleSlugs.has(unique[0])) {
      reportFailure(
        `content modules "${moduleSlugs.get(unique[0])}" and "${fileName}" both reference slug "${unique[0]}"`
      );
    } else {
      moduleSlugs.set(unique[0], fileName);
    }
  }
  return moduleSlugs;
}

function crossCheckContentModules(topicSlugs, moduleSlugs) {
  for (const slug of topicSlugs.keys()) {
    if (!moduleSlugs.has(slug)) {
      reportFailure(`registry slug "${slug}" has no content module under src/lib/docs/content/`);
    }
  }
  for (const slug of moduleSlugs.keys()) {
    if (!topicSlugs.has(slug)) {
      reportFailure(`content module for "${slug}" has no registry entry in src/lib/docs/topics.ts`);
    }
  }
}

async function collectRouteSlugs() {
  const routeSlugs = new Set();
  const entries = await readdir(routesDirectory, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (['search', 'manifest.json', 'search.json'].includes(entry.name)) continue;
    const isMarkdown = await access(`${routesDirectory}${entry.name}/+page.md`).then(
      () => true,
      () => false
    );
    if (isMarkdown) continue;
    const pagePath = `${routesDirectory}${entry.name}/+page.svelte`;
    try {
      await access(pagePath);
      routeSlugs.add(entry.name);
    } catch {
      reportFailure(`docs route directory "${entry.name}" has no +page.svelte`);
    }
  }
  return routeSlugs;
}

function crossCheckRoutes(topicSlugs, routeSlugs) {
  for (const slug of topicSlugs.keys()) {
    if (!routeSlugs.has(slug)) {
      reportFailure(`registry slug "${slug}" has no static route under src/routes/docs/`);
    }
  }
  for (const slug of routeSlugs) {
    if (!topicSlugs.has(slug)) {
      reportFailure(`docs route "${slug}" has no registry entry in src/lib/docs/topics.ts`);
    }
  }
}

const args = process.argv.slice(2);
let clonePath;
let revision;
for (let index = 0; index < args.length; index += 1) {
  const argument = args[index];
  if (argument === '--clone' || argument === '--revision') {
    const value = args[index + 1];
    if (value === undefined || value.startsWith('--')) {
      reportFailure(`${argument} requires a value`);
      continue;
    }
    if (argument === '--clone') clonePath = value;
    else revision = value;
    index += 1;
  } else {
    reportFailure(
      `unknown argument ${JSON.stringify(argument)}; use --clone <path> and --revision <ref>`
    );
  }
}
if (revision !== undefined && clonePath === undefined) {
  reportFailure('--revision requires --clone <path>');
}

const topics = loadRegistryEntries();
for (const topic of topics) {
  validateTopicMetadata(topic);
}
const topicSlugs = collectDuplicateSlugs(topics);
const moduleSlugs = await collectContentModuleSlugs();
crossCheckContentModules(topicSlugs, moduleSlugs);
const routeSlugs = await collectRouteSlugs();
crossCheckRoutes(topicSlugs, routeSlugs);

if (clonePath !== undefined && failures.length === 0) {
  try {
    checkUpstreamReview(undefined, undefined, clonePath, revision ?? 'HEAD');
  } catch (error) {
    reportFailure(error instanceof Error ? error.message : String(error));
  }
}

if (failures.length > 0) {
  process.stderr.write(`[docs-freshness] failed with ${failures.length} problem(s)\n`);
  process.exit(1);
}
reportSuccess(
  `${topics.length} registry topics validated${clonePath === undefined ? '' : ` against clone ${clonePath}${revision === undefined ? '' : ` at ${revision}`}`}`
);
