import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Database,
  Download,
  Keyboard,
  Monitor,
  Moon,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  Collection,
  Resource,
  Settings,
  SortOrder,
  StorageStatus,
  ThemeMode,
  ViewMode,
} from '../../types/vault';
import { formatExportFilename } from '../../utils/format';
import { buildExportPayload, validateExportPayload } from '../../utils/validation';

interface SettingsViewProps {
  settings: Settings;
  resources: Resource[];
  collections: Collection[];
  storageStatus: StorageStatus;
  onUpdateSettings: (next: Settings) => Promise<void>;
  onSelectImportFile: (file: File) => Promise<void>;
  onLoadSampleLibrary: () => Promise<void>;
  onClearVault: () => Promise<void>;
  onNotify: (message: string, variant?: 'success' | 'error' | 'info') => void;
}

export function SettingsView({
  settings,
  resources,
  collections,
  storageStatus,
  onUpdateSettings,
  onSelectImportFile,
  onLoadSampleLibrary,
  onClearVault,
  onNotify,
}: SettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const handleExport = () => {
    try {
      const payload = buildExportPayload(resources, collections, settings);
      const validationErrors = validateExportPayload(payload);
      if (validationErrors.length > 0) {
        onNotify(validationErrors[0], 'error');
        return;
      }
      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      const filename = formatExportFilename();
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      onNotify(
        `Exported ${resources.length} resources and ${collections.length} collections to ${filename}.`,
        'success',
      );
    } catch {
      onNotify('Export failed. Unable to generate backup file.', 'error');
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* Appearance */}
      <section
        className="rounded-2xl border p-5 space-y-4"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div>
          <h3 className="text-[15px] font-semibold" style={{ color: 'var(--text-primary)' }}>
            Appearance
          </h3>
          <p className="text-[12.5px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Choose how CLIPVAULT looks on this device.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {(
            [
              { value: 'light', label: 'Light', icon: Sun },
              { value: 'dark', label: 'Dark', icon: Moon },
              { value: 'system', label: 'System', icon: Monitor },
            ] as { value: ThemeMode; label: string; icon: typeof Sun }[]
          ).map((option) => {
            const Icon = option.icon;
            const active = settings.theme === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => void onUpdateSettings({ ...settings, theme: option.value })}
                className="flex items-center justify-center gap-2 rounded-xl py-2.5 px-3 text-[13px] font-medium border cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--surface-secondary)',
                  borderColor: active ? 'var(--accent)' : 'transparent',
                  color: active ? 'var(--accent-text)' : 'var(--text-primary)',
                }}
              >
                <Icon className="w-4 h-4" />
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
          <div className="space-y-1.5">
            <label htmlFor="default-view" className="text-[12.5px] font-medium" style={{ color: 'var(--text-primary)' }}>
              Default library view
            </label>
            <select
              id="default-view"
              value={settings.defaultView}
              onChange={(e) =>
                void onUpdateSettings({ ...settings, defaultView: e.target.value as ViewMode })
              }
              className="w-full rounded-xl px-3 py-2 text-[13px] border outline-none cursor-pointer"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="grid">Grid View</option>
              <option value="list">List View</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="default-sort" className="text-[12.5px] font-medium" style={{ color: 'var(--text-primary)' }}>
              Default sort order
            </label>
            <select
              id="default-sort"
              value={settings.sortOrder}
              onChange={(e) =>
                void onUpdateSettings({ ...settings, sortOrder: e.target.value as SortOrder })
              }
              className="w-full rounded-xl px-3 py-2 text-[13px] border outline-none cursor-pointer"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </select>
          </div>
        </div>
      </section>

      {/* Data Control: Export & Import */}
      <section
        className="rounded-2xl border p-5 space-y-4"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div>
          <h3 className="text-[15px] font-semibold" style={{ color: 'var(--text-primary)' }}>
            Data Control & Backup
          </h3>
          <p className="text-[12.5px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Export a portable JSON backup with schema version 1, preserving IDs, tags, content, and collection links. Imports accept validated backups up to 25 MB.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[13.5px] font-semibold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export Vault (JSON)
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[13.5px] font-medium border cursor-pointer"
            style={{
              backgroundColor: 'var(--surface-secondary)',
              borderColor: 'var(--border)',
              color: 'var(--text-primary)',
            }}
          >
            <Upload className="w-4 h-4" />
            Import Backup (JSON)
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void onSelectImportFile(file);
              e.target.value = '';
            }}
          />
        </div>

        <div
          className="flex items-start gap-2.5 rounded-xl p-3.5 text-[12.5px] border"
          style={{
            backgroundColor: storageStatus.available ? 'var(--surface-secondary)' : 'var(--warning-soft)',
            borderColor: 'var(--border)',
            color: storageStatus.available ? 'var(--text-secondary)' : 'var(--warning)',
          }}
        >
          <Database className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <strong style={{ color: storageStatus.available ? 'var(--text-primary)' : 'var(--warning)' }}>
              {storageStatus.available ? 'IndexedDB Active' : 'In-Memory Fallback Active'}
            </strong>{' '}
            —{' '}
            {storageStatus.available
              ? `${resources.length} resources and ${collections.length} collections are stored locally in this browser. No data leaves your device.`
              : storageStatus.error ?? 'Changes will only persist for this tab session.'}
          </div>
        </div>
      </section>

      {/* Keyboard shortcuts */}
      <section
        className="rounded-2xl border p-5 space-y-3"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-2">
          <Keyboard className="w-4 h-4" style={{ color: 'var(--accent-text)' }} />
          <h3 className="text-[15px] font-semibold" style={{ color: 'var(--text-primary)' }}>
            Keyboard Shortcuts
          </h3>
        </div>
        <div className="divide-y text-[13px]" style={{ borderColor: 'var(--border)' }}>
          {[
            { label: 'Global Search', keys: 'Ctrl + K / ⌘ + K' },
            { label: 'Quick Capture', keys: 'Alt + N' },
            { label: 'Save Capture Form', keys: 'Ctrl + Enter / ⌘ + Enter' },
            { label: 'Close Modal / Drawer', keys: 'Esc' },
          ].map((row) => (
            <div key={row.label} className="flex items-center justify-between py-2.5 gap-3">
              <span style={{ color: 'var(--text-secondary)' }}>{row.label}</span>
              <kbd
                className="font-mono-code rounded-md px-2 py-0.5 text-[11.5px] border"
                style={{
                  backgroundColor: 'var(--surface-secondary)',
                  borderColor: 'var(--border)',
                  color: 'var(--text-primary)',
                }}
              >
                {row.keys}
              </kbd>
            </div>
          ))}
        </div>
      </section>

      {/* Sample data & Danger zone */}
      <section
        className="rounded-2xl border p-5 space-y-4"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-[14.5px] font-semibold" style={{ color: 'var(--text-primary)' }}>
              Sample Library
            </h3>
            <p className="text-[12.5px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              Populate example websites, GitHub repos, snippets, prompts, and notes to test features.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onLoadSampleLibrary()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-[13px] font-medium border cursor-pointer shrink-0"
            style={{
              backgroundColor: 'var(--surface-secondary)',
              borderColor: 'var(--border)',
              color: 'var(--text-primary)',
            }}
          >
            <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />
            Load Samples
          </button>
        </div>

        <div className="pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="text-[14.5px] font-semibold" style={{ color: 'var(--danger-text)' }}>
                Clear All Vault Data
              </h3>
              <p className="text-[12.5px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Permanently remove all resources, collections, and saved preferences from this browser.
              </p>
            </div>
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-[13px] font-medium border cursor-pointer shrink-0"
                style={{
                  borderColor: 'var(--danger)',
                  color: 'var(--danger-text)',
                  backgroundColor: 'transparent',
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Reset Vault
              </button>
            ) : (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded-xl px-3 py-1.5 text-[12.5px] font-medium border cursor-pointer"
                  style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onClearVault();
                    setConfirmClear(false);
                  }}
                  className="btn-danger inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[12.5px] font-semibold cursor-pointer"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Confirm Reset
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      <footer className="text-center text-[12px] py-2" style={{ color: 'var(--text-muted)' }}>
        CLIPVAULT v1.0 · Save it once. Find it anytime. · Local-first & profile-free.
      </footer>
    </div>
  );
}
