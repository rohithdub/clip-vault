import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, AlertTriangle, CheckCircle2, FileJson, X } from 'lucide-react';
import type { ImportValidationResult, VaultExportPayload } from '../types/vault';
import { useDialogFocus } from '../hooks/useDialogFocus';

interface ImportModalProps {
  result: ImportValidationResult | null;
  fileName: string;
  existingResourceCount: number;
  existingCollectionCount: number;
  onClose: () => void;
  onConfirmImport: (payload: VaultExportPayload, mode: 'merge' | 'replace') => Promise<void>;
}

export function ImportModal({
  result,
  fileName,
  existingResourceCount,
  existingCollectionCount,
  onClose,
  onConfirmImport,
}: ImportModalProps) {
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [confirmReplaceChecked, setConfirmReplaceChecked] = useState(false);
  const [importing, setImporting] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(Boolean(result), dialogRef);

  useEffect(() => {
    setMode('merge');
    setConfirmReplaceChecked(false);
    setImporting(false);
  }, [result]);

  useEffect(() => {
    if (!result) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [result, onClose]);

  const hasExistingData = existingResourceCount > 0 || existingCollectionCount > 0;
  const canImport =
    Boolean(result?.valid && result.payload) &&
    (mode === 'merge' || !hasExistingData || confirmReplaceChecked);

  return (
    <AnimatePresence>
      {result && (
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
            onClick={onClose}
          />
          <motion.div
            ref={dialogRef}
            tabIndex={-1}
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 w-full max-w-lg rounded-2xl vault-modal-shadow overflow-hidden"
            style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)' }}
          >
            <div
              className="flex items-center justify-between px-5 py-4 border-b"
              style={{ borderColor: 'var(--border)' }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <FileJson className="w-5 h-5 shrink-0" style={{ color: 'var(--accent-text)' }} />
                <div className="min-w-0">
                  <h2 className="text-[16px] font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                    Import Backup
                  </h2>
                  <p className="text-[12px] truncate" style={{ color: 'var(--text-secondary)' }}>
                    {fileName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg cursor-pointer"
                style={{ color: 'var(--text-secondary)' }}
                aria-label="Close import dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
              {!result.valid ? (
                <div
                  className="rounded-xl p-4 space-y-2 border"
                  style={{
                    backgroundColor: 'var(--danger-soft)',
                    borderColor: 'var(--danger)',
                    color: 'var(--danger-text)',
                  }}
                >
                  <div className="flex items-center gap-2 font-semibold text-[13.5px]">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>Invalid backup file — import blocked</span>
                  </div>
                  <ul className="list-disc pl-5 text-[12.5px] space-y-1">
                    {result.errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <>
                  <div
                    className="rounded-xl p-3.5 border flex items-start gap-2.5"
                    style={{
                      backgroundColor: 'var(--success-soft)',
                      borderColor: 'var(--border)',
                      color: 'var(--success)',
                    }}
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <div className="text-[13px] leading-snug">
                      <strong>Schema v{result.payload!.schemaVersion} validated.</strong> Found{' '}
                      {result.payload!.resources.length} resources and{' '}
                      {result.payload!.collections.length} collections.
                    </div>
                  </div>

                  {result.warnings.length > 0 && (
                    <div
                      className="rounded-xl p-3 border space-y-1"
                      style={{
                        backgroundColor: 'var(--warning-soft)',
                        borderColor: 'var(--border)',
                        color: 'var(--warning)',
                      }}
                    >
                      <div className="flex items-center gap-1.5 text-[12.5px] font-semibold">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>Warnings ({result.warnings.length})</span>
                      </div>
                      <ul className="list-disc pl-5 text-[12px] space-y-0.5 max-h-24 overflow-y-auto">
                        {result.warnings.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="space-y-2">
                    <span className="block text-[12px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                      Import strategy
                    </span>
                    <label
                      className="flex items-start gap-3 rounded-xl p-3 border cursor-pointer"
                      style={{
                        borderColor: mode === 'merge' ? 'var(--accent)' : 'var(--border)',
                        backgroundColor: mode === 'merge' ? 'var(--accent-soft)' : 'transparent',
                      }}
                    >
                      <input
                        type="radio"
                        name="import-mode"
                        checked={mode === 'merge'}
                        onChange={() => {
                          setMode('merge');
                          setConfirmReplaceChecked(false);
                        }}
                        className="mt-1"
                      />
                      <div>
                        <div className="text-[13px] font-medium" style={{ color: 'var(--text-primary)' }}>
                          Merge with existing vault (Recommended)
                        </div>
                        <div className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>
                          Keeps your existing {existingResourceCount} resources and{' '}
                          {existingCollectionCount} collections.
                          {result.duplicateResourceCount > 0 || result.duplicateCollectionCount > 0
                            ? ` Matching IDs (${result.duplicateResourceCount} resources, ${result.duplicateCollectionCount} collections) will be updated.`
                            : ' Adds all imported items while preserving IDs and relationships.'}
                        </div>
                      </div>
                    </label>

                    <label
                      className="flex items-start gap-3 rounded-xl p-3 border cursor-pointer"
                      style={{
                        borderColor: mode === 'replace' ? 'var(--danger)' : 'var(--border)',
                        backgroundColor: mode === 'replace' ? 'var(--danger-soft)' : 'transparent',
                      }}
                    >
                      <input
                        type="radio"
                        name="import-mode"
                        checked={mode === 'replace'}
                        onChange={() => setMode('replace')}
                        className="mt-1"
                      />
                      <div>
                        <div className="text-[13px] font-medium" style={{ color: 'var(--danger-text)' }}>
                          Replace entire vault
                        </div>
                        <div className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>
                          Overwrites all current data ({existingResourceCount} resources,{' '}
                          {existingCollectionCount} collections) with the contents of this file.
                        </div>
                      </div>
                    </label>
                  </div>

                  {mode === 'replace' && hasExistingData && (
                    <label
                      className="flex items-center gap-2.5 text-[12.5px] cursor-pointer select-none px-1"
                      style={{ color: 'var(--danger-text)' }}
                    >
                      <input
                        type="checkbox"
                        checked={confirmReplaceChecked}
                        onChange={(e) => setConfirmReplaceChecked(e.target.checked)}
                      />
                      <span>
                        I understand this will permanently overwrite my current vault
                        ({existingResourceCount} resources, {existingCollectionCount} collections).
                      </span>
                    </label>
                  )}
                </>
              )}
            </div>

            <div
              className="flex justify-end gap-2 px-5 py-3.5 border-t"
              style={{ borderColor: 'var(--border)' }}
            >
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2 text-[13px] font-medium cursor-pointer border"
                style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
              >
                {result.valid ? 'Cancel' : 'Close'}
              </button>
              {result.valid && result.payload && (
                <button
                  type="button"
                  disabled={!canImport || importing}
                  onClick={async () => {
                    setImporting(true);
                    await onConfirmImport(result.payload!, mode);
                    setImporting(false);
                    onClose();
                  }}
                  className={`${
                    mode === 'replace' ? 'btn-danger' : 'btn-primary'
                  } rounded-xl px-4 py-2 text-[13px] font-semibold cursor-pointer`}
                >
                  {importing
                    ? 'Importing...'
                    : mode === 'replace'
                      ? 'Replace vault'
                      : 'Merge backup'}
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
