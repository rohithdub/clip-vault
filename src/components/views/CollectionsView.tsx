import { FolderOpen, Inbox, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Collection, Resource } from '../../types/vault';

interface CollectionsViewProps {
  collections: Collection[];
  resources: Resource[];
  onCreateCollection: () => void;
  onEditCollection: (collection: Collection) => void;
  onDeleteCollection: (collection: Collection) => void;
  onOpenCollection: (collectionId: string | 'unassigned') => void;
}

export function CollectionsView({
  collections,
  resources,
  onCreateCollection,
  onEditCollection,
  onDeleteCollection,
  onOpenCollection,
}: CollectionsViewProps) {
  const countMap = new Map<string, number>();
  let unassignedCount = 0;

  for (const r of resources) {
    if (!r.collectionId) {
      unassignedCount += 1;
    } else {
      countMap.set(r.collectionId, (countMap.get(r.collectionId) ?? 0) + 1);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="text-[13.5px]" style={{ color: 'var(--text-secondary)' }}>
          Organize resources into focused collections. Deleting a collection never silently removes your items.
        </p>
        <button
          type="button"
          onClick={onCreateCollection}
          className="btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-[13.5px] font-semibold cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Collection
        </button>
      </div>

      {collections.length === 0 ? (
        <div
          className="rounded-2xl border py-14 px-6 text-center space-y-3"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div
            className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
            style={{ backgroundColor: 'var(--surface-secondary)', color: 'var(--text-secondary)' }}
          >
            <FolderOpen className="w-6 h-6" />
          </div>
          <h3 className="text-[16px] font-semibold" style={{ color: 'var(--text-primary)' }}>
            No collections yet
          </h3>
          <p className="text-[13px] max-w-sm mx-auto" style={{ color: 'var(--text-secondary)' }}>
            Group related websites, snippets, prompts, and notes into clean project or topic collections.
          </p>
          <button
            type="button"
            onClick={onCreateCollection}
            className="btn-primary mt-2 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Create first collection
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {collections.map((col) => {
            const count = countMap.get(col.id) ?? 0;
            return (
              <article
                key={col.id}
                onClick={() => onOpenCollection(col.id)}
                className="vault-card rounded-2xl p-5 cursor-pointer flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `${col.color}1F`,
                        color: col.color,
                      }}
                    >
                      <FolderOpen className="w-4 h-4" />
                    </div>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditCollection(col);
                        }}
                        className="p-1.5 rounded-lg cursor-pointer hover:bg-[var(--surface-secondary)]"
                        style={{ color: 'var(--text-secondary)' }}
                        aria-label={`Edit ${col.name}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteCollection(col);
                        }}
                        className="p-1.5 rounded-lg cursor-pointer hover:bg-[var(--danger-soft)]"
                        style={{ color: 'var(--text-muted)' }}
                        aria-label={`Delete ${col.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div>
                    <h3
                      className="text-[15.5px] font-semibold leading-snug"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {col.name}
                    </h3>
                    {col.description && (
                      <p
                        className="text-[13px] mt-1 line-clamp-2 leading-relaxed"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {col.description}
                      </p>
                    )}
                  </div>
                </div>
                <div
                  className="pt-3 border-t flex items-center justify-between text-[12px]"
                  style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
                >
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: col.color }}
                    />
                    {count} {count === 1 ? 'resource' : 'resources'}
                  </span>
                  <span style={{ color: 'var(--accent-text)' }}>Open →</span>
                </div>
              </article>
            );
          })}

          {/* Unassigned virtual card */}
          {unassignedCount > 0 && (
            <article
              onClick={() => onOpenCollection('unassigned')}
              className="vault-card rounded-2xl p-5 cursor-pointer flex flex-col justify-between gap-4 border-dashed"
            >
              <div className="space-y-2.5">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--surface-secondary)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <Inbox className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-[15.5px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Unassigned
                  </h3>
                  <p className="text-[13px] mt-1" style={{ color: 'var(--text-secondary)' }}>
                    Resources not yet placed into a collection.
                  </p>
                </div>
              </div>
              <div
                className="pt-3 border-t flex items-center justify-between text-[12px]"
                style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
              >
                <span className="font-medium">
                  {unassignedCount} {unassignedCount === 1 ? 'resource' : 'resources'}
                </span>
                <span style={{ color: 'var(--accent-text)' }}>Open →</span>
              </div>
            </article>
          )}
        </div>
      )}
    </div>
  );
}
