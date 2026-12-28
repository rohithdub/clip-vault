import {
  Code2,
  FileText,
  GitBranch,
  Globe,
  Sparkles,
  StickyNote,
} from 'lucide-react';
import type { ResourceType } from '../types/vault';

export function VaultLogo({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="32" height="32" rx="8" fill="var(--accent)" />
      <path
        d="M9.5 9.5A2 2 0 0 1 11.5 7.5h9a2 2 0 0 1 2 2v14.1a.6.6 0 0 1-.94.49L16 20.1l-5.56 3.99A.6.6 0 0 1 9.5 23.6V9.5Z"
        fill="var(--surface)"
      />
      <rect x="13" y="11" width="6" height="1.8" rx="0.9" fill="var(--accent)" />
      <rect x="13" y="14.5" width="4" height="1.8" rx="0.9" fill="var(--accent)" fillOpacity="0.6" />
    </svg>
  );
}

export function ResourceTypeIcon({
  type,
  className = 'w-4 h-4',
}: {
  type: ResourceType;
  className?: string;
}) {
  switch (type) {
    case 'website':
      return <Globe className={className} />;
    case 'github':
      return <GitBranch className={className} />;
    case 'code':
      return <Code2 className={className} />;
    case 'prompt':
      return <Sparkles className={className} />;
    case 'text':
      return <FileText className={className} />;
    case 'note':
      return <StickyNote className={className} />;
  }
}

export function getResourceTypeLabel(type: ResourceType): string {
  switch (type) {
    case 'website':
      return 'Website';
    case 'github':
      return 'GitHub';
    case 'code':
      return 'Code';
    case 'prompt':
      return 'Prompt';
    case 'text':
      return 'Text';
    case 'note':
      return 'Note';
  }
}

export function TypeBadge({ type }: { type: ResourceType }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium"
      style={{
        backgroundColor: 'var(--surface-secondary)',
        color: 'var(--text-secondary)',
      }}
    >
      <ResourceTypeIcon type={type} className="w-3 h-3 shrink-0" />
      <span>{getResourceTypeLabel(type)}</span>
    </span>
  );
}
