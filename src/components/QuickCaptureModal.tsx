import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Plus, Star, X, AlertCircle } from 'lucide-react';
import {
  CODE_LANGUAGES,
  RESOURCE_TYPES,
  type CodeLanguage,
  type Collection,
  type Resource,
  type ResourceInput,
  type ResourceType,
} from '../types/vault';
import { normalizeTags, validateResourceInput } from '../utils/validation';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { ResourceTypeIcon } from './ResourceMeta';

interface QuickCaptureModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (input: ResourceInput) => Promise<boolean>;
  collections: Collection[];
  existingTags: string[];
  editingResource?: Resource | null;
  defaultType?: ResourceType;
  defaultCollectionId?: string | null;
}

export function QuickCaptureModal({
  open,
  onClose,
  onSave,
  collections,
  existingTags,
  editingResource,
  defaultType = 'website',
  defaultCollectionId = null,
}: QuickCaptureModalProps) {
  const [type, setType] = useState<ResourceType>(defaultType);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [content, setContent] = useState('');
  const [language, setLanguage] = useState<CodeLanguage>('typescript');
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState('');
  const [collectionId, setCollectionId] = useState<string>('');
  const [isFavorite, setIsFavorite] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const titleInputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(open, dialogRef);

  useEffect(() => {
    if (!open) return;
    if (editingResource) {
      setType(editingResource.type);
      setTitle(editingResource.title);
      setUrl(editingResource.url ?? '');
      setDescription(editingResource.description);
      setContent(editingResource.content);
      setLanguage(editingResource.language ?? 'typescript');
      setTags([...editingResource.tags]);
      setTagDraft('');
      setCollectionId(editingResource.collectionId ?? '');
      setIsFavorite(editingResource.isFavorite);
    } else {
      setType(defaultType);
      setTitle('');
      setUrl('');
      setDescription('');
      setContent('');
      setLanguage('typescript');
      setTags([]);
      setTagDraft('');
      setCollectionId(defaultCollectionId ?? '');
      setIsFavorite(false);
    }
    setErrors({});
    setSaving(false);
    window.setTimeout(() => titleInputRef.current?.focus(), 60);
  }, [open, editingResource, defaultType, defaultCollectionId]);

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

  const suggestedTags = useMemo(() => {
    const q = tagDraft.trim().toLowerCase();
    return existingTags
      .filter((t) => !tags.includes(t) && (!q || t.includes(q)))
      .slice(0, 6);
  }, [existingTags, tags, tagDraft]);

  const commitTag = (raw: string) => {
    const parts = raw.split(',').map((p) => p.trim()).filter(Boolean);
    if (parts.length === 0) return;
    setTags((prev) => normalizeTags([...prev, ...parts]));
    setTagDraft('');
  };

  const removeTag = (target: string) => {
    setTags((prev) => prev.filter((t) => t !== target));
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const finalTags = tagDraft.trim() ? normalizeTags([...tags, ...tagDraft.split(',')]) : tags;
    const input: ResourceInput = {
      id: editingResource?.id,
      title: title.trim(),
      type,
      url: showUrlField ? url.trim() || undefined : undefined,
      description: description.trim(),
      content: showContentField ? content : '',
      language: type === 'code' ? language : undefined,
      tags: finalTags,
      collectionId: collectionId || null,
      isFavorite,
    };

    const validationErrors = validateResourceInput(input);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setSaving(true);
    const ok = await onSave(input);
    setSaving(false);
    if (ok) {
      onClose();
    } else {
      setErrors({ form: 'Could not save this resource. Please try again.' });
    }
  };

  const showUrlField = type === 'website' || type === 'github' || type === 'note';
  const showContentField = type === 'code' || type === 'prompt' || type === 'text' || type === 'note';
  const urlRequired = type === 'website' || type === 'github';

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="capture-modal-title"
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
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="relative z-10 w-full max-w-2xl rounded-2xl vault-modal-shadow overflow-hidden my-auto"
            style={{
              backgroundColor: 'var(--surface)',
              border: '1px solid var(--border)',
            }}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                void handleSubmit();
              }
            }}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between px-5 py-4 border-b"
              style={{ borderColor: 'var(--border)' }}
            >
              <div>
                <h2
                  id="capture-modal-title"
                  className="text-[16px] font-semibold tracking-tight"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {editingResource ? 'Edit Resource' : 'Quick Capture'}
                </h2>
                <p className="text-[12px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  {editingResource
                    ? 'Update details and save directly to your local vault.'
                    : 'Save it once. Stored locally in your browser.'}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsFavorite((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-medium cursor-pointer border"
                  style={{
                    borderColor: isFavorite ? 'var(--accent)' : 'var(--border)',
                    backgroundColor: isFavorite ? 'var(--accent-soft)' : 'transparent',
                    color: isFavorite ? 'var(--accent-text)' : 'var(--text-secondary)',
                  }}
                  aria-pressed={isFavorite}
                  title="Toggle favorite"
                >
                  <Star className={`w-3.5 h-3.5 ${isFavorite ? 'fill-current' : ''}`} />
                  <span className="hidden sm:inline">{isFavorite ? 'Favorited' : 'Favorite'}</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 rounded-lg cursor-pointer hover:opacity-80"
                  style={{ color: 'var(--text-secondary)' }}
                  aria-label="Close capture modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              {errors.form && (
                <div
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-[13px]"
                  style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger-text)' }}
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errors.form}</span>
                </div>
              )}

              {/* Resource type selector */}
              <div>
                <label className="block text-[12px] font-medium mb-2" style={{ color: 'var(--text-secondary)' }}>
                  Resource type
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {RESOURCE_TYPES.map((item) => {
                    const active = type === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => {
                          setType(item.value);
                          setErrors({});
                        }}
                        className="flex flex-col items-center justify-center gap-1 rounded-xl py-2.5 px-1.5 text-[12px] font-medium cursor-pointer border"
                        style={{
                          backgroundColor: active ? 'var(--accent-soft)' : 'var(--surface-secondary)',
                          borderColor: active ? 'var(--accent)' : 'transparent',
                          color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
                        }}
                      >
                        <ResourceTypeIcon type={item.value} className="w-4 h-4" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Title */}
              <div>
                <label
                  htmlFor="capture-title"
                  className="block text-[12px] font-medium mb-1.5"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Title <span style={{ color: 'var(--danger-text)' }}>*</span>
                </label>
                <input
                  ref={titleInputRef}
                  id="capture-title"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (errors.title) setErrors((p) => ({ ...p, title: '' }));
                  }}
                  placeholder={
                    type === 'website'
                      ? 'e.g., Stripe API Design Guide'
                      : type === 'github'
                        ? 'e.g., vitejs/vite'
                        : type === 'code'
                          ? 'e.g., Debounced Search Hook'
                          : type === 'prompt'
                            ? 'e.g., Code Review Checklist Prompt'
                            : 'Give this entry a clear title'
                  }
                  className="w-full rounded-xl px-3.5 py-2.5 text-[14px] border outline-none"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: errors.title ? 'var(--danger)' : 'var(--border)',
                    color: 'var(--text-primary)',
                  }}
                />
                {errors.title && (
                  <p className="mt-1 text-[12px]" style={{ color: 'var(--danger-text)' }}>
                    {errors.title}
                  </p>
                )}
              </div>

              {/* URL */}
              {showUrlField && (
                <div>
                  <label
                    htmlFor="capture-url"
                    className="block text-[12px] font-medium mb-1.5"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {type === 'github' ? 'GitHub Repository URL' : 'URL'}{' '}
                    {urlRequired ? (
                      <span style={{ color: 'var(--danger-text)' }}>*</span>
                    ) : (
                      <span className="font-normal" style={{ color: 'var(--text-muted)' }}>
                        (optional)
                      </span>
                    )}
                  </label>
                  <input
                    id="capture-url"
                    type="text"
                    value={url}
                    onChange={(e) => {
                      setUrl(e.target.value);
                      if (errors.url) setErrors((p) => ({ ...p, url: '' }));
                    }}
                    placeholder={
                      type === 'github'
                        ? 'https://github.com/owner/repository'
                        : 'https://example.com/article'
                    }
                    className="w-full rounded-xl px-3.5 py-2.5 text-[14px] border outline-none"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: errors.url ? 'var(--danger)' : 'var(--border)',
                      color: 'var(--text-primary)',
                    }}
                  />
                  {errors.url && (
                    <p className="mt-1 text-[12px]" style={{ color: 'var(--danger-text)' }}>
                      {errors.url}
                    </p>
                  )}
                </div>
              )}

              {/* Programming language for code */}
              {type === 'code' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="capture-language"
                      className="block text-[12px] font-medium mb-1.5"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      Programming language <span style={{ color: 'var(--danger-text)' }}>*</span>
                    </label>
                    <select
                      id="capture-language"
                      value={language}
                      onChange={(e) => setLanguage(e.target.value as CodeLanguage)}
                      className="w-full rounded-xl px-3 py-2.5 text-[14px] border outline-none cursor-pointer"
                      style={{
                        backgroundColor: 'var(--surface)',
                        borderColor: errors.language ? 'var(--danger)' : 'var(--border)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {CODE_LANGUAGES.map((lang) => (
                        <option key={lang.value} value={lang.value}>
                          {lang.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="capture-collection-code"
                      className="block text-[12px] font-medium mb-1.5"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      Collection
                    </label>
                    <select
                      id="capture-collection-code"
                      value={collectionId}
                      onChange={(e) => setCollectionId(e.target.value)}
                      className="w-full rounded-xl px-3 py-2.5 text-[14px] border outline-none cursor-pointer"
                      style={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--border)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <option value="">Unassigned</option>
                      {collections.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Content */}
              {showContentField && (
                <div>
                  <label
                    htmlFor="capture-content"
                    className="block text-[12px] font-medium mb-1.5"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {type === 'code'
                      ? 'Code snippet'
                      : type === 'prompt'
                        ? 'Prompt text'
                        : type === 'text'
                          ? 'Text content'
                          : 'Note body'}{' '}
                    {type === 'code' && <span style={{ color: 'var(--danger-text)' }}>*</span>}
                  </label>
                  <textarea
                    id="capture-content"
                    rows={type === 'code' ? 7 : 5}
                    value={content}
                    onChange={(e) => {
                      setContent(e.target.value);
                      if (errors.content) setErrors((p) => ({ ...p, content: '' }));
                    }}
                    spellCheck={type !== 'code'}
                    placeholder={
                      type === 'code'
                        ? 'Paste your code snippet here...'
                        : type === 'prompt'
                          ? 'Write or paste your AI prompt template...'
                          : type === 'text'
                            ? 'Paste a quote, excerpt, or copied snippet...'
                            : 'Write your notes, takeaways, or summary...'
                    }
                    className={`w-full rounded-xl px-3.5 py-2.5 text-[13px] border outline-none resize-y leading-relaxed ${
                      type === 'code' ? 'font-mono-code' : ''
                    }`}
                    style={{
                      backgroundColor: type === 'code' ? 'var(--code-bg)' : 'var(--surface)',
                      borderColor: errors.content ? 'var(--danger)' : 'var(--border)',
                      color: type === 'code' ? 'var(--code-text)' : 'var(--text-primary)',
                    }}
                  />
                  {errors.content && (
                    <p className="mt-1 text-[12px]" style={{ color: 'var(--danger-text)' }}>
                      {errors.content}
                    </p>
                  )}
                </div>
              )}

              {/* Description */}
              <div>
                <label
                  htmlFor="capture-description"
                  className="block text-[12px] font-medium mb-1.5"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Description{' '}
                  <span className="font-normal" style={{ color: 'var(--text-muted)' }}>
                    (optional context)
                  </span>
                </label>
                <textarea
                  id="capture-description"
                  rows={2}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    if (errors.description) setErrors((p) => ({ ...p, description: '' }));
                  }}
                  placeholder="Why is this worth remembering?"
                  className="w-full rounded-xl px-3.5 py-2 text-[14px] border outline-none resize-none"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: errors.description ? 'var(--danger)' : 'var(--border)',
                    color: 'var(--text-primary)',
                  }}
                />
                {errors.description && (
                  <p className="mt-1 text-[12px]" style={{ color: 'var(--danger-text)' }}>
                    {errors.description}
                  </p>
                )}
              </div>

              {/* Tags + Collection row */}
              <div className={`grid grid-cols-1 ${type !== 'code' ? 'sm:grid-cols-2' : ''} gap-3`}>
                <div>
                  <label
                    htmlFor="capture-tags"
                    className="block text-[12px] font-medium mb-1.5"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    Tags
                  </label>
                  <div
                    className="flex flex-wrap items-center gap-1.5 rounded-xl px-2.5 py-2 border min-h-[42px]"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--border)',
                    }}
                  >
                    {tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[12px] font-medium"
                        style={{
                          backgroundColor: 'var(--surface-secondary)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        #{tag}
                        <button
                          type="button"
                          onClick={() => removeTag(tag)}
                          className="cursor-pointer opacity-60 hover:opacity-100"
                          aria-label={`Remove tag ${tag}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                    <input
                      id="capture-tags"
                      type="text"
                      value={tagDraft}
                      onChange={(e) => setTagDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ',') {
                          e.preventDefault();
                          commitTag(tagDraft);
                        } else if (e.key === 'Backspace' && !tagDraft && tags.length > 0) {
                          setTags((prev) => prev.slice(0, -1));
                        }
                      }}
                      onBlur={() => {
                        if (tagDraft.trim()) commitTag(tagDraft);
                      }}
                      placeholder={tags.length === 0 ? 'Add tags (press Enter)' : 'Add tag...'}
                      className="flex-1 min-w-[110px] bg-transparent text-[13px] outline-none"
                      style={{ color: 'var(--text-primary)' }}
                    />
                  </div>
                  {suggestedTags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {suggestedTags.map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => commitTag(st)}
                          className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] cursor-pointer hover:opacity-80"
                          style={{
                            backgroundColor: 'var(--surface-secondary)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          <Plus className="w-2.5 h-2.5" />
                          {st}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {type !== 'code' && (
                  <div>
                    <label
                      htmlFor="capture-collection"
                      className="block text-[12px] font-medium mb-1.5"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      Collection
                    </label>
                    <select
                      id="capture-collection"
                      value={collectionId}
                      onChange={(e) => setCollectionId(e.target.value)}
                      className="w-full rounded-xl px-3 py-2.5 text-[14px] border outline-none cursor-pointer h-[42px]"
                      style={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--border)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <option value="">Unassigned</option>
                      {collections.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div
                className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t"
                style={{ borderColor: 'var(--border)' }}
              >
                <span className="text-[11px] hidden sm:inline" style={{ color: 'var(--text-muted)' }}>
                  Press Ctrl+Enter (Cmd+Enter) to save
                </span>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-xl px-4 py-2 text-[13px] font-medium cursor-pointer border"
                    style={{
                      borderColor: 'var(--border)',
                      color: 'var(--text-secondary)',
                      backgroundColor: 'transparent',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="btn-primary rounded-xl px-4 py-2 text-[13px] font-semibold cursor-pointer"
                  >
                    {saving ? 'Saving...' : editingResource ? 'Save changes' : 'Save to vault'}
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
