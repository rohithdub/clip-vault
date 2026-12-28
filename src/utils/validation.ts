import {
  CODE_LANGUAGES,
  DEFAULT_SETTINGS,
  RESOURCE_TYPES,
  type CodeLanguage,
  type Collection,
  type ImportValidationResult,
  type Resource,
  type ResourceInput,
  type ResourceType,
  type Settings,
  type SortOrder,
  type ThemeMode,
  type VaultExportPayload,
  type ViewMode,
} from '../types/vault';

const VALID_TYPES = new Set<string>(RESOURCE_TYPES.map((t) => t.value));
const VALID_LANGS = new Set<string>(CODE_LANGUAGES.map((l) => l.value));
const VALID_THEMES = new Set<string>(['light', 'dark', 'system']);
const VALID_VIEWS = new Set<string>(['grid', 'list']);
const VALID_SORTS = new Set<string>(['newest', 'oldest']);
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

/** Documented import safety limits (AUD-04) */
export const MAX_IMPORT_FILE_BYTES = 25 * 1024 * 1024; // 25 MB raw file
export const MAX_IMPORT_RESOURCES = 25_000;
export const MAX_IMPORT_COLLECTIONS = 1_000;
export const MAX_IMPORT_DESCRIPTION_LENGTH = 5_000;
export const MAX_IMPORT_CONTENT_LENGTH = 500_000; // 500 KB per item

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export function isValidSafeUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(normalizeUrl(trimmed));
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    return Boolean(parsed.hostname && parsed.hostname.includes('.')) || parsed.hostname === 'localhost';
  } catch {
    return false;
  }
}

export function getSafeExternalHref(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(normalizeUrl(trimmed));
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function getHostnameLabel(raw?: string): string {
  const safe = getSafeExternalHref(raw);
  if (!safe) return '';
  try {
    return new URL(safe).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const tag of tags) {
    const cleaned = tag.trim().toLowerCase().replace(/^#+/, '').replace(/\s+/g, '-');
    if (!cleaned || cleaned.length > 40) continue;
    if (!seen.has(cleaned)) {
      seen.add(cleaned);
      result.push(cleaned);
    }
  }
  return result.slice(0, 20);
}

export function validateResourceInput(input: ResourceInput): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!input.title.trim()) {
    errors.title = 'Please enter a title.';
  } else if (input.title.trim().length > 180) {
    errors.title = 'Title must be 180 characters or fewer.';
  }

  if (!VALID_TYPES.has(input.type)) {
    errors.type = 'Please select a valid resource type.';
  }

  const trimmedUrl = (input.url ?? '').trim();
  if (input.type === 'website' || input.type === 'github') {
    if (!trimmedUrl) {
      errors.url =
        input.type === 'github'
          ? 'Please enter a GitHub repository URL.'
          : 'Please enter a website URL.';
    } else if (!isValidSafeUrl(trimmedUrl)) {
      errors.url = 'Enter a valid http:// or https:// URL (e.g., https://example.com).';
    } else if (input.type === 'github') {
      try {
        const parsed = new URL(normalizeUrl(trimmedUrl));
        const host = parsed.hostname.toLowerCase();
        if (host !== 'github.com' && !host.endsWith('.github.com')) {
          errors.url = 'GitHub resources should link to github.com.';
        }
      } catch {
        errors.url = 'Enter a valid GitHub URL.';
      }
    }
  } else if (trimmedUrl && !isValidSafeUrl(trimmedUrl)) {
    errors.url = 'Optional URL must use http:// or https://.';
  }

  if (input.type === 'code') {
    if (!input.content.trim()) {
      errors.content = 'Please paste or type your code snippet.';
    }
    if (!input.language || !VALID_LANGS.has(input.language)) {
      errors.language = 'Please select a programming language.';
    }
  }

  if ((input.type === 'prompt' || input.type === 'text' || input.type === 'note') && !input.content.trim() && !input.description.trim()) {
    errors.content = `Please add ${input.type} content or a description.`;
  }

  if (input.description.length > 1000) {
    errors.description = 'Description must be 1,000 characters or fewer.';
  }

  return errors;
}

export function validateCollectionInput(name: string, description: string, color: string): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!name.trim()) {
    errors.name = 'Collection name is required.';
  } else if (name.trim().length > 60) {
    errors.name = 'Collection name must be 60 characters or fewer.';
  }
  if (description.length > 300) {
    errors.description = 'Description must be 300 characters or fewer.';
  }
  if (!HEX_COLOR_RE.test(color)) {
    errors.color = 'Select a valid color.';
  }
  return errors;
}

function isIsoDateString(val: unknown): val is string {
  if (typeof val !== 'string' || !val) return false;
  const d = new Date(val);
  return !Number.isNaN(d.getTime());
}

export function buildExportPayload(
  resources: Resource[],
  collections: Collection[],
  settings: Settings,
): VaultExportPayload {
  return {
    app: 'CLIPVAULT',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    resources: resources.map((r) => ({ ...r, tags: [...r.tags] })),
    collections: collections.map((c) => ({ ...c })),
    settings: { ...settings },
  };
}

