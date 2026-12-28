import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, X } from 'lucide-react';
import { COLLECTION_COLORS, type Collection, type CollectionInput } from '../types/vault';
import { validateCollectionInput } from '../utils/validation';
import { useDialogFocus } from '../hooks/useDialogFocus';

interface CollectionModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (input: CollectionInput) => Promise<boolean>;
  editingCollection?: Collection | null;
}

export function CollectionModal({
  open,
  onClose,
  onSave,
  editingCollection,
}: CollectionModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState<string>(COLLECTION_COLORS[0].hex);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(open, dialogRef);

  useEffect(() => {
    if (!open) return;
    if (editingCollection) {
      setName(editingCollection.name);
      setDescription(editingCollection.description);
      setColor(editingCollection.color);
    } else {
      setName('');
      setDescription('');
      setColor(COLLECTION_COLORS[0].hex);
    }
    setErrors({});
    setSaving(false);
  }, [open, editingCollection]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateCollectionInput(name, description, color);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setSaving(true);
    const ok = await onSave({
      id: editingCollection?.id,
      name: name.trim(),
      description: description.trim(),
      color,
    });
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="collection-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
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
            className="relative z-10 w-full max-w-md rounded-2xl vault-modal-shadow overflow-hidden"
            style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)' }}
          >
            <div
              className="flex items-center justify-between px-5 py-4 border-b"
              style={{ borderColor: 'var(--border)' }}
            >
              <h2
                id="collection-modal-title"
                className="text-[16px] font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                {editingCollection ? 'Edit Collection' : 'New Collection'}
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="p-1 rounded-lg cursor-pointer"
                style={{ color: 'var(--text-secondary)' }}
                aria-label="Close collection modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div>
                <label
                  htmlFor="col-name"
                  className="block text-[12px] font-medium mb-1.5"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Name <span style={{ color: 'var(--danger-text)' }}>*</span>
                </label>
                <input
                  id="col-name"
                  type="text"
                  autoFocus
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errors.name) setErrors((p) => ({ ...p, name: '' }));
                  }}
                  placeholder="e.g., System Design"
                  className="w-full rounded-xl px-3.5 py-2.5 text-[14px] border outline-none"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: errors.name ? 'var(--danger)' : 'var(--border)',
                    color: 'var(--text-primary)',
                  }}
                />
                {errors.name && (
                  <p className="mt-1 text-[12px]" style={{ color: 'var(--danger-text)' }}>
                    {errors.name}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="col-desc"
                  className="block text-[12px] font-medium mb-1.5"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Description
                </label>
                <textarea
                  id="col-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What belongs in this collection?"
                  className="w-full rounded-xl px-3.5 py-2 text-[14px] border outline-none resize-none"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: errors.description ? 'var(--danger)' : 'var(--border)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <div>
                <span className="block text-[12px] font-medium mb-2" style={{ color: 'var(--text-primary)' }}>
                  Color indicator
                </span>
                <div className="flex flex-wrap gap-2">
                  {COLLECTION_COLORS.map((swatch) => {
                    const selected = color.toLowerCase() === swatch.hex.toLowerCase();
                    return (
                      <button
                        key={swatch.hex}
                        type="button"
                        onClick={() => setColor(swatch.hex)}
                        title={swatch.name}
                        aria-label={`Color ${swatch.name}`}
                        aria-pressed={selected}
                        className="w-7 h-7 rounded-full cursor-pointer transition-transform"
                        style={{
                          backgroundColor: swatch.hex,
                          boxShadow: selected
                            ? '0 0 0 2px var(--surface), 0 0 0 4px var(--accent)'
                            : 'none',
                          transform: selected ? 'scale(1.06)' : 'scale(1)',
                        }}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl px-4 py-2 text-[13px] font-medium cursor-pointer border"
                  style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="btn-primary rounded-xl px-4 py-2 text-[13px] font-semibold cursor-pointer"
                >
                  {saving ? 'Saving...' : editingCollection ? 'Save changes' : 'Create collection'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

interface DeleteCollectionModalProps {
  collection: Collection | null;
  resourceCount: number;
  onClose: () => void;
  onConfirm: (collectionId: string, mode: 'unassign' | 'delete-resources') => Promise<void>;
}

export function DeleteCollectionModal({
  collection,
  resourceCount,
  onClose,
  onConfirm,
}: DeleteCollectionModalProps) {
  const [mode, setMode] = useState<'unassign' | 'delete-resources'>('unassign');
  const [busy, setBusy] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(Boolean(collection), dialogRef);

  useEffect(() => {
    if (collection) {
      setMode('unassign');
      setBusy(false);
    }
  }, [collection]);

  useEffect(() => {
    if (!collection) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [collection, onClose]);

  return (
    <AnimatePresence>
      {collection && (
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
            className="relative z-10 w-full max-w-md rounded-2xl vault-modal-shadow p-5 space-y-4"
            style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)' }}
          >
            <div className="flex items-start gap-3">
              <div
                className="p-2 rounded-xl shrink-0"
                style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger-text)' }}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-[16px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Delete “{collection.name}”?
                </h2>
                <p className="text-[13px] mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {resourceCount === 0
                    ? 'This collection is empty and can be safely removed.'
                    : `This collection currently holds ${resourceCount} ${
                        resourceCount === 1 ? 'resource' : 'resources'
                      }. Choose what should happen to them:`}
                </p>
              </div>
            </div>

            {resourceCount > 0 && (
              <div className="space-y-2">
                <label
                  className="flex items-start gap-3 rounded-xl p-3 border cursor-pointer"
                  style={{
                    borderColor: mode === 'unassign' ? 'var(--accent)' : 'var(--border)',
                    backgroundColor: mode === 'unassign' ? 'var(--accent-soft)' : 'transparent',
                  }}
                >
                  <input
                    type="radio"
                    name="delete-col-mode"
                    checked={mode === 'unassign'}
                    onChange={() => setMode('unassign')}
                    className="mt-1"
                  />
                  <div>
                    <div className="text-[13px] font-medium" style={{ color: 'var(--text-primary)' }}>
                      Keep resources (Recommended)
                    </div>
                    <div className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>
                      Move all {resourceCount} items to Unassigned so nothing is lost.
                    </div>
                  </div>
                </label>

                <label
                  className="flex items-start gap-3 rounded-xl p-3 border cursor-pointer"
                  style={{
                    borderColor: mode === 'delete-resources' ? 'var(--danger)' : 'var(--border)',
                    backgroundColor: mode === 'delete-resources' ? 'var(--danger-soft)' : 'transparent',
                  }}
                >
                  <input
                    type="radio"
                    name="delete-col-mode"
                    checked={mode === 'delete-resources'}
                    onChange={() => setMode('delete-resources')}
                    className="mt-1"
                  />
                  <div>
                    <div className="text-[13px] font-medium" style={{ color: 'var(--danger-text)' }}>
                      Also delete all {resourceCount} resources
                    </div>
                    <div className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>
                      Permanently deletes every item assigned to this collection.
                    </div>
                  </div>
                </label>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2 text-[13px] font-medium cursor-pointer border"
                style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  await onConfirm(collection.id, resourceCount > 0 ? mode : 'unassign');
                  setBusy(false);
                  onClose();
                }}
                className="btn-danger rounded-xl px-4 py-2 text-[13px] font-semibold cursor-pointer"
              >
                {busy ? 'Deleting...' : 'Delete collection'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
