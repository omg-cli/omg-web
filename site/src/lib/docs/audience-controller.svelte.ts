import { onMount } from 'svelte';
import { persistAudience, readStoredAudience, type DocsAudienceFilter } from './audience';
import type { DocsAudience } from './topic';

interface LevelTaggedSection {
  readonly level?: DocsAudience;
}

interface AudienceCounts {
  readonly all: number;
  readonly beginner: number;
  readonly intermediate: number;
  readonly expert: number;
}

export function countSectionsByLevel<T extends LevelTaggedSection>(
  sections: readonly T[]
): AudienceCounts {
  const countFor = (level: DocsAudience): number =>
    sections.filter(section => section.level === level || section.level === undefined).length;
  return {
    all: sections.length,
    beginner: countFor('beginner'),
    intermediate: countFor('intermediate'),
    expert: countFor('expert'),
  };
}

export function filterSectionsByLevel<T extends LevelTaggedSection>(
  sections: readonly T[],
  level: DocsAudienceFilter
): readonly T[] {
  if (level === 'all') return sections;
  const matched = sections.filter(
    section => section.level === level || section.level === undefined
  );
  return matched.length > 0 ? matched : sections;
}

export function createAudienceController() {
  let activeLevel = $state<DocsAudienceFilter>('all');

  onMount(() => {
    activeLevel = readStoredAudience(window.location.search);
  });

  function select(next: DocsAudienceFilter): void {
    activeLevel = next;
    persistAudience(next);
    if ('window' in globalThis) {
      const url = new URL(window.location.href);
      if (next === 'all') {
        url.searchParams.delete('level');
      } else {
        url.searchParams.set('level', next);
      }
      window.history.replaceState(
        window.history.state,
        '',
        `${url.pathname}${url.search}${url.hash}`
      );
    }
  }

  return {
    get activeLevel(): DocsAudienceFilter {
      return activeLevel;
    },
    select,
  };
}
