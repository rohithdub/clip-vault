import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  AlertTriangle,
  Clock,
  Code2,
  FolderOpen,
  GitBranch,
  Globe,
  HardDrive,
  LayoutDashboard,
  Layers,
  Menu,
  Moon,
  Plus,
  Search,
  Settings as SettingsIcon,
  Sparkles,
  Star,
  StickyNote,
  Sun,
  X,
} from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  type Collection,
  type CollectionInput,
  type ImportValidationResult,
  type NavSection,
  type Resource,
  type ResourceInput,
  type ResourceType,
  type Settings,
  type StorageStatus,
  type VaultExportPayload,
} from './types/vault';
import {
  clearVaultAtomic,
  deleteCollectionAtomic,
  deleteResource,
  formatStorageError,
  importVaultAtomic,
  loadVaultSnapshot,
  saveCollection,
  saveResource,
  saveSettings,
  seedRecordsAtomic,
  touchResourceAccessed,
} from './services/storage';
import {
  MAX_IMPORT_FILE_BYTES,
  createId,
  normalizeTags,
  normalizeUrl,
  parseAndValidateImport,
} from './utils/validation';
import { buildSearchIndex, collectAllTags } from './utils/search';
import { createSampleLibrary } from './data/sampleData';
import { useDialogFocus } from './hooks/useDialogFocus';
import { VaultLogo } from './components/ResourceMeta';
import { QuickCaptureModal } from './components/QuickCaptureModal';
import { CollectionModal, DeleteCollectionModal } from './components/CollectionModal';
import { ResourceDetailDrawer } from './components/ResourceDetailDrawer';
import { CommandSearchModal } from './components/CommandSearchModal';
import { ToastContainer, type ToastItem } from './components/Toast';
import { OverviewView } from './components/views/OverviewView';
import { LibraryView } from './components/views/LibraryView';
import { CollectionsView } from './components/views/CollectionsView';

const SettingsView = lazy(() =>
  import('./components/views/SettingsView').then((m) => ({ default: m.SettingsView })),
);
const ImportModal = lazy(() =>
  import('./components/ImportModal').then((m) => ({ default: m.ImportModal })),
);

const NAV_ITEMS: { id: NavSection; label: string; icon: typeof LayoutDashboard; group: 'primary' | 'library' | 'system' }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'primary' },
  { id: 'all', label: 'All Resources', icon: Layers, group: 'primary' },
  { id: 'websites', label: 'Websites', icon: Globe, group: 'library' },
  { id: 'github', label: 'GitHub', icon: GitBranch, group: 'library' },
  { id: 'code', label: 'Code Snippets', icon: Code2, group: 'library' },
  { id: 'prompts', label: 'Prompts', icon: Sparkles, group: 'library' },
  { id: 'notes', label: 'Notes', icon: StickyNote, group: 'library' },
  { id: 'collections', label: 'Collections', icon: FolderOpen, group: 'system' },
  { id: 'favorites', label: 'Favorites', icon: Star, group: 'system' },
  { id: 'recent', label: 'Recently Added', icon: Clock, group: 'system' },
  { id: 'settings', label: 'Settings', icon: SettingsIcon, group: 'system' },
];

const NAV_TITLES: Record<NavSection, string> = {
  overview: 'Overview',
  all: 'All Resources',
  websites: 'Websites',
  github: 'GitHub',
  code: 'Code Snippets',
  prompts: 'Prompts',
  notes: 'Notes',
  collections: 'Collections',
  favorites: 'Favorites',
  recent: 'Recently Added',
  settings: 'Settings',
};

