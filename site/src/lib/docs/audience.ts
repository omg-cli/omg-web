/**
 * Audience track definitions and persistence helpers for Beginner, Intermediate,
 * and Expert documentation views.
 */
import type { DocsAudience } from './topic';

export type DocsAudienceFilter = 'all' | DocsAudience;

interface DocsAudienceMeta {
  readonly id: DocsAudience;
  readonly label: string;
  readonly tagline: string;
  readonly description: string;
}

const DOCS_AUDIENCE_STORAGE_KEY = 'omg-docs-level';

export const DOCS_AUDIENCES: readonly [DocsAudienceMeta, DocsAudienceMeta, DocsAudienceMeta] = [
  {
    id: 'beginner',
    label: 'Beginner',
    tagline: 'First install & safe daily commands',
    description:
      'Plain-English mental models, guided first steps, and essential package and runtime commands without internal flags.',
  },
  {
    id: 'intermediate',
    label: 'Intermediate',
    tagline: 'Project workflows, lockfiles & CI',
    description:
      'Multi-runtime version files, reproducible environments, container setup, security audits, and team workflows.',
  },
  {
    id: 'expert',
    label: 'Expert',
    tagline: 'Policy hardening, Sigstore & internals',
    description:
      'Hardened policy.toml controls, offline SLSA bundle verification, daemon IPC, backend ABIs, and recovery mechanics.',
  },
];

function isDocsAudience(value: string | null | undefined): value is DocsAudience {
  return value === 'beginner' || value === 'intermediate' || value === 'expert';
}

export function audienceLabel(level: DocsAudience): string {
  if (level === 'beginner') return 'Beginner';
  if (level === 'intermediate') return 'Intermediate';
  return 'Expert';
}

export function readStoredAudience(search: string): DocsAudienceFilter {
  const fromQuery = new URLSearchParams(search).get('level');
  if (fromQuery === 'all') return 'all';
  if (isDocsAudience(fromQuery)) return fromQuery;
  try {
    const saved = globalThis.localStorage?.getItem(DOCS_AUDIENCE_STORAGE_KEY);
    if (isDocsAudience(saved)) return saved;
  } catch {
    // Storage may be unavailable in private browsing or SSR.
  }
  return 'all';
}

export function persistAudience(level: DocsAudienceFilter): void {
  try {
    if (level === 'all') {
      globalThis.localStorage?.removeItem(DOCS_AUDIENCE_STORAGE_KEY);
    } else {
      globalThis.localStorage?.setItem(DOCS_AUDIENCE_STORAGE_KEY, level);
    }
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}
