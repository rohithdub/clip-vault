export type ResourceType =
  | 'website'
  | 'github'
  | 'code'
  | 'prompt'
  | 'text'
  | 'note';

export type CodeLanguage =
  | 'python'
  | 'javascript'
  | 'typescript'
  | 'c'
  | 'cpp'
  | 'html'
  | 'css'
  | 'java'
  | 'sql'
  | 'bash'
  | 'other';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ViewMode = 'grid' | 'list';
export type SortOrder = 'newest' | 'oldest';

export type NavSection =
  | 'overview'
  | 'all'
  | 'websites'
  | 'github'
  | 'code'
  | 'prompts'
  | 'notes'
  | 'collections'
  | 'favorites'
  | 'recent'
  | 'settings';

export interface Resource {
  id: string;
  title: string;
  type: ResourceType;
  url?: string;
  description: string;
  content: string;
  language?: CodeLanguage;
  tags: string[];
  collectionId: string | null;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
  lastAccessedAt?: string;
}

export interface ResourceInput {
  id?: string;
  title: string;
  type: ResourceType;
  url?: string;
  description: string;
  content: string;
  language?: CodeLanguage;
  tags: string[];
  collectionId: string | null;
  isFavorite: boolean;
}

export interface Collection {
  id: string;
  name: string;
  description: string;
  color: string;
  createdAt: string;
}

export interface CollectionInput {
  id?: string;
  name: string;
  description: string;
  color: string;
}

export interface Settings {
  theme: ThemeMode;
  defaultView: ViewMode;
  sortOrder: SortOrder;
}

export interface VaultExportPayload {
  app: 'CLIPVAULT';
  schemaVersion: 1;
  exportedAt: string;
  resources: Resource[];
  collections: Collection[];
  settings: Settings;
}

export interface ImportValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  payload?: VaultExportPayload;
  duplicateResourceCount: number;
  duplicateCollectionCount: number;
}

export interface StorageStatus {
  available: boolean;
  mode: 'indexeddb' | 'memory';
  error?: string;
}

export const RESOURCE_TYPES: readonly {
  value: ResourceType;
  label: string;
  pluralLabel: string;
  shortDesc: string;
}[] = [
  { value: 'website', label: 'Website', pluralLabel: 'Websites', shortDesc: 'Articles, docs, tools, references' },
  { value: 'github', label: 'GitHub', pluralLabel: 'GitHub', shortDesc: 'Repositories, packages, templates' },
  { value: 'code', label: 'Code', pluralLabel: 'Code Snippets', shortDesc: 'Reusable snippets & commands' },
  { value: 'prompt', label: 'Prompt', pluralLabel: 'Prompts', shortDesc: 'AI workflows & prompt templates' },
  { value: 'text', label: 'Text', pluralLabel: 'Text Clips', shortDesc: 'Quotes, excerpts, copied text' },
  { value: 'note', label: 'Note', pluralLabel: 'Notes', shortDesc: 'Personal notes & research summaries' },
] as const;

export const CODE_LANGUAGES: readonly { value: CodeLanguage; label: string }[] = [
  { value: 'python', label: 'Python' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'c', label: 'C' },
  { value: 'cpp', label: 'C++' },
  { value: 'html', label: 'HTML' },
  { value: 'css', label: 'CSS' },
  { value: 'java', label: 'Java' },
  { value: 'sql', label: 'SQL' },
  { value: 'bash', label: 'Bash' },
  { value: 'other', label: 'Other' },
] as const;

export const COLLECTION_COLORS: readonly { name: string; hex: string }[] = [
  { name: 'Slate Blue', hex: '#527DA8' },
  { name: 'Steel', hex: '#5C738A' },
  { name: 'Sage', hex: '#4D7F6B' },
  { name: 'Indigo', hex: '#5A6794' },
  { name: 'Teal', hex: '#3E7A85' },
  { name: 'Amber', hex: '#9E7340' },
  { name: 'Rosewood', hex: '#965A64' },
  { name: 'Graphite', hex: '#666E7A' },
] as const;

export const DEFAULT_SETTINGS: Settings = {
  theme: 'light',
  defaultView: 'grid',
  sortOrder: 'newest',
};
