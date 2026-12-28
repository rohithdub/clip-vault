import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  LayoutGrid,
  List,
  Plus,
  Search,
  Tag,
  X,
} from 'lucide-react';
import {
  CODE_LANGUAGES,
  RESOURCE_TYPES,
  type CodeLanguage,
  type Collection,
  type Resource,
  type ResourceType,
  type SortOrder,
  type ViewMode,
} from '../../types/vault';
import { querySearchIndex, type SearchIndexEntry } from '../../utils/search';
import { ResourceCard } from '../ResourceCard';

interface LibraryViewProps {
  title: string;
  subtitle?: string;
  searchIndex: SearchIndexEntry[];
  collections: Collection[];
  collectionsById: Map<string, Collection>;
  allTags: { tag: string; count: number }[];
  fixedTypes?: ResourceType[];
  favoritesOnly?: boolean;
  forceNewestSort?: boolean;
  selectedCollectionId?: string | 'unassigned' | null;
  onCollectionFilterChange?: (id: string | 'unassigned' | null) => void;
  selectedTag: string | null;
  onSelectTag: (tag: string | null) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  sortOrder: SortOrder;
  onSortOrderChange: (order: SortOrder) => void;
  defaultCaptureType?: ResourceType;
  isCodeLibrary?: boolean;
  isNotesSection?: boolean;
  onOpenResource: (resource: Resource) => void;
  onToggleFavorite: (id: string) => void;
  onEditResource: (resource: Resource) => void;
  onDeleteResource: (resource: Resource) => void;
  onQuickCapture: (type?: ResourceType, collectionId?: string | null) => void;
  onNotify: (message: string, variant?: 'success' | 'error' | 'info') => void;
}

