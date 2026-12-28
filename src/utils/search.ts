import type { CodeLanguage, Collection, Resource, ResourceType, SortOrder } from '../types/vault';

export interface SearchIndexEntry {
  resource: Resource;
  titleNorm: string;
  descNorm: string;
  urlNorm: string;
  tagsNorm: string;
  tagsList: string[];
  contentNorm: string;
  collectionNorm: string;
  languageNorm: string;
  typeNorm: string;
}

export interface LibraryFilters {
  query?: string;
  types?: ResourceType[];
  collectionId?: string | 'unassigned' | null;
  tag?: string | null;
  language?: CodeLanguage | null;
  favoritesOnly?: boolean;
  sortOrder?: SortOrder;
}

function normalize(value?: string | null): string {
  return (value ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
}

export function buildSearchIndex(
  resources: Resource[],
  collections: Collection[],
): SearchIndexEntry[] {
  const collectionMap = new Map<string, string>();
  for (const col of collections) {
    collectionMap.set(col.id, normalize(col.name));
  }

  return resources.map((resource) => ({
    resource,
    titleNorm: normalize(resource.title),
    descNorm: normalize(resource.description),
    urlNorm: normalize(resource.url),
    tagsList: resource.tags.map((t) => normalize(t)),
    tagsNorm: normalize(resource.tags.join(' ')),
    contentNorm: normalize(resource.content),
    collectionNorm: resource.collectionId ? (collectionMap.get(resource.collectionId) ?? '') : '',
    languageNorm: normalize(resource.language),
    typeNorm: normalize(resource.type),
  }));
}

function scoreEntry(entry: SearchIndexEntry, terms: string[]): number {
  let score = 0;

  for (const term of terms) {
    let termScore = 0;
    if (entry.titleNorm === term) termScore += 120;
    else if (entry.titleNorm.startsWith(term)) termScore += 75;
    else if (entry.titleNorm.includes(term)) termScore += 50;

    if (entry.tagsList.some((t) => t === term)) termScore += 45;
    else if (entry.tagsNorm.includes(term)) termScore += 28;

    if (entry.descNorm.includes(term)) termScore += 20;
    if (entry.collectionNorm.includes(term)) termScore += 18;
    if (entry.urlNorm.includes(term)) termScore += 16;
    if (entry.languageNorm && entry.languageNorm.includes(term)) termScore += 14;
    if (entry.typeNorm.includes(term)) termScore += 10;
    if (entry.contentNorm.includes(term)) termScore += 12;

    if (termScore === 0) {
      return 0; // All query terms must match (AND semantics)
    }
    score += termScore;
  }

  return score;
}

export function querySearchIndex(
  index: SearchIndexEntry[],
  filters: LibraryFilters,
): Resource[] {
  const {
    query = '',
    types,
    collectionId,
    tag,
    language,
    favoritesOnly = false,
    sortOrder = 'newest',
  } = filters;

  const typeSet = types && types.length > 0 ? new Set(types) : null;
  const tagNorm = tag ? normalize(tag) : null;
  const queryNorm = normalize(query);
  const terms = queryNorm ? queryNorm.split(' ').filter(Boolean) : [];

  const matched: { resource: Resource; score: number }[] = [];

  for (const entry of index) {
    const r = entry.resource;
    if (typeSet && !typeSet.has(r.type)) continue;
    if (favoritesOnly && !r.isFavorite) continue;
    if (collectionId === 'unassigned') {
      if (r.collectionId !== null) continue;
    } else if (collectionId) {
      if (r.collectionId !== collectionId) continue;
    }
    if (tagNorm && !entry.tagsList.includes(tagNorm)) continue;
    if (language && r.language !== language) continue;

    if (terms.length > 0) {
      const score = scoreEntry(entry, terms);
      if (score === 0) continue;
      matched.push({ resource: r, score });
    } else {
      matched.push({ resource: r, score: 0 });
    }
  }

  matched.sort((a, b) => {
    if (terms.length > 0 && b.score !== a.score) {
      return b.score - a.score;
    }
    const ta = new Date(a.resource.createdAt).getTime();
    const tb = new Date(b.resource.createdAt).getTime();
    return sortOrder === 'oldest' ? ta - tb : tb - ta;
  });

  return matched.map((m) => m.resource);
}

export function collectAllTags(resources: Resource[]): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const r of resources) {
    for (const t of r.tags) {
      const clean = t.trim().toLowerCase();
      if (!clean) continue;
      counts.set(clean, (counts.get(clean) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}
