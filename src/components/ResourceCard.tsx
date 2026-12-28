import { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Pencil,
  Star,
  Trash2,
} from 'lucide-react';
import type { Collection, Resource, ViewMode } from '../types/vault';
import { formatRelativeDate } from '../utils/format';
import { getHostnameLabel, getSafeExternalHref } from '../utils/validation';
import { copyToClipboard } from '../utils/clipboard';
import { getLanguageLabel } from '../utils/highlight';
import { CodeBlock } from './CodeBlock';
import { TypeBadge } from './ResourceMeta';

interface ResourceCardProps {
  resource: Resource;
  collection?: Collection;
  viewMode: ViewMode;
  showCodePreview?: boolean;
  onOpen: (resource: Resource) => void;
  onToggleFavorite: (id: string) => void;
  onEdit: (resource: Resource) => void;
  onDelete: (resource: Resource) => void;
  onSelectTag?: (tag: string) => void;
  onNotify?: (message: string, variant?: 'success' | 'error' | 'info') => void;
}

export function ResourceCard({
  resource,
  collection,
  viewMode,
  showCodePreview = false,
  onOpen,
  onToggleFavorite,
  onEdit,
  onDelete,
  onSelectTag,
  onNotify,
}: ResourceCardProps) {
  const [copiedQuick, setCopiedQuick] = useState(false);
  const safeHref = getSafeExternalHref(resource.url);
  const hostname = getHostnameLabel(resource.url);

  const handleQuickCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const text = resource.content || resource.url || '';
    if (!text) return;
    const res = await copyToClipboard(text);
    if (res.ok) {
      setCopiedQuick(true);
      onNotify?.(
        resource.type === 'code'
          ? 'Code copied to clipboard.'
          : resource.type === 'prompt'
            ? 'Prompt copied to clipboard.'
            : 'Copied to clipboard.',
        'success',
      );
      window.setTimeout(() => setCopiedQuick(false), 1600);
    } else {
      onNotify?.(res.error ?? 'Copy failed.', 'error');
    }
  };

  if (viewMode === 'list') {
    return (
      <article
        onClick={() => onOpen(resource)}
        className="vault-card group flex flex-col sm:flex-row sm:items-center gap-3 rounded-xl px-4 py-3.5 cursor-pointer"
      >
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <TypeBadge type={resource.type} />
            {resource.type === 'code' && resource.language && (
              <span
                className="font-mono-code rounded-md px-1.5 py-0.5 text-[11px] font-medium"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent-text)',
                }}
              >
                {getLanguageLabel(resource.language)}
              </span>
            )}
            {collection && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: collection.color }}
                />
                {collection.name}
              </span>
            )}
            {hostname && (
              <span className="text-[11px] truncate max-w-[180px]" style={{ color: 'var(--text-muted)' }}>
                {hostname}
              </span>
            )}
          </div>

          <h3
            className="text-[14px] font-semibold truncate leading-snug"
            style={{ color: 'var(--text-primary)' }}
          >
            {resource.title}
          </h3>

          {(resource.description || resource.content) && (
            <p className="text-[13px] truncate" style={{ color: 'var(--text-secondary)' }}>
              {resource.description || resource.content.split('\n')[0]}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
          {resource.tags.length > 0 && (
            <div className="hidden md:flex items-center gap-1">
              {resource.tags.slice(0, 2).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectTag?.(tag);
                  }}
                  className="rounded-md px-1.5 py-0.5 text-[11px] cursor-pointer hover:opacity-80"
                  style={{
                    backgroundColor: 'var(--surface-secondary)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  #{tag}
                </button>
              ))}
              {resource.tags.length > 2 && (
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  +{resource.tags.length - 2}
                </span>
              )}
            </div>
          )}

          <span className="text-[11px] whitespace-nowrap mr-1" style={{ color: 'var(--text-muted)' }}>
            {formatRelativeDate(resource.createdAt)}
          </span>

          <div className="flex items-center gap-0.5">
            {(resource.type === 'code' || resource.type === 'prompt') && resource.content && (
              <button
                type="button"
                onClick={handleQuickCopy}
                className="p-1.5 rounded-lg cursor-pointer hover:bg-[var(--surface-secondary)]"
                style={{ color: copiedQuick ? 'var(--success)' : 'var(--text-secondary)' }}
                title="Copy content"
                aria-label="Copy content"
              >
                {copiedQuick ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            )}
            {safeHref && (
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="p-1.5 rounded-lg hover:bg-[var(--surface-secondary)]"
                style={{ color: 'var(--text-secondary)' }}
                title="Open external link"
                aria-label="Open external link"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(resource.id);
              }}
              className="p-1.5 rounded-lg cursor-pointer hover:bg-[var(--surface-secondary)]"
              style={{ color: resource.isFavorite ? 'var(--accent-text)' : 'var(--text-muted)' }}
              title={resource.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
              aria-label={resource.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            >
              <Star className={`w-3.5 h-3.5 ${resource.isFavorite ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEdit(resource);
              }}
              className="p-1.5 rounded-lg cursor-pointer hover:bg-[var(--surface-secondary)]"
              style={{ color: 'var(--text-secondary)' }}
              title="Edit resource"
              aria-label="Edit resource"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(resource);
              }}
              className="p-1.5 rounded-lg cursor-pointer hover:bg-[var(--danger-soft)]"
              style={{ color: 'var(--text-muted)' }}
              title="Delete resource"
              aria-label="Delete resource"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      onClick={() => onOpen(resource)}
      className="vault-card group flex flex-col justify-between rounded-2xl p-4 sm:p-[18px] cursor-pointer h-full min-w-0 overflow-hidden"
    >
      <div className="space-y-2.5 min-w-0">
        {/* Header row */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <TypeBadge type={resource.type} />
            {resource.type === 'code' && resource.language && !showCodePreview && (
              <span
                className="font-mono-code rounded-md px-1.5 py-0.5 text-[11px] font-medium"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent-text)',
                }}
              >
                {getLanguageLabel(resource.language)}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(resource.id);
            }}
            className="p-1 -m-1 rounded-lg cursor-pointer hover:bg-[var(--surface-secondary)] shrink-0"
            style={{ color: resource.isFavorite ? 'var(--accent-text)' : 'var(--text-muted)' }}
            aria-label={resource.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            title={resource.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          >
            <Star className={`w-4 h-4 ${resource.isFavorite ? 'fill-current' : ''}`} />
          </button>
        </div>

        {/* Title & host */}
        <div className="min-w-0">
          <h3
            className="text-[15px] font-semibold leading-snug line-clamp-2 tracking-[-0.01em]"
            style={{ color: 'var(--text-primary)' }}
          >
            {resource.title}
          </h3>
          {hostname && (
            <p className="text-[12px] mt-0.5 truncate" style={{ color: 'var(--accent-text)' }}>
              {hostname}
            </p>
          )}
        </div>

        {/* Description */}
        {resource.description && (
          <p
            className="text-[13px] leading-relaxed line-clamp-2"
            style={{ color: 'var(--text-secondary)' }}
          >
            {resource.description}
          </p>
        )}

        {/* Code snippet preview */}
        {resource.type === 'code' && resource.content && (
          showCodePreview ? (
            <CodeBlock
              code={resource.content}
              language={resource.language}
              compact
              onNotify={onNotify}
            />
          ) : (
            <pre
              className="font-mono-code rounded-lg px-3 py-2 text-[11.5px] leading-relaxed overflow-hidden line-clamp-3 m-0 border"
              style={{
                backgroundColor: 'var(--code-bg)',
                borderColor: 'var(--border)',
                color: 'var(--code-text)',
              }}
            >
              {resource.content}
            </pre>
          )
        )}

        {/* Prompt / text / note preview */}
        {(resource.type === 'prompt' || resource.type === 'text' || resource.type === 'note') &&
          resource.content && (
            <p
              className={`text-[12.5px] leading-relaxed rounded-lg px-3 py-2 line-clamp-3 border ${
                resource.type === 'prompt' ? 'font-mono-code text-[11.5px]' : ''
              }`}
              style={{
                backgroundColor: 'var(--surface-secondary)',
                borderColor: 'var(--border)',
                color: 'var(--text-secondary)',
              }}
            >
              {resource.content}
            </p>
          )}
      </div>

      {/* Footer */}
      <div className="pt-3.5 mt-3.5 border-t space-y-2.5" style={{ borderColor: 'var(--border)' }}>
        {(resource.tags.length > 0 || collection) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {collection && (
              <span
                className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium"
                style={{
                  backgroundColor: 'var(--surface-secondary)',
                  color: 'var(--text-primary)',
                }}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: collection.color }}
                />
                {collection.name}
              </span>
            )}
            {resource.tags.slice(0, 3).map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectTag?.(tag);
                }}
                className="rounded-md px-1.5 py-0.5 text-[11px] cursor-pointer hover:opacity-80"
                style={{
                  backgroundColor: 'var(--surface-secondary)',
                  color: 'var(--text-secondary)',
                }}
              >
                #{tag}
              </button>
            ))}
            {resource.tags.length > 3 && (
              <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                +{resource.tags.length - 3}
              </span>
            )}
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {formatRelativeDate(resource.createdAt)}
          </span>
          <div className="flex items-center gap-0.5">
            {(resource.type === 'code' || resource.type === 'prompt' || resource.type === 'text') &&
              resource.content &&
              !showCodePreview && (
                <button
                  type="button"
                  onClick={handleQuickCopy}
                  className="p-1.5 rounded-lg cursor-pointer hover:bg-[var(--surface-secondary)]"
                  style={{ color: copiedQuick ? 'var(--success)' : 'var(--text-secondary)' }}
                  title="Copy content"
                  aria-label="Copy content"
                >
                  {copiedQuick ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            {safeHref && (
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="p-1.5 rounded-lg hover:bg-[var(--surface-secondary)]"
                style={{ color: 'var(--text-secondary)' }}
                title="Open external link"
                aria-label="Open external link"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEdit(resource);
              }}
              className="p-1.5 rounded-lg cursor-pointer hover:bg-[var(--surface-secondary)]"
              style={{ color: 'var(--text-secondary)' }}
              title="Edit"
              aria-label="Edit resource"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(resource);
              }}
              className="p-1.5 rounded-lg cursor-pointer hover:bg-[var(--danger-soft)]"
              style={{ color: 'var(--text-muted)' }}
              title="Delete"
              aria-label="Delete resource"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
