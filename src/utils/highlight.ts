import hljs from 'highlight.js/lib/core';
import python from 'highlight.js/lib/languages/python';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import c from 'highlight.js/lib/languages/c';
import cpp from 'highlight.js/lib/languages/cpp';
import xml from 'highlight.js/lib/languages/xml';
import css from 'highlight.js/lib/languages/css';
import java from 'highlight.js/lib/languages/java';
import sql from 'highlight.js/lib/languages/sql';
import bash from 'highlight.js/lib/languages/bash';
import type { CodeLanguage } from '../types/vault';

hljs.registerLanguage('python', python);
hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('c', c);
hljs.registerLanguage('cpp', cpp);
hljs.registerLanguage('html', xml);
hljs.registerLanguage('css', css);
hljs.registerLanguage('java', java);
hljs.registerLanguage('sql', sql);
hljs.registerLanguage('bash', bash);

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const HIGHLIGHT_CACHE_LIMIT = 250;
const highlightCache = new Map<string, string>();

/**
 * Safely highlights code strictly as escaped HTML spans without executing code.
 * Saved HTML is tokenized and escaped by highlight.js rather than rendered as markup.
 * Uses a bounded cache to avoid redundant tokenization across view switches (AUD-09).
 */
export function highlightCode(code: string, language?: CodeLanguage): string {
  if (!code) return '';
  const langKey = language ?? 'other';
  const cacheKey = `${langKey}:${code.length}:${code.slice(0, 64)}:${code.slice(-32)}:${code}`;
  const cached = highlightCache.get(cacheKey);
  if (cached !== undefined) {
    return cached;
  }

  let output: string;
  if (!language || language === 'other') {
    output = escapeHtml(code);
  } else {
    try {
      output = hljs.highlight(code, { language, ignoreIllegals: true }).value;
    } catch {
      output = escapeHtml(code);
    }
  }

  if (highlightCache.size >= HIGHLIGHT_CACHE_LIMIT) {
    const oldestKey = highlightCache.keys().next().value;
    if (oldestKey !== undefined) {
      highlightCache.delete(oldestKey);
    }
  }
  highlightCache.set(cacheKey, output);
  return output;
}

export function getLanguageLabel(language?: CodeLanguage): string {
  switch (language) {
    case 'python':
      return 'Python';
    case 'javascript':
      return 'JavaScript';
    case 'typescript':
      return 'TypeScript';
    case 'c':
      return 'C';
    case 'cpp':
      return 'C++';
    case 'html':
      return 'HTML';
    case 'css':
      return 'CSS';
    case 'java':
      return 'Java';
    case 'sql':
      return 'SQL';
    case 'bash':
      return 'Bash';
    default:
      return 'Plain Text';
  }
}