export function App() {
  const [hydrated, setHydrated] = useState(false);
  const [resources, setResources] = useState<Resource[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [lastAccessedById, setLastAccessedById] = useState<Record<string, string>>({});
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [storageStatus, setStorageStatus] = useState<StorageStatus>({
    available: true,
    mode: 'indexeddb',
  });

  // Navigation & filter state
  const [activeNav, setActiveNav] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | 'unassigned' | null>(null);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  // Modals & drawers
  const [searchOpen, setSearchOpen] = useState(false);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [captureDefaultType, setCaptureDefaultType] = useState<ResourceType>('website');
  const [captureDefaultCollectionId, setCaptureDefaultCollectionId] = useState<string | null>(null);
  const [editingResource, setEditingResource] = useState<Resource | null>(null);
  const [detailResourceId, setDetailResourceId] = useState<string | null>(null);
  const [pendingDeleteResource, setPendingDeleteResource] = useState<Resource | null>(null);
  const deleteDialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(Boolean(pendingDeleteResource), deleteDialogRef);

  const [collectionModalOpen, setCollectionModalOpen] = useState(false);
  const [editingCollection, setEditingCollection] = useState<Collection | null>(null);
  const [deletingCollection, setDeletingCollection] = useState<Collection | null>(null);

  const [importResult, setImportResult] = useState<ImportValidationResult | null>(null);
  const [importFileName, setImportFileName] = useState('');

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback(
    (message: string, variant: 'success' | 'error' | 'info' = 'info') => {
      const id = createId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, message, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    [],
  );

  // Load persisted data from IndexedDB
  useEffect(() => {
    let active = true;
    loadVaultSnapshot()
      .then((snap) => {
        if (!active) return;
        const accessed: Record<string, string> = {};
        for (const r of snap.resources) {
          if (r.lastAccessedAt) accessed[r.id] = r.lastAccessedAt;
        }
        setResources(snap.resources);
        setCollections(snap.collections);
        setLastAccessedById(accessed);
        setSettings(snap.settings);
        setStorageStatus(snap.status);
        setHydrated(true);
      })
      .catch(() => {
        if (!active) return;
        setHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Apply theme class to document root only after IndexedDB hydrates so saved dark mode never flashes or resets
  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    const apply = () => {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const shouldBeDark =
        settings.theme === 'dark' || (settings.theme === 'system' && prefersDark);
      root.classList.toggle('dark', shouldBeDark);
    };
    apply();
    try {
      localStorage.setItem('clipvault_theme', settings.theme);
    } catch {
      // Ignore storage restrictions
    }

    if (settings.theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [hydrated, settings.theme]);

  // Global keyboard shortcuts (Ctrl+K / Cmd+K for search, Alt+N for Quick Capture)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const modalBlocking =
        captureOpen ||
        collectionModalOpen ||
        Boolean(deletingCollection) ||
        Boolean(pendingDeleteResource) ||
        Boolean(importResult);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        if (modalBlocking) return;
        e.preventDefault();
        setSearchOpen((open) => !open);
      } else if (e.altKey && !e.metaKey && !e.ctrlKey && e.key.toLowerCase() === 'n') {
        if (modalBlocking || searchOpen) return;
        e.preventDefault();
        setEditingResource(null);
        setCaptureDefaultType('website');
        setCaptureDefaultCollectionId(null);
        setCaptureOpen(true);
      } else if (e.key === 'Escape' && pendingDeleteResource) {
        e.preventDefault();
        setPendingDeleteResource(null);
      } else if (e.key === 'Escape' && mobileMenuOpen && !modalBlocking && !searchOpen) {
        e.preventDefault();
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [captureOpen, collectionModalOpen, deletingCollection, pendingDeleteResource, importResult, searchOpen, mobileMenuOpen]);

  // Derived indexes
  const collectionsById = useMemo(() => {
    const map = new Map<string, Collection>();
    for (const c of collections) map.set(c.id, c);
    return map;
  }, [collections]);

  const searchIndex = useMemo(
    () => buildSearchIndex(resources, collections),
    [resources, collections],
  );

  const allTags = useMemo(() => collectAllTags(resources), [resources]);
  const existingTagNames = useMemo(() => allTags.map((t) => t.tag), [allTags]);

  const detailResource = useMemo(
    () => (detailResourceId ? resources.find((r) => r.id === detailResourceId) ?? null : null),
    [detailResourceId, resources],
  );

  const navCounts = useMemo(() => {
    const counts: Partial<Record<NavSection, number>> = {
      all: resources.length,
      websites: 0,
      github: 0,
      code: 0,
      prompts: 0,
      notes: 0,
      collections: collections.length,
      favorites: 0,
    };
    for (const r of resources) {
      if (r.type === 'website') counts.websites = (counts.websites ?? 0) + 1;
      else if (r.type === 'github') counts.github = (counts.github ?? 0) + 1;
      else if (r.type === 'code') counts.code = (counts.code ?? 0) + 1;
      else if (r.type === 'prompt') counts.prompts = (counts.prompts ?? 0) + 1;
      else if (r.type === 'note' || r.type === 'text') counts.notes = (counts.notes ?? 0) + 1;
      if (r.isFavorite) counts.favorites = (counts.favorites ?? 0) + 1;
    }
    return counts;
  }, [resources, collections]);

  // Actions
  const handleNavigate = (section: NavSection) => {
    setActiveNav(section);
    setMobileMenuOpen(false);
    if (section !== 'all') {
      setSelectedCollectionId(null);
    }
    if (section === 'overview' || section === 'settings' || section === 'collections') {
      setSelectedTag(null);
    }
  };

  const handleOpenQuickCapture = (type?: ResourceType, colId?: string | null) => {
    const inferredType: ResourceType =
      type ??
      (activeNav === 'github'
        ? 'github'
        : activeNav === 'code'
          ? 'code'
          : activeNav === 'prompts'
            ? 'prompt'
            : activeNav === 'notes'
              ? 'note'
              : 'website');

    setEditingResource(null);
    setCaptureDefaultType(inferredType);
    setCaptureDefaultCollectionId(colId ?? null);
    setCaptureOpen(true);
  };

  const handleSaveResource = async (input: ResourceInput): Promise<boolean> => {
    try {
      const now = new Date().toISOString();
      const existing = input.id ? resources.find((r) => r.id === input.id) : undefined;
      const supportsUrl = input.type === 'website' || input.type === 'github' || input.type === 'note';
      const supportsContent =
        input.type === 'code' ||
        input.type === 'prompt' ||
        input.type === 'text' ||
        input.type === 'note';

      const resource: Resource = {
        id: existing ? existing.id : createId('res'),
        title: input.title.trim(),
        type: input.type,
        url: supportsUrl && input.url ? normalizeUrl(input.url) : undefined,
        description: input.description.trim(),
        content: supportsContent ? input.content : '',
        language: input.type === 'code' ? input.language : undefined,
        tags: normalizeTags(input.tags),
        collectionId: input.collectionId && collectionsById.has(input.collectionId) ? input.collectionId : null,
        isFavorite: input.isFavorite,
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
        lastAccessedAt: existing?.lastAccessedAt,
      };

      await saveResource(resource);
      setResources((prev) => {
        if (existing) {
          return prev.map((r) => (r.id === resource.id ? resource : r));
        }
        return [resource, ...prev];
      });
      notify(existing ? 'Resource updated.' : 'Saved to vault.', 'success');
      return true;
    } catch (err) {
      notify(formatStorageError(err, 'Failed to save resource to local storage.'), 'error');
      return false;
    }
  };

  const handleToggleFavorite = async (id: string) => {
    const target = resources.find((r) => r.id === id);
    if (!target) return;
    const updated: Resource = {
      ...target,
      isFavorite: !target.isFavorite,
      updatedAt: new Date().toISOString(),
    };
    try {
      await saveResource(updated);
      setResources((prev) => prev.map((r) => (r.id === id ? updated : r)));
      notify(
        updated.isFavorite ? 'Added to favorites.' : 'Removed from favorites.',
        'info',
      );
    } catch (err) {
      notify(formatStorageError(err, 'Could not update favorite status.'), 'error');
    }
  };

  const handleConfirmDeleteResource = async (resource: Resource) => {
    try {
      await deleteResource(resource.id);
      setResources((prev) => prev.filter((r) => r.id !== resource.id));
      setLastAccessedById((prev) => {
        if (!(resource.id in prev)) return prev;
        const next = { ...prev };
        delete next[resource.id];
        return next;
      });
      if (detailResourceId === resource.id) {
        setDetailResourceId(null);
      }
      setPendingDeleteResource(null);
      notify('Resource deleted.', 'info');
    } catch (err) {
      notify(formatStorageError(err, 'Failed to delete resource.'), 'error');
    }
  };

  const handleOpenResourceDetail = (resource: Resource) => {
    setDetailResourceId(resource.id);
    const now = new Date().toISOString();
    // Update lastAccessedById separately so opening a resource does not rebuild searchIndex (AUD-09)
    setLastAccessedById((prev) => ({ ...prev, [resource.id]: now }));
    void touchResourceAccessed(resource.id, now).catch(() => {});
  };

  const handleSaveCollection = async (input: CollectionInput): Promise<boolean> => {
    try {
      const existing = input.id ? collections.find((c) => c.id === input.id) : undefined;
      const collection: Collection = {
        id: existing ? existing.id : createId('col'),
        name: input.name.trim(),
        description: input.description.trim(),
        color: input.color,
        createdAt: existing ? existing.createdAt : new Date().toISOString(),
      };
      await saveCollection(collection);
      setCollections((prev) => {
        const next = existing
          ? prev.map((c) => (c.id === collection.id ? collection : c))
          : [...prev, collection];
        return next.sort((a, b) => a.name.localeCompare(b.name));
      });
      notify(existing ? 'Collection updated.' : 'Collection created.', 'success');
      return true;
    } catch (err) {
      notify(formatStorageError(err, 'Could not save collection.'), 'error');
      return false;
    }
  };

  const handleDeleteCollectionConfirm = async (
    collectionId: string,
    mode: 'unassign' | 'delete-resources',
  ) => {
    try {
      const { affectedCount } = await deleteCollectionAtomic(collectionId, mode);
      setCollections((prev) => prev.filter((c) => c.id !== collectionId));
      setResources((prev) => {
        if (mode === 'delete-resources') {
          return prev.filter((r) => r.collectionId !== collectionId);
        }
        return prev.map((r) =>
          r.collectionId === collectionId
            ? { ...r, collectionId: null, updatedAt: new Date().toISOString() }
            : r,
        );
      });
      if (selectedCollectionId === collectionId) {
        setSelectedCollectionId(null);
      }
      if (affectedCount === 0) {
        notify('Collection deleted.', 'info');
      } else if (mode === 'delete-resources') {
        notify(`Collection and ${affectedCount} resources deleted.`, 'info');
      } else {
        notify(`Collection deleted. ${affectedCount} resources moved to Unassigned.`, 'success');
      }
    } catch (err) {
      notify(formatStorageError(err, 'Failed to delete collection.'), 'error');
    }
  };

  const handleUpdateSettings = async (next: Settings) => {
    setSettings(next);
    try {
      await saveSettings(next);
    } catch (err) {
      notify(formatStorageError(err, 'Could not persist settings.'), 'error');
    }
  };

  const handleToggleTheme = () => {
    const isDarkNow = document.documentElement.classList.contains('dark');
    void handleUpdateSettings({ ...settings, theme: isDarkNow ? 'light' : 'dark' });
  };

  const handleSelectImportFile = async (file: File) => {
    if (file.size > MAX_IMPORT_FILE_BYTES) {
      setImportFileName(file.name);
      setImportResult({
        valid: false,
        errors: [
          `Backup file is ${(file.size / (1024 * 1024)).toFixed(1)} MB, exceeding the maximum allowed size of ${Math.round(MAX_IMPORT_FILE_BYTES / (1024 * 1024))} MB.`,
        ],
        warnings: [],
        duplicateResourceCount: 0,
        duplicateCollectionCount: 0,
      });
      return;
    }

    try {
      const text = await file.text();
      const validation = parseAndValidateImport(text, resources, collections);
      setImportFileName(file.name);
      setImportResult(validation);
    } catch {
      notify('Could not read the selected file.', 'error');
    }
  };

  const handleConfirmImport = async (
    payload: VaultExportPayload,
    mode: 'merge' | 'replace',
  ) => {
    try {
      const snapshot = await importVaultAtomic(payload, mode);
      const accessed: Record<string, string> = {};
      for (const r of snapshot.resources) {
        if (r.lastAccessedAt) accessed[r.id] = r.lastAccessedAt;
      }
      setResources(snapshot.resources);
      setCollections(snapshot.collections);
      setLastAccessedById(accessed);
      setSettings(snapshot.settings);
      setStorageStatus(snapshot.status);
      notify(
        mode === 'replace'
          ? `Vault replaced with ${snapshot.resources.length} resources and ${snapshot.collections.length} collections.`
          : `Imported ${payload.resources.length} resources and ${payload.collections.length} collections.`,
        'success',
      );
    } catch (err) {
      notify(formatStorageError(err, 'Import failed. Existing data was not changed.'), 'error');
    }
  };

  const handleLoadSampleLibrary = async () => {
    try {
      const sample = createSampleLibrary();
      const snapshot = await seedRecordsAtomic(sample.collections, sample.resources);
      const accessed: Record<string, string> = {};
      for (const r of snapshot.resources) {
        if (r.lastAccessedAt) accessed[r.id] = r.lastAccessedAt;
      }
      setResources(snapshot.resources);
      setCollections(snapshot.collections);
      setLastAccessedById(accessed);
      setStorageStatus(snapshot.status);
      notify('Loaded sample library (8 resources, 3 collections).', 'success');
    } catch (err) {
      notify(formatStorageError(err, 'Could not load sample library.'), 'error');
    }
  };

  const handleClearVault = async () => {
    try {
      await clearVaultAtomic();
      setResources([]);
      setCollections([]);
      setLastAccessedById({});
      setSettings(DEFAULT_SETTINGS);
      setSelectedCollectionId(null);
      setSelectedTag(null);
      setDetailResourceId(null);
      notify('Vault cleared.', 'info');
    } catch (err) {
      notify(formatStorageError(err, 'Failed to clear vault.'), 'error');
    }
  };

  const handleSelectTagFromCard = (tag: string) => {
    setSelectedTag(tag);
    if (activeNav === 'overview' || activeNav === 'collections' || activeNav === 'settings') {
      setActiveNav('all');
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Brand */}
      <div className="flex items-center justify-between px-4 h-16 shrink-0">
        <button
          type="button"
          onClick={() => handleNavigate('overview')}
          className="flex items-center gap-2.5 cursor-pointer text-left"
        >
          <VaultLogo size={28} />
          <div className="leading-tight">
            <div
              className="text-[14.5px] font-bold tracking-[0.04em]"
              style={{ color: 'var(--text-primary)' }}
            >
              CLIPVAULT
            </div>
            <div className="text-[10.5px] font-medium" style={{ color: 'var(--text-muted)' }}>
              Version 1.0
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg cursor-pointer"
          style={{ color: 'var(--text-secondary)' }}
          aria-label="Close navigation menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Nav links */}
      <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-5" aria-label="Main navigation">
        {(['primary', 'library', 'system'] as const).map((group) => {
          const items = NAV_ITEMS.filter((item) => item.group === group);
          return (
            <div key={group} className="space-y-0.5">
              {group === 'library' && (
                <div
                  className="px-2.5 pb-1.5 text-[10.5px] font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Library
                </div>
              )}
              {group === 'system' && (
                <div
                  className="px-2.5 pb-1.5 text-[10.5px] font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Organize
                </div>
              )}
              {items.map((item) => {
                const Icon = item.icon;
                const active = activeNav === item.id;
                const count = navCounts[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className="w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-[13.5px] font-medium cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                      color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
                    }}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {typeof count === 'number' && count > 0 && item.id !== 'overview' && (
                      <span
                        className="text-[11px] font-medium px-1.5 py-0.5 rounded-md min-w-[20px] text-center"
                        style={{
                          backgroundColor: active ? 'var(--surface)' : 'var(--surface-secondary)',
                          color: active ? 'var(--accent-text)' : 'var(--text-muted)',
                        }}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* Bottom local workspace indicator */}
      <div className="p-3 border-t shrink-0" style={{ borderColor: 'var(--border)' }}>
        <div
          className="flex items-center gap-2.5 rounded-xl px-3 py-2.5"
          style={{ backgroundColor: 'var(--surface-secondary)' }}
        >
          <HardDrive
            className="w-4 h-4 shrink-0"
            style={{ color: storageStatus.available ? 'var(--accent-text)' : 'var(--warning)' }}
          />
          <div className="min-w-0 leading-tight">
            <div className="text-[12px] font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
              Personal Workspace
            </div>
            <div className="text-[10.5px] truncate" style={{ color: 'var(--text-muted)' }}>
              {storageStatus.available ? 'Local IndexedDB' : 'Temporary Memory'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const isDarkTheme =
    settings.theme === 'dark' ||
    (settings.theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const pageTitle = NAV_TITLES[activeNav];

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex" style={{ backgroundColor: 'var(--bg)' }}>
        {/* Desktop Sidebar */}
        <aside
          className="hidden lg:block w-60 shrink-0 border-r sticky top-0 h-screen"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
          }}
        >
          {sidebarContent}
        </aside>

        {/* Mobile Drawer Sidebar */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-50 lg:hidden flex">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="fixed inset-0 bg-black/35 backdrop-blur-[1.5px]"
                onClick={() => setMobileMenuOpen(false)}
              />
              <motion.aside
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="relative z-10 w-64 max-w-[82vw] h-full border-r vault-modal-shadow"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                }}
              >
                {sidebarContent}
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        {/* Main Column */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Header */}
          <header
            className="sticky top-0 z-30 h-16 border-b px-4 sm:px-6 flex items-center justify-between gap-3"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
            }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 -ml-2 rounded-xl cursor-pointer hover:bg-[var(--surface-secondary)]"
                style={{ color: 'var(--text-primary)' }}
                aria-label="Open navigation menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <h1
                className="text-[17px] sm:text-[18px] font-semibold tracking-tight truncate"
                style={{ color: 'var(--text-primary)' }}
              >
                {pageTitle}
              </h1>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Global Search Trigger */}
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="flex items-center gap-2 rounded-xl px-2.5 sm:px-3.5 py-2 text-[13px] border cursor-pointer hover:border-[var(--border-strong)]"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border)',
                  color: 'var(--text-secondary)',
                }}
                aria-label="Search vault (Ctrl+K)"
              >
                <Search className="w-4 h-4 shrink-0" />
                <span className="hidden md:inline sm:pr-4">Search vault...</span>
                <kbd
                  className="hidden md:inline-block rounded px-1.5 py-0.5 text-[10.5px] font-medium border"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--text-muted)',
                  }}
                >
                  ⌘K
                </kbd>
              </button>

              {/* Profile-free indicator */}
              <span
                className="hidden xl:inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11.5px] font-medium border"
                style={{
                  backgroundColor: 'var(--surface-secondary)',
                  borderColor: 'var(--border)',
                  color: 'var(--text-secondary)',
                }}
                title="No account required — stored locally in your browser"
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{
                    backgroundColor: storageStatus.available ? 'var(--success)' : 'var(--warning)',
                  }}
                />
                Local Vault
              </span>

              {/* Theme Toggle */}
              <button
                type="button"
                onClick={handleToggleTheme}
                className="p-2 rounded-xl border cursor-pointer hover:bg-[var(--surface-secondary)]"
                style={{
                  borderColor: 'var(--border)',
                  color: 'var(--text-secondary)',
                }}
                aria-label={isDarkTheme ? 'Switch to light theme' : 'Switch to dark theme'}
                title={isDarkTheme ? 'Switch to light theme' : 'Switch to dark theme'}
              >
                {isDarkTheme ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              {/* Quick Capture */}
              <button
                type="button"
                onClick={() => handleOpenQuickCapture()}
                className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-3 sm:px-3.5 py-2 text-[13px] font-semibold cursor-pointer"
                title="Quick Capture (Alt+N)"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">Capture</span>
              </button>
            </div>
          </header>

          {/* Storage Fallback Banner */}
          {!storageStatus.available && hydrated && (
            <div
              className="mx-4 sm:mx-6 mt-4 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-[13px]"
              style={{
                backgroundColor: 'var(--warning-soft)',
                borderColor: 'var(--border)',
                color: 'var(--warning)',
              }}
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{storageStatus.error ?? 'IndexedDB is unavailable; using temporary session storage.'}</span>
            </div>
          )}

          {/* Main Content */}
          <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6">
            {!hydrated ? (
              <div className="py-20 text-center text-[13.5px]" style={{ color: 'var(--text-muted)' }}>
                Loading your vault...
              </div>
            ) : (
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeNav}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                >
                  {activeNav === 'overview' && (
                    <OverviewView
                      resources={resources}
                      collections={collections}
                      collectionsById={collectionsById}
                      lastAccessedById={lastAccessedById}
                      onNavigate={handleNavigate}
                      onQuickCapture={(t) => handleOpenQuickCapture(t)}
                      onOpenResource={handleOpenResourceDetail}
                      onLoadSampleLibrary={handleLoadSampleLibrary}
                    />
                  )}

                  {activeNav === 'all' && (
                    <LibraryView
                      title="All Resources"
                      searchIndex={searchIndex}
                      collections={collections}
                      collectionsById={collectionsById}
                      allTags={allTags}
                      selectedCollectionId={selectedCollectionId}
                      onCollectionFilterChange={setSelectedCollectionId}
                      selectedTag={selectedTag}
                      onSelectTag={setSelectedTag}
                      viewMode={settings.defaultView}
                      onViewModeChange={(v) => void handleUpdateSettings({ ...settings, defaultView: v })}
                      sortOrder={settings.sortOrder}
                      onSortOrderChange={(s) => void handleUpdateSettings({ ...settings, sortOrder: s })}
                      onOpenResource={handleOpenResourceDetail}
                      onToggleFavorite={(id) => void handleToggleFavorite(id)}
                      onEditResource={(r) => {
                        setEditingResource(r);
                        setCaptureOpen(true);
                      }}
                      onDeleteResource={(r) => setPendingDeleteResource(r)}
                      onQuickCapture={handleOpenQuickCapture}
                      onNotify={notify}
                    />
                  )}

                  {activeNav === 'websites' && (
                    <LibraryView
                      title="Websites"
                      subtitle="Saved articles, documentation, tools, and web references."
                      searchIndex={searchIndex}
                      collections={collections}
                      collectionsById={collectionsById}
                      allTags={allTags}
                      fixedTypes={['website']}
                      selectedCollectionId={selectedCollectionId}
                      onCollectionFilterChange={setSelectedCollectionId}
                      selectedTag={selectedTag}
                      onSelectTag={setSelectedTag}
                      viewMode={settings.defaultView}
                      onViewModeChange={(v) => void handleUpdateSettings({ ...settings, defaultView: v })}
                      sortOrder={settings.sortOrder}
                      onSortOrderChange={(s) => void handleUpdateSettings({ ...settings, sortOrder: s })}
                      defaultCaptureType="website"
                      onOpenResource={handleOpenResourceDetail}
                      onToggleFavorite={(id) => void handleToggleFavorite(id)}
                      onEditResource={(r) => {
                        setEditingResource(r);
                        setCaptureOpen(true);
                      }}
                      onDeleteResource={(r) => setPendingDeleteResource(r)}
                      onQuickCapture={handleOpenQuickCapture}
                      onNotify={notify}
                    />
                  )}

                  {activeNav === 'github' && (
                    <LibraryView
                      title="GitHub"
                      subtitle="Bookmarked repositories, libraries, templates, and open-source tools."
                      searchIndex={searchIndex}
                      collections={collections}
                      collectionsById={collectionsById}
                      allTags={allTags}
                      fixedTypes={['github']}
                      selectedCollectionId={selectedCollectionId}
                      onCollectionFilterChange={setSelectedCollectionId}
                      selectedTag={selectedTag}
                      onSelectTag={setSelectedTag}
                      viewMode={settings.defaultView}
                      onViewModeChange={(v) => void handleUpdateSettings({ ...settings, defaultView: v })}
                      sortOrder={settings.sortOrder}
                      onSortOrderChange={(s) => void handleUpdateSettings({ ...settings, sortOrder: s })}
                      defaultCaptureType="github"
                      onOpenResource={handleOpenResourceDetail}
                      onToggleFavorite={(id) => void handleToggleFavorite(id)}
                      onEditResource={(r) => {
                        setEditingResource(r);
                        setCaptureOpen(true);
                      }}
                      onDeleteResource={(r) => setPendingDeleteResource(r)}
                      onQuickCapture={handleOpenQuickCapture}
                      onNotify={notify}
                    />
                  )}

                  {activeNav === 'code' && (
                    <LibraryView
                      title="Code Snippets"
                      subtitle="Syntax-highlighted snippets ready to search and copy in one click."
                      searchIndex={searchIndex}
                      collections={collections}
                      collectionsById={collectionsById}
                      allTags={allTags}
                      fixedTypes={['code']}
                      isCodeLibrary
                      selectedCollectionId={selectedCollectionId}
                      onCollectionFilterChange={setSelectedCollectionId}
                      selectedTag={selectedTag}
                      onSelectTag={setSelectedTag}
                      viewMode={settings.defaultView}
                      onViewModeChange={(v) => void handleUpdateSettings({ ...settings, defaultView: v })}
                      sortOrder={settings.sortOrder}
                      onSortOrderChange={(s) => void handleUpdateSettings({ ...settings, sortOrder: s })}
                      defaultCaptureType="code"
                      onOpenResource={handleOpenResourceDetail}
                      onToggleFavorite={(id) => void handleToggleFavorite(id)}
                      onEditResource={(r) => {
                        setEditingResource(r);
                        setCaptureOpen(true);
                      }}
                      onDeleteResource={(r) => setPendingDeleteResource(r)}
                      onQuickCapture={handleOpenQuickCapture}
                      onNotify={notify}
                    />
                  )}

                  {activeNav === 'prompts' && (
                    <LibraryView
                      title="Prompts"
                      subtitle="Reusable AI prompts, workflows, and instruction templates."
                      searchIndex={searchIndex}
                      collections={collections}
                      collectionsById={collectionsById}
                      allTags={allTags}
                      fixedTypes={['prompt']}
                      selectedCollectionId={selectedCollectionId}
                      onCollectionFilterChange={setSelectedCollectionId}
                      selectedTag={selectedTag}
                      onSelectTag={setSelectedTag}
                      viewMode={settings.defaultView}
                      onViewModeChange={(v) => void handleUpdateSettings({ ...settings, defaultView: v })}
                      sortOrder={settings.sortOrder}
                      onSortOrderChange={(s) => void handleUpdateSettings({ ...settings, sortOrder: s })}
                      defaultCaptureType="prompt"
                      onOpenResource={handleOpenResourceDetail}
                      onToggleFavorite={(id) => void handleToggleFavorite(id)}
                      onEditResource={(r) => {
                        setEditingResource(r);
                        setCaptureOpen(true);
                      }}
                      onDeleteResource={(r) => setPendingDeleteResource(r)}
                      onQuickCapture={handleOpenQuickCapture}
                      onNotify={notify}
                    />
                  )}

                  {activeNav === 'notes' && (
                    <LibraryView
                      title="Notes"
                      subtitle="Personal notes, research summaries, quotes, and copied text clips."
                      searchIndex={searchIndex}
                      collections={collections}
                      collectionsById={collectionsById}
                      allTags={allTags}
                      isNotesSection
                      selectedCollectionId={selectedCollectionId}
                      onCollectionFilterChange={setSelectedCollectionId}
                      selectedTag={selectedTag}
                      onSelectTag={setSelectedTag}
                      viewMode={settings.defaultView}
                      onViewModeChange={(v) => void handleUpdateSettings({ ...settings, defaultView: v })}
                      sortOrder={settings.sortOrder}
                      onSortOrderChange={(s) => void handleUpdateSettings({ ...settings, sortOrder: s })}
                      defaultCaptureType="note"
                      onOpenResource={handleOpenResourceDetail}
                      onToggleFavorite={(id) => void handleToggleFavorite(id)}
                      onEditResource={(r) => {
                        setEditingResource(r);
                        setCaptureOpen(true);
                      }}
                      onDeleteResource={(r) => setPendingDeleteResource(r)}
                      onQuickCapture={handleOpenQuickCapture}
                      onNotify={notify}
                    />
                  )}

                  {activeNav === 'collections' && (
                    <CollectionsView
                      collections={collections}
                      resources={resources}
                      onCreateCollection={() => {
                        setEditingCollection(null);
                        setCollectionModalOpen(true);
                      }}
                      onEditCollection={(col) => {
                        setEditingCollection(col);
                        setCollectionModalOpen(true);
                      }}
                      onDeleteCollection={(col) => setDeletingCollection(col)}
                      onOpenCollection={(colId) => {
                        setSelectedCollectionId(colId);
                        setSelectedTag(null);
                        setActiveNav('all');
                      }}
                    />
                  )}

                  {activeNav === 'favorites' && (
                    <LibraryView
                      title="Favorites"
                      subtitle="Starred resources you keep close at hand."
                      searchIndex={searchIndex}
                      collections={collections}
                      collectionsById={collectionsById}
                      allTags={allTags}
                      favoritesOnly
                      selectedCollectionId={selectedCollectionId}
                      onCollectionFilterChange={setSelectedCollectionId}
                      selectedTag={selectedTag}
                      onSelectTag={setSelectedTag}
                      viewMode={settings.defaultView}
                      onViewModeChange={(v) => void handleUpdateSettings({ ...settings, defaultView: v })}
                      sortOrder={settings.sortOrder}
                      onSortOrderChange={(s) => void handleUpdateSettings({ ...settings, sortOrder: s })}
                      onOpenResource={handleOpenResourceDetail}
                      onToggleFavorite={(id) => void handleToggleFavorite(id)}
                      onEditResource={(r) => {
                        setEditingResource(r);
                        setCaptureOpen(true);
                      }}
                      onDeleteResource={(r) => setPendingDeleteResource(r)}
                      onQuickCapture={handleOpenQuickCapture}
                      onNotify={notify}
                    />
                  )}

                  {activeNav === 'recent' && (
                    <LibraryView
                      title="Recently Added"
                      subtitle="Your latest saved resources in chronological order."
                      searchIndex={searchIndex}
                      collections={collections}
                      collectionsById={collectionsById}
                      allTags={allTags}
                      forceNewestSort
                      selectedCollectionId={selectedCollectionId}
                      onCollectionFilterChange={setSelectedCollectionId}
                      selectedTag={selectedTag}
                      onSelectTag={setSelectedTag}
                      viewMode={settings.defaultView}
                      onViewModeChange={(v) => void handleUpdateSettings({ ...settings, defaultView: v })}
                      sortOrder="newest"
                      onSortOrderChange={() => {}}
                      onOpenResource={handleOpenResourceDetail}
                      onToggleFavorite={(id) => void handleToggleFavorite(id)}
                      onEditResource={(r) => {
                        setEditingResource(r);
                        setCaptureOpen(true);
                      }}
                      onDeleteResource={(r) => setPendingDeleteResource(r)}
                      onQuickCapture={handleOpenQuickCapture}
                      onNotify={notify}
                    />
                  )}

                  {activeNav === 'settings' && (
                    <Suspense
                      fallback={
                        <div className="py-12 text-center text-[13px]" style={{ color: 'var(--text-muted)' }}>
                          Loading settings...
                        </div>
                      }
                    >
                      <SettingsView
                        settings={settings}
                        resources={resources}
                        collections={collections}
                        storageStatus={storageStatus}
                        onUpdateSettings={handleUpdateSettings}
                        onSelectImportFile={handleSelectImportFile}
                        onLoadSampleLibrary={handleLoadSampleLibrary}
                        onClearVault={handleClearVault}
                        onNotify={notify}
                      />
                    </Suspense>
                  )}
                </motion.div>
              </AnimatePresence>
            )}
          </main>
        </div>

        {/* Modals & Drawers */}
        <QuickCaptureModal
          open={captureOpen}
          onClose={() => {
            setCaptureOpen(false);
            setEditingResource(null);
          }}
          onSave={handleSaveResource}
          collections={collections}
          existingTags={existingTagNames}
          editingResource={editingResource}
          defaultType={captureDefaultType}
          defaultCollectionId={captureDefaultCollectionId}
        />

        <ResourceDetailDrawer
          resource={detailResource}
          collection={
            detailResource?.collectionId
              ? collectionsById.get(detailResource.collectionId)
              : undefined
          }
          suspendEscape={
            captureOpen ||
            searchOpen ||
            collectionModalOpen ||
            Boolean(deletingCollection) ||
            Boolean(pendingDeleteResource) ||
            Boolean(importResult)
          }
          onClose={() => setDetailResourceId(null)}
          onToggleFavorite={(id) => void handleToggleFavorite(id)}
          onEdit={(r) => {
            setEditingResource(r);
            setCaptureOpen(true);
          }}
          onDelete={(r) => void handleConfirmDeleteResource(r)}
          onSelectTag={handleSelectTagFromCard}
          onSelectCollection={(colId) => {
            setSelectedCollectionId(colId);
            setActiveNav('all');
          }}
          onNotify={notify}
        />

        <CommandSearchModal
          open={searchOpen}
          onClose={() => setSearchOpen(false)}
          searchIndex={searchIndex}
          collectionsById={collectionsById}
          onSelectResource={handleOpenResourceDetail}
          onQuickCapture={() => handleOpenQuickCapture()}
        />

        <CollectionModal
          open={collectionModalOpen}
          onClose={() => {
            setCollectionModalOpen(false);
            setEditingCollection(null);
          }}
          onSave={handleSaveCollection}
          editingCollection={editingCollection}
        />

        <DeleteCollectionModal
          collection={deletingCollection}
          resourceCount={
            deletingCollection
              ? resources.filter((r) => r.collectionId === deletingCollection.id).length
              : 0
          }
          onClose={() => setDeletingCollection(null)}
          onConfirm={handleDeleteCollectionConfirm}
        />

        {/* Quick Resource Delete Confirm Modal */}
        <AnimatePresence>
          {pendingDeleteResource && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
              role="dialog"
              aria-modal="true"
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-black/35 backdrop-blur-[2px]"
                onClick={() => setPendingDeleteResource(null)}
              />
              <motion.div
                ref={deleteDialogRef}
                tabIndex={-1}
                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.98 }}
                transition={{ duration: 0.16 }}
                className="relative z-10 w-full max-w-sm rounded-2xl vault-modal-shadow p-5 space-y-4"
                style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)' }}
              >
                <div className="space-y-1.5">
                  <h2 className="text-[16px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Delete resource?
                  </h2>
                  <p className="text-[13px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    “{pendingDeleteResource.title}” will be permanently removed from your local vault.
                  </p>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPendingDeleteResource(null)}
                    className="rounded-xl px-3.5 py-2 text-[13px] font-medium border cursor-pointer"
                    style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleConfirmDeleteResource(pendingDeleteResource)}
                    className="btn-danger rounded-xl px-3.5 py-2 text-[13px] font-semibold cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        <Suspense fallback={null}>
          <ImportModal
            result={importResult}
            fileName={importFileName}
            existingResourceCount={resources.length}
            existingCollectionCount={collections.length}
            onClose={() => {
              setImportResult(null);
              setImportFileName('');
            }}
            onConfirmImport={handleConfirmImport}
          />
        </Suspense>

        <ToastContainer
          toasts={toasts}
          onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        />
      </div>
    </MotionConfig>
  );
}

export default App;
