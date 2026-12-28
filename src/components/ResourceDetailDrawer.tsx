import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  Folder,
  Pencil,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { Collection, Resource } from '../types/vault';
import { formatFullDate } from '../utils/format';
import { getSafeExternalHref } from '../utils/validation';
import { copyToClipboard } from '../utils/clipboard';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { CodeBlock } from './CodeBlock';
import { TypeBadge } from './ResourceMeta';

interface ResourceDetailDrawerProps {
  resource: Resource | null;
  collection?: Collection;
  suspendEscape?: boolean;
  onClose: () => void;
  onToggleFavorite: (id: string) => void;
  onEdit: (resource: Resource) => void;
  onDelete: (resource: Resource) => void;
  onSelectTag: (tag: string) => void;
  onSelectCollection: (collectionId: string) => void;
  onNotify: (message: string, variant?: 'success' | 'error' | 'info') => void;
}

export function ResourceDetailDrawer({
  resource,
  collection,
  suspendEscape = false,
  onClose,
  onToggleFavorite,
  onEdit,
  onDelete,
  onSelectTag,
  onSelectCollection,
  onNotify,
}: ResourceDetailDrawerProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copiedField, setCopiedField] = useState<'url' | 'content' | null>(null);
  const drawerRef = useRef<HTMLElement>(null);
  useDialogFocus(Boolean(resource), drawerRef, suspendEscape);

  useEffect(() => {
    setConfirmDelete(false);
    setCopiedField(null);
  }, [resource?.id]);

  useEffect(() => {
    if (!resource || suspendEscape) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [resource, suspendEscape, onClose]);

  const safeHref = getSafeExternalHref(resource?.url);

  const handleCopy = async (text: string, field: 'url' | 'content', label: string) => {
    const res = await copyToClipboard(text);
    if (res.ok) {
      setCopiedField(field);
      onNotify(`${label} copied to clipboard.`, 'success');
      window.setTimeout(() => setCopiedField(null), 1800);
    } else {
      onNotify(res.error ?? 'Failed to copy.', 'error');
    }
  };

  return (
    <AnimatePresence>
      {resource && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-drawer-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 bg-black/30 backdrop-blur-[1.5px]"
            onClick={onClose}
          />
          <motion.aside
            ref={drawerRef}
            tabIndex={-1}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-xl h-full flex flex-col vault-modal-shadow border-l"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
            }}
          >
            {/* Top Bar */}
            <div
              className="flex items-center justify-between gap-3 px-5 py-3.5 border-b shrink-0"
              style={{ borderColor: 'var(--border)' }}
            >
              <TypeBadge type={resource.type} />
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onToggleFavorite(resource.id)}
                  className="p-2 rounded-lg cursor-pointer hover:bg-[var(--surface-secondary)]"
                  style={{ color: resource.isFavorite ? 'var(--accent-text)' : 'var(--text-secondary)' }}
                  aria-label={resource.isFavorite ? 'Remove favorite' : 'Favorite'}
                  title={resource.isFavorite ? 'Remove favorite' : 'Add to favorites'}
                >
                  <Star className={`w-4 h-4 ${resource.isFavorite ? 'fill-current' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => onEdit(resource)}
                  className="p-2 rounded-lg cursor-pointer hover:bg-[var(--surface-secondary)]"
                  style={{ color: 'var(--text-secondary)' }}
                  aria-label="Edit resource"
                  title="Edit resource"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete((v) => !v)}
                  className="p-2 rounded-lg cursor-pointer hover:bg-[var(--danger-soft)]"
                  style={{ color: confirmDelete ? 'var(--danger-text)' : 'var(--text-secondary)' }}
                  aria-label="Delete resource"
                  title="Delete resource"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <div className="w-px h-5 mx-1" style={{ backgroundColor: 'var(--border)' }} />
                <button
                  type="button"
                  onClick={onClose}
                  className="p-2 rounded-lg cursor-pointer hover:bg-[var(--surface-secondary)]"
                  style={{ color: 'var(--text-secondary)' }}
                  aria-label="Close detail view"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Delete confirm banner */}
            {confirmDelete && (
              <div
                className="flex items-center justify-between gap-3 px-5 py-3 border-b shrink-0"
                style={{
                  backgroundColor: 'var(--danger-soft)',
                  borderColor: 'var(--border)',
                }}
              >
                <span className="text-[13px] font-medium" style={{ color: 'var(--danger-text)' }}>
                  Permanently delete this resource?
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-lg px-2.5 py-1 text-[12px] font-medium cursor-pointer border"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--border)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(resource);
                      onClose();
                    }}
                    className="btn-danger rounded-lg px-2.5 py-1 text-[12px] font-semibold cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            )}

            {/* Content */}
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
              <div>
                <h2
                  id="detail-drawer-title"
                  className="text-[20px] font-semibold tracking-tight leading-snug"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {resource.title}
                </h2>
                {resource.description && (
                  <p
                    className="mt-2 text-[14px] leading-relaxed"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {resource.description}
                  </p>
                )}
              </div>

              {/* Link section */}
              {safeHref && (
                <div
                  className="flex items-center gap-2 rounded-xl p-3 border"
                  style={{
                    backgroundColor: 'var(--surface-secondary)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <a
                    href={safeHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-w-0 text-[13px] font-medium truncate hover:underline"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    {safeHref}
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopy(safeHref, 'url', 'URL')}
                    className="p-1.5 rounded-lg cursor-pointer shrink-0 border"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--border)',
                      color: copiedField === 'url' ? 'var(--success)' : 'var(--text-secondary)',
                    }}
                    aria-label="Copy URL"
                  >
                    {copiedField === 'url' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <a
                    href={safeHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-primary inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[12px] font-medium shrink-0"
                  >
                    <span>Open</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}

              {/* Code or Text Content */}
              {resource.type === 'code' && resource.content && (
                <div className="space-y-2">
                  <span
                    className="block text-[12px] font-medium uppercase tracking-wider"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Snippet
                  </span>
                  <CodeBlock
                    code={resource.content}
                    language={resource.language}
                    onNotify={onNotify}
                  />
                </div>
              )}

              {resource.type !== 'code' && resource.content && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span
                      className="text-[12px] font-medium uppercase tracking-wider"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {resource.type === 'prompt'
                        ? 'Prompt Template'
                        : resource.type === 'note'
                          ? 'Note'
                          : 'Saved Text'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(
                          resource.content,
                          'content',
                          resource.type === 'prompt' ? 'Prompt' : 'Content',
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[12px] font-medium cursor-pointer border"
                      style={{
                        borderColor: 'var(--border)',
                        backgroundColor: 'var(--surface-secondary)',
                        color: copiedField === 'content' ? 'var(--success)' : 'var(--text-primary)',
                      }}
                    >
                      {copiedField === 'content' ? (
                        <>
                          <Check className="w-3 h-3" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                  <div
                    className={`rounded-xl p-4 border whitespace-pre-wrap break-words leading-relaxed ${
                      resource.type === 'prompt'
                        ? 'font-mono-code text-[13px]'
                        : 'text-[14px]'
                    }`}
                    style={{
                      backgroundColor: 'var(--surface-secondary)',
                      borderColor: 'var(--border)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {resource.content}
                  </div>
                </div>
              )}

              {/* Metadata */}
              <div
                className="rounded-xl border divide-y text-[13px]"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="flex items-center justify-between px-4 py-3 gap-3">
                  <span className="inline-flex items-center gap-2" style={{ color: 'var(--text-secondary)' }}>
                    <Folder className="w-4 h-4" />
                    Collection
                  </span>
                  {collection ? (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCollection(collection.id);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 font-medium cursor-pointer hover:underline"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: collection.color }}
                      />
                      {collection.name}
                    </button>
                  ) : (
                    <span style={{ color: 'var(--text-muted)' }}>Unassigned</span>
                  )}
                </div>

                <div className="flex items-center justify-between px-4 py-3 gap-3">
                  <span className="inline-flex items-center gap-2" style={{ color: 'var(--text-secondary)' }}>
                    <Clock className="w-4 h-4" />
                    Saved
                  </span>
                  <span style={{ color: 'var(--text-primary)' }}>
                    {formatFullDate(resource.createdAt)}
                  </span>
                </div>

                <div className="flex items-center justify-between px-4 py-3 gap-3">
                  <span style={{ color: 'var(--text-secondary)' }}>Last updated</span>
                  <span style={{ color: 'var(--text-primary)' }}>
                    {formatFullDate(resource.updatedAt)}
                  </span>
                </div>
              </div>

              {/* Tags */}
              {resource.tags.length > 0 && (
                <div className="space-y-2">
                  <span
                    className="block text-[12px] font-medium uppercase tracking-wider"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Tags
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {resource.tags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          onSelectTag(tag);
                          onClose();
                        }}
                        className="rounded-lg px-2.5 py-1 text-[12px] font-medium cursor-pointer border hover:opacity-85"
                        style={{
                          backgroundColor: 'var(--surface-secondary)',
                          borderColor: 'var(--border)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        #{tag}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