export function LibraryView({
  subtitle,
  searchIndex,
  collections,
  collectionsById,
  allTags,
  fixedTypes,
  favoritesOnly = false,
  forceNewestSort = false,
  selectedCollectionId = null,
  onCollectionFilterChange,
  selectedTag,
  onSelectTag,
  viewMode,
  onViewModeChange,
  sortOrder,
  onSortOrderChange,
  defaultCaptureType,
  isCodeLibrary = false,
  isNotesSection = false,
  onOpenResource,
  onToggleFavorite,
  onEditResource,
  onDeleteResource,
  onQuickCapture,
  onNotify,
}: LibraryViewProps) {
  const [localQuery, setLocalQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<ResourceType | 'all'>('all');
  const [languageFilter, setLanguageFilter] = useState<CodeLanguage | 'all'>('all');
  const [notesSubFilter, setNotesSubFilter] = useState<'all' | 'note' | 'text'>('all');

  const pageSize = isCodeLibrary ? 24 : 36;
  const filterKey = `${localQuery}|${typeFilter}|${languageFilter}|${notesSubFilter}|${selectedCollectionId ?? ''}|${selectedTag ?? ''}|${sortOrder}|${favoritesOnly}`;
  const [pageState, setPageState] = useState<{ key: string; count: number }>({
    key: filterKey,
    count: pageSize,
  });
  const visibleCount = pageState.key === filterKey ? pageState.count : pageSize;

  const effectiveTypes = useMemo<ResourceType[] | undefined>(() => {
    if (isNotesSection) {
      return notesSubFilter === 'all' ? ['note', 'text'] : [notesSubFilter];
    }
    if (fixedTypes && fixedTypes.length > 0) return fixedTypes;
    if (typeFilter !== 'all') return [typeFilter];
    return undefined;
  }, [isNotesSection, notesSubFilter, fixedTypes, typeFilter]);

  const effectiveSort: SortOrder = forceNewestSort ? 'newest' : sortOrder;

  const filtered = useMemo(() => {
    return querySearchIndex(searchIndex, {
      query: localQuery,
      types: effectiveTypes,
      collectionId: selectedCollectionId,
      tag: selectedTag,
      language: isCodeLibrary && languageFilter !== 'all' ? languageFilter : null,
      favoritesOnly,
      sortOrder: effectiveSort,
    });
  }, [
    searchIndex,
    localQuery,
    effectiveTypes,
    selectedCollectionId,
    selectedTag,
    isCodeLibrary,
    languageFilter,
    favoritesOnly,
    effectiveSort,
  ]);

  const visibleItems = useMemo(
    () => filtered.slice(0, visibleCount),
    [filtered, visibleCount],
  );
  const remainingCount = Math.max(0, filtered.length - visibleItems.length);

  const hasActiveFilters = Boolean(
    localQuery.trim() ||
      selectedTag ||
      selectedCollectionId ||
      (!fixedTypes && typeFilter !== 'all') ||
      (isCodeLibrary && languageFilter !== 'all') ||
      (isNotesSection && notesSubFilter !== 'all'),
  );

  const clearFilters = () => {
    setLocalQuery('');
    setTypeFilter('all');
    setLanguageFilter('all');
    setNotesSubFilter('all');
    onSelectTag(null);
    onCollectionFilterChange?.(null);
  };

  const activeCollection =
    selectedCollectionId && selectedCollectionId !== 'unassigned'
      ? collectionsById.get(selectedCollectionId)
      : undefined;

  return (
    <div className="space-y-5">
      {/* Header sub-info & active collection breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          {activeCollection ? (
            <div className="flex items-center gap-2">
              <span
                className="w-3 h-3 rounded-full shrink-0"
                style={{ backgroundColor: activeCollection.color }}
              />
              <h2 className="text-[18px] font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                {activeCollection.name}
              </h2>
              <span className="text-[13px]" style={{ color: 'var(--text-muted)' }}>
                ({filtered.length})
              </span>
            </div>
          ) : (
            <p className="text-[13.5px]" style={{ color: 'var(--text-secondary)' }}>
              {subtitle ?? `Showing ${filtered.length} ${filtered.length === 1 ? 'resource' : 'resources'}.`}
            </p>
          )}
        </div>

        {/* Search + view + sort controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex items-center gap-2 rounded-xl px-3 py-1.5 border flex-1 sm:flex-initial sm:min-w-[210px]"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
            }}
          >
            <Search className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
            <input
              type="text"
              value={localQuery}
              onChange={(e) => setLocalQuery(e.target.value)}
              placeholder={isCodeLibrary ? 'Search snippets...' : 'Filter view...'}
              className="w-full bg-transparent text-[13px] outline-none"
              style={{ color: 'var(--text-primary)' }}
            />
            {localQuery && (
              <button
                type="button"
                onClick={() => setLocalQuery('')}
                className="cursor-pointer opacity-60 hover:opacity-100"
                aria-label="Clear filter"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {!forceNewestSort && (
            <button
              type="button"
              onClick={() => onSortOrderChange(sortOrder === 'newest' ? 'oldest' : 'newest')}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[12.5px] font-medium border cursor-pointer shrink-0"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--text-primary)',
              }}
              title="Toggle sort order"
            >
              <ArrowUpDown className="w-3.5 h-3.5" style={{ color: 'var(--text-secondary)' }} />
              <span>{sortOrder === 'newest' ? 'Newest' : 'Oldest'}</span>
            </button>
          )}

          <div
            className="inline-flex rounded-xl p-0.5 border shrink-0"
            style={{
              backgroundColor: 'var(--surface-secondary)',
              borderColor: 'var(--border)',
            }}
          >
            <button
              type="button"
              onClick={() => onViewModeChange('grid')}
              className="p-1.5 rounded-[10px] cursor-pointer"
              style={{
                backgroundColor: viewMode === 'grid' ? 'var(--surface)' : 'transparent',
                color: viewMode === 'grid' ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: viewMode === 'grid' ? 'var(--shadow-xs)' : 'none',
              }}
              aria-label="Grid view"
              title="Grid view"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('list')}
              className="p-1.5 rounded-[10px] cursor-pointer"
              style={{
                backgroundColor: viewMode === 'list' ? 'var(--surface)' : 'transparent',
                color: viewMode === 'list' ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: viewMode === 'list' ? 'var(--shadow-xs)' : 'none',
              }}
              aria-label="List view"
              title="List view"
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Contextual Filter Bars */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Resource type filter chips (when not fixed) */}
        {!fixedTypes && !isNotesSection && (
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-0.5">
            <button
              type="button"
              onClick={() => setTypeFilter('all')}
              className="rounded-lg px-2.5 py-1 text-[12px] font-medium cursor-pointer shrink-0 border"
              style={{
                backgroundColor: typeFilter === 'all' ? 'var(--accent-soft)' : 'var(--surface)',
                borderColor: typeFilter === 'all' ? 'var(--accent)' : 'var(--border)',
                color: typeFilter === 'all' ? 'var(--accent-text)' : 'var(--text-secondary)',
              }}
            >
              All Types
            </button>
            {RESOURCE_TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setTypeFilter(t.value)}
                className="rounded-lg px-2.5 py-1 text-[12px] font-medium cursor-pointer shrink-0 border"
                style={{
                  backgroundColor: typeFilter === t.value ? 'var(--accent-soft)' : 'var(--surface)',
                  borderColor: typeFilter === t.value ? 'var(--accent)' : 'var(--border)',
                  color: typeFilter === t.value ? 'var(--accent-text)' : 'var(--text-secondary)',
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {/* Notes & Text sub-filter */}
        {isNotesSection && (
          <div className="flex items-center gap-1.5">
            {(
              [
                { value: 'all', label: 'All Notes & Text' },
                { value: 'note', label: 'Notes' },
                { value: 'text', label: 'Text Clips' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setNotesSubFilter(opt.value)}
                className="rounded-lg px-2.5 py-1 text-[12px] font-medium cursor-pointer border"
                style={{
                  backgroundColor: notesSubFilter === opt.value ? 'var(--accent-soft)' : 'var(--surface)',
                  borderColor: notesSubFilter === opt.value ? 'var(--accent)' : 'var(--border)',
                  color: notesSubFilter === opt.value ? 'var(--accent-text)' : 'var(--text-secondary)',
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {/* Language filter for Code Library */}
        {isCodeLibrary && (
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-0.5">
            <button
              type="button"
              onClick={() => setLanguageFilter('all')}
              className="rounded-lg px-2.5 py-1 text-[12px] font-medium cursor-pointer shrink-0 border"
              style={{
                backgroundColor: languageFilter === 'all' ? 'var(--accent-soft)' : 'var(--surface)',
                borderColor: languageFilter === 'all' ? 'var(--accent)' : 'var(--border)',
                color: languageFilter === 'all' ? 'var(--accent-text)' : 'var(--text-secondary)',
              }}
            >
              All Languages
            </button>
            {CODE_LANGUAGES.map((lang) => (
              <button
                key={lang.value}
                type="button"
                onClick={() => setLanguageFilter(lang.value)}
                className="rounded-lg px-2.5 py-1 text-[12px] font-medium cursor-pointer shrink-0 border"
                style={{
                  backgroundColor: languageFilter === lang.value ? 'var(--accent-soft)' : 'var(--surface)',
                  borderColor: languageFilter === lang.value ? 'var(--accent)' : 'var(--border)',
                  color: languageFilter === lang.value ? 'var(--accent-text)' : 'var(--text-secondary)',
                }}
              >
                {lang.label}
              </button>
            ))}
          </div>
        )}

        {/* Collection selector dropdown */}
        {onCollectionFilterChange && collections.length > 0 && (
          <select
            value={selectedCollectionId ?? ''}
            onChange={(e) => onCollectionFilterChange(e.target.value || null)}
            aria-label="Filter by collection"
            className="rounded-lg px-2.5 py-1 text-[12px] font-medium border outline-none cursor-pointer"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: selectedCollectionId ? 'var(--accent)' : 'var(--border)',
              color: selectedCollectionId ? 'var(--accent-text)' : 'var(--text-secondary)',
            }}
          >
            <option value="">All Collections</option>
            <option value="unassigned">Unassigned</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}

        {/* Tag selector dropdown */}
        {allTags.length > 0 && (
          <div className="inline-flex items-center gap-1">
            <select
              value={selectedTag ?? ''}
              onChange={(e) => onSelectTag(e.target.value || null)}
              aria-label="Filter by tag"
              className="rounded-lg px-2.5 py-1 text-[12px] font-medium border outline-none cursor-pointer"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: selectedTag ? 'var(--accent)' : 'var(--border)',
                color: selectedTag ? 'var(--accent-text)' : 'var(--text-secondary)',
              }}
            >
              <option value="">All Tags</option>
              {allTags.map((t) => (
                <option key={t.tag} value={t.tag}>
                  #{t.tag} ({t.count})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Clear filters pill */}
        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[12px] font-medium cursor-pointer"
            style={{ color: 'var(--danger-text)', backgroundColor: 'var(--danger-soft)' }}
          >
            <X className="w-3 h-3" />
            Clear filters
          </button>
        )}
      </div>

      {/* Active tag chip */}
      {selectedTag && (
        <div className="flex items-center gap-2 text-[12.5px]" style={{ color: 'var(--text-secondary)' }}>
          <Tag className="w-3.5 h-3.5" />
          <span>Filtering by tag</span>
          <button
            type="button"
            onClick={() => onSelectTag(null)}
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            #{selectedTag}
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Content grid / list / empty state */}
      {filtered.length === 0 ? (
        <div
          className="rounded-2xl border py-14 px-6 text-center space-y-3"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
          }}
        >
          <p className="text-[15px] font-semibold" style={{ color: 'var(--text-primary)' }}>
            {hasActiveFilters ? 'No matching resources found' : 'Nothing saved here yet'}
          </p>
          <p className="text-[13px] max-w-sm mx-auto" style={{ color: 'var(--text-secondary)' }}>
            {hasActiveFilters
              ? 'Try adjusting your search query, type, collection, or tag filters.'
              : 'Capture your first resource in this section and find it anytime.'}
          </p>
          <div className="pt-2 flex items-center justify-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-xl px-4 py-2 text-[13px] font-medium border cursor-pointer"
                style={{ borderColor: 'var(--border)', color: 'var(--text-primary)' }}
              >
                Reset filters
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                onQuickCapture(
                  defaultCaptureType ?? (isNotesSection && notesSubFilter !== 'all' ? notesSubFilter : undefined),
                  selectedCollectionId && selectedCollectionId !== 'unassigned'
                    ? selectedCollectionId
                    : null,
                )
              }
              className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add resource
            </button>
          </div>
        </div>
      ) : viewMode === 'list' ? (
        <div className="space-y-4">
          <div className="flex flex-col gap-2.5">
            {visibleItems.map((resource) => (
              <ResourceCard
                key={resource.id}
                resource={resource}
                collection={resource.collectionId ? collectionsById.get(resource.collectionId) : undefined}
                viewMode="list"
                onOpen={onOpenResource}
                onToggleFavorite={onToggleFavorite}
                onEdit={onEditResource}
                onDelete={onDeleteResource}
                onSelectTag={(t) => onSelectTag(t)}
                onNotify={onNotify}
              />
            ))}
          </div>
          {remainingCount > 0 && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setPageState({ key: filterKey, count: visibleCount + pageSize })}
                className="rounded-xl px-4 py-2 text-[13px] font-medium border cursor-pointer hover:bg-[var(--surface-secondary)]"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                  color: 'var(--text-primary)',
                }}
              >
                Show more ({remainingCount} remaining)
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <div
            className={`grid gap-4 ${
              isCodeLibrary
                ? 'grid-cols-1 xl:grid-cols-2'
                : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'
            }`}
          >
            {visibleItems.map((resource) => (
              <ResourceCard
                key={resource.id}
                resource={resource}
                collection={resource.collectionId ? collectionsById.get(resource.collectionId) : undefined}
                viewMode="grid"
                showCodePreview={isCodeLibrary}
                onOpen={onOpenResource}
                onToggleFavorite={onToggleFavorite}
                onEdit={onEditResource}
                onDelete={onDeleteResource}
                onSelectTag={(t) => onSelectTag(t)}
                onNotify={onNotify}
              />
            ))}
          </div>
          {remainingCount > 0 && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setPageState({ key: filterKey, count: visibleCount + pageSize })}
                className="rounded-xl px-4 py-2 text-[13px] font-medium border cursor-pointer hover:bg-[var(--surface-secondary)]"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                  color: 'var(--text-primary)',
                }}
              >
                Show more ({remainingCount} remaining)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
