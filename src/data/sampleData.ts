import type { Collection, Resource } from '../types/vault';

export function createSampleLibrary(): { collections: Collection[]; resources: Resource[] } {
  const now = Date.now();
  const daysAgo = (days: number) => new Date(now - days * 86400 * 1000).toISOString();

  const collections: Collection[] = [
    {
      id: 'col_sample_frontend',
      name: 'Frontend Craft',
      description: 'Design references, TypeScript helpers, and UI engineering docs.',
      color: '#527DA8',
      createdAt: daysAgo(12),
    },
    {
      id: 'col_sample_ai',
      name: 'AI Workflows',
      description: 'Reusable system prompts, code review templates, and research notes.',
      color: '#4D7F6B',
      createdAt: daysAgo(9),
    },
    {
      id: 'col_sample_backend',
      name: 'Systems & SQL',
      description: 'Database queries, shell scripts, and performance snippets.',
      color: '#5A6794',
      createdAt: daysAgo(5),
    },
  ];

  const resources: Resource[] = [
    {
      id: 'res_sample_1',
      title: 'MDN Web Docs — IndexedDB API',
      type: 'website',
      url: 'https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API',
      description: 'Comprehensive guide to transactional client-side storage for offline-first web applications.',
      content: '',
      tags: ['indexeddb', 'storage', 'web-api', 'docs'],
      collectionId: 'col_sample_frontend',
      isFavorite: true,
      createdAt: daysAgo(1),
      updatedAt: daysAgo(1),
      lastAccessedAt: daysAgo(0.1),
    },
    {
      id: 'res_sample_2',
      title: 'lucide-icons/lucide',
      type: 'github',
      url: 'https://github.com/lucide-icons/lucide',
      description: 'Beautiful, consistent open-source icon toolkit with tree-shakeable React components.',
      content: '',
      tags: ['icons', 'react', 'open-source', 'ui'],
      collectionId: 'col_sample_frontend',
      isFavorite: true,
      createdAt: daysAgo(2),
      updatedAt: daysAgo(2),
      lastAccessedAt: daysAgo(0.5),
    },
    {
      id: 'res_sample_3',
      title: 'Debounced Async Search Hook',
      type: 'code',
      description: 'Minimal React hook to debounce fast user input without external utility libraries.',
      language: 'typescript',
      content: `import { useEffect, useState } from 'react';

export function useDebouncedValue<T>(value: T, delayMs = 180): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}`,
      tags: ['react', 'typescript', 'hooks', 'performance'],
      collectionId: 'col_sample_frontend',
      isFavorite: true,
      createdAt: daysAgo(3),
      updatedAt: daysAgo(3),
      lastAccessedAt: daysAgo(0.2),
    },
    {
      id: 'res_sample_4',
      title: 'PostgreSQL Top Slow Queries',
      type: 'code',
      description: 'Inspect highest average execution queries using pg_stat_statements.',
      language: 'sql',
      content: `SELECT
  calls,
  round(mean_exec_time::numeric, 2) AS avg_ms,
  round(total_exec_time::numeric, 2) AS total_ms,
  left(query, 120) AS query_preview
FROM pg_stat_statements
ORDER BY total_exec_time DESC
LIMIT 15;`,
      tags: ['sql', 'postgres', 'debugging'],
      collectionId: 'col_sample_backend',
      isFavorite: false,
      createdAt: daysAgo(4),
      updatedAt: daysAgo(4),
    },
    {
      id: 'res_sample_5',
      title: 'Senior Architecture Review Prompt',
      type: 'prompt',
      description: 'Structured prompt for auditing tradeoffs, data flow, and failure modes before writing code.',
      content: `Act as a principal software architect reviewing the design below.

Evaluate it across:
1. Data integrity & edge cases
2. Security & trust boundaries
3. Operational simplicity & failure modes
4. Maintainability over 12 months

Be direct. List the top 3 concrete risks first, followed by minimal changes that mitigate them without over-engineering.`,
      tags: ['architecture', 'review', 'prompt-engineering'],
      collectionId: 'col_sample_ai',
      isFavorite: true,
      createdAt: daysAgo(5),
      updatedAt: daysAgo(5),
    },
    {
      id: 'res_sample_6',
      title: 'Python Safe JSON Atomic Write',
      type: 'code',
      description: 'Write JSON files atomically using a temporary file and os.replace to prevent corruption.',
      language: 'python',
      content: `import json
import os
from pathlib import Path
from tempfile import NamedTemporaryFile

def write_json_atomic(path: Path, payload: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile("w", dir=path.parent, delete=False, encoding="utf-8") as tmp:
        json.dump(payload, tmp, indent=2)
        tmp.flush()
        os.fsync(tmp.fileno())
        temp_name = tmp.name
    os.replace(temp_name, path)`,
      tags: ['python', 'io', 'reliability'],
      collectionId: 'col_sample_backend',
      isFavorite: false,
      createdAt: daysAgo(6),
      updatedAt: daysAgo(6),
    },
    {
      id: 'res_sample_7',
      title: 'Design Principle — Quiet Interfaces',
      type: 'text',
      description: 'Excerpt to revisit when UI layouts start feeling noisy.',
      content: 'Good software recedes behind the user’s thought. When every border, icon, and transition earns its place, the library feels calm even when holding thousands of ideas.',
      tags: ['design', 'quote', 'minimalism'],
      collectionId: 'col_sample_frontend',
      isFavorite: false,
      createdAt: daysAgo(7),
      updatedAt: daysAgo(7),
    },
    {
      id: 'res_sample_8',
      title: 'Local-First Backup Checklist',
      type: 'note',
      description: 'Monthly habit to keep personal knowledge portable and recoverable.',
      content: `Monthly Vault Hygiene:
- Export a dated JSON snapshot from Settings → Data Control.
- Verify the exported file opens cleanly and contains expected collections.
- Archive old unused links into a dedicated collection or remove duplicates.
- Store a copy in an encrypted personal drive or local external disk.`,
      tags: ['backup', 'workflow', 'privacy'],
      collectionId: 'col_sample_ai',
      isFavorite: false,
      createdAt: daysAgo(8),
      updatedAt: daysAgo(8),
    },
  ];

  return { collections, resources };
}
