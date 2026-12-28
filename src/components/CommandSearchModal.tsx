import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Search, Star, X } from 'lucide-react';
import { RESOURCE_TYPES, type Collection, type Resource, type ResourceType } from '../types/vault';
import { querySearchIndex, type SearchIndexEntry } from '../utils/search';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { ResourceTypeIcon } from './ResourceMeta';

interface CommandSearchModalProps {
  open: boolean;
  onClose: () => void;
  searchIndex: SearchIndexEntry[];
  collectionsById: Map<string, Collection>;
  onSelectResource: (resource: Resource) => void;
  onQuickCapture: () => void;
}

export function CommandSearchModal({
  open,
  onClose,
  searchIndex,
  collectionsById,
  onSelectResource,
  onQuickCapture,
}: CommandSearchModalProps) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<ResourceType | 'all'>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(open, dialogRef);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setTypeFilter('all');
    setActiveIndex(0);
    window.setTimeout(() => inputRef.current?.focus(), 40);
  }, [open]);

  const results = useMemo(() => {
    return querySearchIndex(searchIndex, {
      query,
      types: typeFilter === 'all' ? undefined : [typeFilter],
      sortOrder: 'newest',
    }).slice(0, 24);
  }, [searchIndex, query, typeFilter]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, typeFilter]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (results.length > 0 ? (i + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => (results.length > 0 ? (i - 1 + results.length) % results.length : 0));
      } else if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault();
        onSelectResource(results[activeIndex]);
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, results, activeIndex, onSelectResource, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-3 sm:px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Global Vault Search"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 bg-black/35 backdrop-blur-[2px]"
            onClick={onClose}
          />
          <motion.div
            ref={dialogRef}
            tabIndex={-1}
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="relative z-10 w-full max-w-xl rounded-2xl vault-modal-shadow overflow-hidden"
            style={{
              backgroundColor: 'var(--surface)',
              border: '1px solid var(--border-strong)',
            }}
          >
            {/* Search input */}
            <div
              className="flex items-center gap-3 px-4 py-3.5 border-b"
              style={{ borderColor: 'var(--border)' }}
            >
              <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search titles, URLs, tags, notes, prompts, code..."
                className="flex-1 bg-transparent text-[15px] outline-none"
                style={{ color: 'var(--text-primary)' }}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="p-1 rounded-md cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <kbd
                className="hidden sm:inline-block rounded-md px-1.5 py-0.5 text-[11px] border"
                style={{
                  borderColor: 'var(--border)',
                  color: 'var(--text-muted)',
                  backgroundColor: 'var(--surface-secondary)',
                }}
              >
                Esc
              </kbd>
            </div>

            {/* Type filter row */}
            <div
              className="flex items-center gap-1.5 px-4 py-2.5 overflow-x-auto border-b"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
            >
              <button
                type="button"
                onClick={() => setTypeFilter('all')}
                className="rounded-lg px-2.5 py-1 text-[12px] font-medium cursor-pointer shrink-0"
                style={{
                  backgroundColor: typeFilter === 'all' ? 'var(--accent-soft)' : 'transparent',
                  color: typeFilter === 'all' ? 'var(--accent-text)' : 'var(--text-secondary)',
                }}
              >
                All
              </button>
              {RESOURCE_TYPES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setTypeFilter(t.value)}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[12px] font-medium cursor-pointer shrink-0"
                  style={{
                    backgroundColor: typeFilter === t.value ? 'var(--accent-soft)' : 'transparent',
                    color: typeFilter === t.value ? 'var(--accent-text)' : 'var(--text-secondary)',
                  }}
                >
                  <ResourceTypeIcon type={t.value} className="w-3 h-3" />
                  {t.label}
                </button>
              ))}
            </div>

            {/* Results */}
            <div className="max-h-[50vh] overflow-y-auto p-2">
              {results.length === 0 ? (
                <div className="py-10 px-4 text-center space-y-2">
                  <p className="text-[14px] font-medium" style={{ color: 'var(--text-primary)' }}>
                    {query ? `No matches for “${query}”` : 'Your vault is empty'}
                  </p>
                  <p className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>
                    {query
                      ? 'Try another keyword, tag, or clear the type filter.'
                      : 'Capture a website, repo, code snippet, prompt, or note to search instantly.'}
                  </p>
                  {!query && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onQuickCapture();
                      }}
                      className="btn-primary mt-2 inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[13px] font-medium cursor-pointer"
                    >
                      Quick Capture
                    </button>
                  )}
                </div>
              ) : (
                results.map((item, idx) => {
                  const active = idx === activeIndex;
                  const col = item.collectionId ? collectionsById.get(item.collectionId) : undefined;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        onSelectResource(item);
                        onClose();
                      }}
                      className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--surface-secondary)' : 'transparent',
                      }}
                    >
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: active ? 'var(--accent-soft)' : 'var(--surface-secondary)',
                          color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
                        }}
                      >
                        <ResourceTypeIcon type={item.type} className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="text-[13.5px] font-medium truncate"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {item.title}
                          </span>
                          {item.isFavorite && (
                            <Star
                              className="w-3 h-3 shrink-0 fill-current"
                              style={{ color: 'var(--accent-text)' }}
                            />
                          )}
                        </div>
                        <div
                          className="flex items-center gap-2 text-[12px] truncate"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          <span className="truncate">
                            {item.description || item.url || item.content.split('\n')[0] || item.type}
                          </span>
                          {col && (
                            <span className="shrink-0 inline-flex items-center gap-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: col.color }} />
                              {col.name}
                            </span>
                          )}
                        </div>
                      </div>
                      <ArrowRight
                        className="w-3.5 h-3.5 shrink-0 transition-opacity"
                        style={{
                          color: 'var(--text-muted)',
                          opacity: active ? 1 : 0,
                        }}
                      />
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