export function validateExportPayload(payload: VaultExportPayload): string[] {
  const errors: string[] = [];
  if (payload.app !== 'CLIPVAULT' || payload.schemaVersion !== 1) {
    errors.push('Invalid export envelope metadata.');
  }
  if (!Array.isArray(payload.resources)) {
    errors.push('Resources list is missing or invalid.');
  }
  if (!Array.isArray(payload.collections)) {
    errors.push('Collections list is missing or invalid.');
  }
  return errors;
}

export function parseAndValidateImport(
  rawJson: string,
  existingResources: Resource[],
  existingCollections: Collection[],
): ImportValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (rawJson.length > MAX_IMPORT_FILE_BYTES) {
    return {
      valid: false,
      errors: [
        `Backup file exceeds the maximum allowed size (${Math.round(MAX_IMPORT_FILE_BYTES / (1024 * 1024))} MB).`,
      ],
      warnings,
      duplicateResourceCount: 0,
      duplicateCollectionCount: 0,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      valid: false,
      errors: ['This file is not valid JSON. Please choose a valid CLIPVAULT backup file.'],
      warnings,
      duplicateResourceCount: 0,
      duplicateCollectionCount: 0,
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      valid: false,
      errors: ['Invalid backup format: expected a JSON object at the root.'],
      warnings,
      duplicateResourceCount: 0,
      duplicateCollectionCount: 0,
    };
  }

  const root = parsed as Record<string, unknown>;
  if (root.schemaVersion !== 1) {
    errors.push(
      root.schemaVersion === undefined
        ? 'Missing schemaVersion. Expected CLIPVAULT schema version 1.'
        : `Unsupported schema version (${String(root.schemaVersion)}). Only version 1 is supported.`,
    );
  }

  if (root.app !== undefined && root.app !== 'CLIPVAULT') {
    errors.push(`Unexpected application identifier "${String(root.app)}". Expected "CLIPVAULT".`);
  }

  if (!Array.isArray(root.resources)) {
    errors.push('Missing or invalid "resources" array.');
  } else if (root.resources.length > MAX_IMPORT_RESOURCES) {
    errors.push(
      `Backup contains ${root.resources.length} resources, exceeding the limit of ${MAX_IMPORT_RESOURCES.toLocaleString()}.`,
    );
  }
  if (!Array.isArray(root.collections)) {
    errors.push('Missing or invalid "collections" array.');
  } else if (root.collections.length > MAX_IMPORT_COLLECTIONS) {
    errors.push(
      `Backup contains ${root.collections.length} collections, exceeding the limit of ${MAX_IMPORT_COLLECTIONS.toLocaleString()}.`,
    );
  }

  if (errors.length > 0) {
    return {
      valid: false,
      errors,
      warnings,
      duplicateResourceCount: 0,
      duplicateCollectionCount: 0,
    };
  }

  const rawCollections = root.collections as unknown[];
  const collections: Collection[] = [];
  const seenCollectionIds = new Set<string>();
  const existingCollectionIds = new Set(existingCollections.map((c) => c.id.trim()));
  let duplicateCollectionCount = 0;

  rawCollections.forEach((item, idx) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      errors.push(`Collection at index ${idx} is not a valid object.`);
      return;
    }
    const c = item as Record<string, unknown>;
    const normalizedId = typeof c.id === 'string' ? c.id.trim() : '';
    if (!normalizedId) {
      errors.push(`Collection at index ${idx} is missing a valid id.`);
      return;
    }
    if (typeof c.name !== 'string' || !c.name.trim()) {
      errors.push(`Collection "${normalizedId}" is missing a valid name.`);
      return;
    }
    if (seenCollectionIds.has(normalizedId)) {
      errors.push(`Duplicate collection id "${normalizedId}" detected after normalizing whitespace.`);
      return;
    }
    seenCollectionIds.add(normalizedId);
    if (existingCollectionIds.has(normalizedId)) {
      duplicateCollectionCount += 1;
    }
    const color = typeof c.color === 'string' && HEX_COLOR_RE.test(c.color) ? c.color : '#527DA8';
    collections.push({
      id: normalizedId,
      name: c.name.trim().slice(0, 60),
      description: typeof c.description === 'string' ? c.description.slice(0, 300) : '',
      color,
      createdAt: isIsoDateString(c.createdAt) ? c.createdAt : new Date().toISOString(),
    });
  });

  const validImportedCollectionIds = new Set(collections.map((c) => c.id));
  const rawResources = root.resources as unknown[];
  const resources: Resource[] = [];
  const seenResourceIds = new Set<string>();
  const existingResourceIds = new Set(existingResources.map((r) => r.id.trim()));
  let duplicateResourceCount = 0;

  rawResources.forEach((item, idx) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      errors.push(`Resource at index ${idx} is not a valid object.`);
      return;
    }
    const r = item as Record<string, unknown>;
    const normalizedId = typeof r.id === 'string' ? r.id.trim() : '';
    if (!normalizedId) {
      errors.push(`Resource at index ${idx} is missing a valid id.`);
      return;
    }
    if (typeof r.title !== 'string' || !r.title.trim()) {
      errors.push(`Resource "${normalizedId}" is missing a valid title.`);
      return;
    }
    if (typeof r.type !== 'string' || !VALID_TYPES.has(r.type)) {
      errors.push(`Resource "${r.title}" has an invalid type "${String(r.type)}".`);
      return;
    }
    if (seenResourceIds.has(normalizedId)) {
      errors.push(`Duplicate resource id "${normalizedId}" detected after normalizing whitespace.`);
      return;
    }

    const rawDesc = typeof r.description === 'string' ? r.description : '';
    const rawContent = typeof r.content === 'string' ? r.content : '';
    if (rawDesc.length > MAX_IMPORT_DESCRIPTION_LENGTH) {
      errors.push(
        `Resource "${r.title}" description exceeds ${MAX_IMPORT_DESCRIPTION_LENGTH.toLocaleString()} characters.`,
      );
      return;
    }
    if (rawContent.length > MAX_IMPORT_CONTENT_LENGTH) {
      errors.push(
        `Resource "${r.title}" content exceeds ${MAX_IMPORT_CONTENT_LENGTH.toLocaleString()} characters.`,
      );
      return;
    }

    let safeUrl: string | undefined;
    if (typeof r.url === 'string' && r.url.trim()) {
      const checked = getSafeExternalHref(r.url);
      if (!checked) {
        warnings.push(`Unsafe or invalid URL on "${r.title}" was stripped.`);
      } else {
        safeUrl = checked;
      }
    }

    let collectionId: string | null = null;
    if (typeof r.collectionId === 'string' && r.collectionId.trim()) {
      const normalizedCollectionId = r.collectionId.trim();
      if (validImportedCollectionIds.has(normalizedCollectionId)) {
        collectionId = normalizedCollectionId;
      } else if (existingCollectionIds.has(normalizedCollectionId)) {
        collectionId = normalizedCollectionId;
        warnings.push(
          `Resource "${r.title}" links to an existing collection not in this backup (kept on Merge, unassigned on Replace).`,
        );
      } else {
        warnings.push(
          `Resource "${r.title}" referenced missing collection "${normalizedCollectionId}" and will be unassigned.`,
        );
      }
    }

    const langRaw = typeof r.language === 'string' ? r.language : undefined;
    const language: CodeLanguage | undefined =
      r.type === 'code'
        ? langRaw && VALID_LANGS.has(langRaw)
          ? (langRaw as CodeLanguage)
          : 'other'
        : undefined;

    const tags = Array.isArray(r.tags)
      ? normalizeTags(r.tags.filter((t): t is string => typeof t === 'string'))
      : [];

    seenResourceIds.add(normalizedId);
    if (existingResourceIds.has(normalizedId)) {
      duplicateResourceCount += 1;
    }

    const now = new Date().toISOString();
    resources.push({
      id: normalizedId,
      title: r.title.trim().slice(0, 180),
      type: r.type as ResourceType,
      url: safeUrl,
      description: rawDesc,
      content: rawContent,
      language,
      tags,
      collectionId,
      isFavorite: Boolean(r.isFavorite),
      createdAt: isIsoDateString(r.createdAt) ? r.createdAt : now,
      updatedAt: isIsoDateString(r.updatedAt) ? r.updatedAt : now,
      lastAccessedAt: isIsoDateString(r.lastAccessedAt) ? r.lastAccessedAt : undefined,
    });
  });

  if (errors.length > 0) {
    return {
      valid: false,
      errors: errors.slice(0, 15),
      warnings,
      duplicateResourceCount,
      duplicateCollectionCount,
    };
  }

  const rawSettings = (root.settings && typeof root.settings === 'object' && !Array.isArray(root.settings)
    ? root.settings
    : {}) as Record<string, unknown>;

  const settings: Settings = {
    theme:
      typeof rawSettings.theme === 'string' && VALID_THEMES.has(rawSettings.theme)
        ? (rawSettings.theme as ThemeMode)
        : DEFAULT_SETTINGS.theme,
    defaultView:
      typeof rawSettings.defaultView === 'string' && VALID_VIEWS.has(rawSettings.defaultView)
        ? (rawSettings.defaultView as ViewMode)
        : DEFAULT_SETTINGS.defaultView,
    sortOrder:
      typeof rawSettings.sortOrder === 'string' && VALID_SORTS.has(rawSettings.sortOrder)
        ? (rawSettings.sortOrder as SortOrder)
        : DEFAULT_SETTINGS.sortOrder,
  };

  return {
    valid: true,
    errors,
    warnings,
    duplicateResourceCount,
    duplicateCollectionCount,
    payload: {
      app: 'CLIPVAULT',
      schemaVersion: 1,
      exportedAt: isIsoDateString(root.exportedAt) ? root.exportedAt : new Date().toISOString(),
      resources,
      collections,
      settings,
    },
  };
}
