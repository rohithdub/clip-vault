import { useMemo, useState } from 'react';
import { Check, Copy, AlertCircle } from 'lucide-react';
import type { CodeLanguage } from '../types/vault';
import { getLanguageLabel, highlightCode } from '../utils/highlight';
import { copyToClipboard } from '../utils/clipboard';

interface CodeBlockProps {
  code: string;
  language?: CodeLanguage;
  compact?: boolean;
  onNotify?: (message: string, variant?: 'success' | 'error' | 'info') => void;
}

export function CodeBlock({ code, language, compact = false, onNotify }: CodeBlockProps) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');

  const highlightedHtml = useMemo(
    () => highlightCode(code, language),
    [code, language],
  );

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const res = await copyToClipboard(code);
    if (res.ok) {
      setCopyState('copied');
      onNotify?.('Code copied to clipboard.', 'success');
      window.setTimeout(() => setCopyState('idle'), 1800);
    } else {
      setCopyState('error');
      onNotify?.(res.error ?? 'Failed to copy code.', 'error');
      window.setTimeout(() => setCopyState('idle'), 2400);
    }
  };

  return (
    <div className="code-block overflow-hidden rounded-lg">
      <div
        className="flex items-center justify-between px-3 py-1.5 border-b text-[11px]"
        style={{
          backgroundColor: 'var(--surface-secondary)',
          borderColor: 'var(--border)',
          color: 'var(--text-secondary)',
        }}
      >
        <span className="font-mono-code font-medium tracking-tight">
          {getLanguageLabel(language)}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium cursor-pointer hover:opacity-90"
          style={{
            color:
              copyState === 'copied'
                ? 'var(--success)'
                : copyState === 'error'
                  ? 'var(--danger-text)'
                  : 'var(--text-primary)',
            backgroundColor: 'var(--surface)',
            border: '1px solid var(--border)',
          }}
          aria-label="Copy code snippet"
        >
          {copyState === 'copied' ? (
            <>
              <Check className="w-3 h-3" />
              <span>Copied</span>
            </>
          ) : copyState === 'error' ? (
            <>
              <AlertCircle className="w-3 h-3" />
              <span>Failed</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre
        className={`font-mono-code m-0 overflow-x-auto leading-relaxed ${
          compact ? 'p-3 text-[12px] max-h-40' : 'p-4 text-[13px] max-h-[52vh]'
        }`}
      >
        {/* Output is tokenized and strictly HTML-escaped by highlight.js */}
        <code dangerouslySetInnerHTML={{ __html: highlightedHtml }} />
      </pre>
    </div>
  );
}
