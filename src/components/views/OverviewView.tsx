import {
  ArrowRight,
  Clock,
  FolderOpen,
  Layers,
  Plus,
  Sparkles,
  Star,
} from 'lucide-react';
import {
  RESOURCE_TYPES,
  type Collection,
  type NavSection,
  type Resource,
  type ResourceType,
} from '../../types/vault';
import { formatRelativeDate } from '../../utils/format';
import { ResourceTypeIcon } from '../ResourceMeta';

interface OverviewViewProps {
  resources: Resource[];
  collections: Collection[];
  collectionsById: Map<string, Collection>;
  lastAccessedById: Record<string, string>;
  onNavigate: (section: NavSection) => void;
  onQuickCapture: (defaultType?: ResourceType) => void;
  onOpenResource: (resource: Resource) => void;
  onLoadSampleLibrary: () => Promise<void>;
}

const TYPE_TO_NAV: Record<ResourceType, NavSection> = {
  website: 'websites',
  github: 'github',
  code: 'code',
  prompt: 'prompts',
  text: 'notes',
  note: 'notes',
};

export function OverviewView({
  resources,
  collections,
  collectionsById,
  lastAccessedById,
  onNavigate,
  onQuickCapture,
  onOpenResource,
  onLoadSampleLibrary,
}: OverviewViewProps) {
  const favoritesCount = resources.filter((r) => r.isFavorite).length;

  const recentlyAdded = [...resources]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 6);

  const recentlyAccessed = resources
    .flatMap((r) => {
      const ts = lastAccessedById[r.id] ?? r.lastAccessedAt;
      return ts ? [{ resource: r, lastAccessedAt: ts }] : [];
    })
    .sort(
      (a, b) =>
        new Date(b.lastAccessedAt).getTime() - new Date(a.lastAccessedAt).getTime(),
    )
    .slice(0, 5);

  const countsByType = RESOURCE_TYPES.map((t) => ({
    ...t,
    count: resources.filter((r) => r.type === t.value).length,
  }));

  const maxCount = Math.max(1, ...countsByType.map((c) => c.count));

  if (resources.length === 0) {
    return (
      <div className="max-w-3xl mx-auto py-8 sm:py-14 space-y-8">
        <div
          className="rounded-3xl border p-8 sm:p-12 text-center space-y-5"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div
            className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            <Layers className="w-7 h-7" />
          </div>
          <div className="space-y-2 max-w-md mx-auto">
            <h2
              className="text-[22px] sm:text-[26px] font-semibold tracking-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              Your personal library is ready.
            </h2>
            <p className="text-[14px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Save websites, GitHub repos, code snippets, AI prompts, text clips, and notes.
              Everything stays private inside your browser’s IndexedDB storage.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onQuickCapture('website')}
              className="btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-[14px] font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Capture your first resource
            </button>
            <button
              type="button"
              onClick={() => void onLoadSampleLibrary()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-[14px] font-medium cursor-pointer border"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--surface-secondary)',
                color: 'var(--text-primary)',
              }}
            >
              <Sparkles className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
              Load sample library
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {RESOURCE_TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => onQuickCapture(t.value)}
              className="vault-card rounded-2xl p-4 text-left cursor-pointer space-y-2"
            >
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{ backgroundColor: 'var(--surface-secondary)', color: 'var(--accent-text)' }}
              >
                <ResourceTypeIcon type={t.value} className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[14px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {t.label}
                </div>
                <div className="text-[12px] mt-0.5 leading-snug" style={{ color: 'var(--text-secondary)' }}>
                  {t.shortDesc}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top welcome strip */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-[20px] font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>
            Save it once. Find it anytime.
          </h2>
          <p className="text-[13.5px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Your local-first digital knowledge vault — {resources.length}{' '}
            {resources.length === 1 ? 'item' : 'items'} indexed privately in this browser.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onQuickCapture()}
          className="btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[13.5px] font-semibold cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Quick Capture
        </button>
      </div>

      {/* Essential metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('all')}
          className="vault-card rounded-2xl p-5 text-left cursor-pointer flex items-center justify-between gap-4"
        >
          <div>
            <p className="text-[12px] font-medium" style={{ color: 'var(--text-secondary)' }}>
              Total Resources
            </p>
            <p
              className="text-[28px] font-semibold tracking-tight mt-1 leading-none"
              style={{ color: 'var(--text-primary)' }}
            >
              {resources.length}
            </p>
          </div>
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            <Layers className="w-5 h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('collections')}
          className="vault-card rounded-2xl p-5 text-left cursor-pointer flex items-center justify-between gap-4"
        >
          <div>
            <p className="text-[12px] font-medium" style={{ color: 'var(--text-secondary)' }}>
              Collections
            </p>
            <p
              className="text-[28px] font-semibold tracking-tight mt-1 leading-none"
              style={{ color: 'var(--text-primary)' }}
            >
              {collections.length}
            </p>
          </div>
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--surface-secondary)', color: 'var(--text-secondary)' }}
          >
            <FolderOpen className="w-5 h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('favorites')}
          className="vault-card rounded-2xl p-5 text-left cursor-pointer flex items-center justify-between gap-4"
        >
          <div>
            <p className="text-[12px] font-medium" style={{ color: 'var(--text-secondary)' }}>
              Favorites
            </p>
            <p
              className="text-[28px] font-semibold tracking-tight mt-1 leading-none"
              style={{ color: 'var(--text-primary)' }}
            >
              {favoritesCount}
            </p>
          </div>
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            <Star className="w-5 h-5" />
          </div>
        </button>
      </div>

      {/* Main two-column section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Recently Added */}
        <section
          className="lg:col-span-2 rounded-2xl border overflow-hidden"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
            boxShadow: 'var(--shadow-xs)',
          }}
        >
          <div
            className="flex items-center justify-between px-5 py-4 border-b"
            style={{ borderColor: 'var(--border)' }}
          >
            <h3 className="text-[14.5px] font-semibold" style={{ color: 'var(--text-primary)' }}>
              Recently Added
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('recent')}
              className="inline-flex items-center gap-1 text-[12.5px] font-medium cursor-pointer hover:underline"
              style={{ color: 'var(--accent-text)' }}
            >
              View all
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {recentlyAdded.map((item) => {
              const col = item.collectionId ? collectionsById.get(item.collectionId) : undefined;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenResource(item)}
                  className="w-full flex items-center gap-3.5 px-5 py-3.5 text-left cursor-pointer hover:bg-[var(--surface-secondary)]"
                >
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: 'var(--surface-secondary)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <ResourceTypeIcon type={item.type} className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="text-[14px] font-medium truncate"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {item.title}
                      </span>
                      {item.isFavorite && (
                        <Star
                          className="w-3.5 h-3.5 shrink-0 fill-current"
                          style={{ color: 'var(--accent-text)' }}
                        />
                      )}
                    </div>
                    <div
                      className="flex items-center gap-2 text-[12px] mt-0.5 truncate"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <span className="truncate">
                        {item.description || item.url || item.content.split('\n')[0] || item.type}
                      </span>
                    </div>
                  </div>
                  <div className="hidden sm:flex items-center gap-2.5 shrink-0">
                    {col && (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium"
                        style={{
                          backgroundColor: 'var(--surface-secondary)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: col.color }}
                        />
                        {col.name}
                      </span>
                    )}
                    <span className="text-[11.5px] whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                      {formatRelativeDate(item.createdAt)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right column: distribution + recently accessed */}
        <div className="space-y-5">
          <section
            className="rounded-2xl border p-5 space-y-4"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              boxShadow: 'var(--shadow-xs)',
            }}
          >
            <h3 className="text-[14.5px] font-semibold" style={{ color: 'var(--text-primary)' }}>
              Library Distribution
            </h3>
            <div className="space-y-3">
              {countsByType.map((entry) => {
                const pct = resources.length > 0 ? Math.round((entry.count / maxCount) * 100) : 0;
                return (
                  <button
                    key={entry.value}
                    type="button"
                    onClick={() => onNavigate(TYPE_TO_NAV[entry.value])}
                    className="w-full text-left group cursor-pointer space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[12.5px]">
                      <span
                        className="inline-flex items-center gap-2 font-medium group-hover:underline"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        <ResourceTypeIcon type={entry.value} className="w-3.5 h-3.5" />
                        {entry.label}
                      </span>
                      <span style={{ color: 'var(--text-secondary)' }}>{entry.count}</span>
                    </div>
                    <div
                      className="h-1.5 rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--surface-secondary)' }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${entry.count === 0 ? 0 : Math.max(6, pct)}%`,
                          backgroundColor: 'var(--accent)',
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section
            className="rounded-2xl border p-5 space-y-3"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              boxShadow: 'var(--shadow-xs)',
            }}
          >
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4" style={{ color: 'var(--text-secondary)' }} />
              <h3 className="text-[14.5px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                Recently Accessed
              </h3>
            </div>
            {recentlyAccessed.length === 0 ? (
              <p className="text-[12.5px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Open any saved resource to keep quick-return history right here.
              </p>
            ) : (
              <div className="space-y-1">
                {recentlyAccessed.map(({ resource: item, lastAccessedAt }) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenResource(item)}
                    className="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left cursor-pointer hover:bg-[var(--surface-secondary)]"
                  >
                    <span
                      className="text-[13px] font-medium truncate"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {item.title}
                    </span>
                    <span className="text-[11px] shrink-0" style={{ color: 'var(--text-muted)' }}>
                      {formatRelativeDate(lastAccessedAt)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
