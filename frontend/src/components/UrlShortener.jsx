import { useEffect, useRef, useState } from 'react';
import { Link2, Copy, Check, AlertCircle, Loader2, Lock, Sparkles } from 'lucide-react';
import { shortenUrl } from '../api';
import { isHttpUrl, isReservedCode } from '../utils';

const RECENT_KEY = 'shorty:recent';
const RECENT_MAX = 5;

function loadRecent() {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}

function saveRecent(items) {
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(items.slice(0, RECENT_MAX))); } catch { /* ignore */ }
}

const card = {
  background: 'var(--glass)',
  backdropFilter: 'blur(24px) saturate(180%)',
  WebkitBackdropFilter: 'blur(24px) saturate(180%)',
  border: '1px solid var(--glass-border)',
  boxShadow: 'var(--shadow-lg)',
  borderRadius: '24px',
};

const inputStyle = {
  background: 'var(--bg-elevated)',
  color: 'var(--fg)',
  border: '1px solid var(--border)',
  borderRadius: '12px',
  boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
};

export default function UrlShortener() {
  const [url, setUrl] = useState('');
  const [alias, setAlias] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [shortUrl, setShortUrl] = useState(null);
  const [isCopied, setIsCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [recent, setRecent] = useState(loadRecent);
  const requestRef = useRef(null);
  const copyTimerRef = useRef(null);
  const shortUrlRef = useRef(null);
  useEffect(() => {
    shortUrlRef.current = shortUrl;
  }, [shortUrl]);

  useEffect(() => () => {
    requestRef.current?.abort();
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setIsCopied(false);

    if (!url.trim()) {
      setError('Please enter a valid URL');
      return;
    }

    if (!isHttpUrl(url.trim())) {
      setError('Please enter a valid HTTP(S) URL (e.g., https://example.com)');
      return;
    }

    if (alias.trim() && !/^[A-Za-z0-9_-]{3,64}$/.test(alias.trim())) {
      setError('Alias must be 3-64 characters using letters, numbers, hyphens, or underscores.');
      return;
    }
    if (alias.trim() && isReservedCode(alias.trim())) {
      setError('That alias is reserved. Please choose another.');
      return;
    }

    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    const focusTarget = document.activeElement;
    setIsLoading(true);

    try {
      const data = await shortenUrl(url.trim(), alias, password, controller.signal);
      if (controller.signal.aborted) return;
      setShortUrl(data.short_url);
      setStatusMessage(`Short link created: ${data.short_url}`);
      setUrl('');
      setAlias('');
      setPassword('');
      setRecent((prev) => {
        const next = [data.short_url, ...prev.filter((x) => x !== data.short_url)].slice(0, RECENT_MAX);
        saveRecent(next);
        return next;
      });
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(err.message);
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
        if (focusTarget?.isConnected) focusTarget.focus();
      }
    }
  };

  const copyToClipboard = async () => {
    if (!shortUrl) return;
    const value = shortUrl;
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        copied = true;
      }
    } catch {
      // Fall through to the legacy copy path.
    }
    if (!copied) {
      const textarea = document.createElement('textarea');
      try {
        textarea.value = value;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      } finally {
        textarea.remove();
      }
    }
    if (shortUrlRef.current !== value) return;
    setIsCopied(copied);
    if (copied) {
      copyTimerRef.current = setTimeout(() => setIsCopied(false), 2000);
    } else {
      setError('Could not copy the link. Select it and copy manually.');
    }
  };

  return (
    <div className="w-full max-w-xl mx-auto">
      <p className="sr-only" aria-live="polite">{statusMessage}</p>
      <div style={card} className="overflow-hidden">
        {/* Header */}
        <div className="px-6 sm:px-8 pt-7 pb-5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg, var(--accent), #5ac8fa)', color: '#fff', boxShadow: '0 4px 12px rgba(0,113,227,0.3)' }}>
            <Link2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Shorten a link</h2>
            <p className="text-sm" style={{ color: 'var(--muted)' }}>Clean, memorable links in seconds.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="px-6 sm:px-8 pb-6 space-y-5">
          <fieldset disabled={isLoading} className="space-y-5">
            <div>
              <label htmlFor="url" className="block text-sm font-medium mb-2" style={{ color: 'var(--fg)' }}>
                Destination URL
              </label>
              <input
                id="url"
                type="url"
                maxLength={2048}
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com/very-long-url"
                className="w-full px-4 py-3.5 text-base outline-none transition-all duration-200 focus:ring-4"
                style={{ ...inputStyle, '--tw-ring-color': 'rgba(0,113,227,0.18)' }}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="alias" className="block text-sm font-medium mb-2" style={{ color: 'var(--fg)' }}>
                  Custom alias <span className="font-normal" style={{ color: 'var(--muted)' }}>(optional)</span>
                </label>
                <div className="flex">
                  <span className="px-3.5 py-3.5 text-base rounded-l-xl border border-r-0 flex items-center" style={{ background: 'var(--bg)', color: 'var(--muted)', borderColor: 'var(--border)' }}>/</span>
                  <input
                    id="alias"
                    type="text"
                    maxLength={64}
                    value={alias}
                    onChange={(e) => setAlias(e.target.value)}
                    placeholder="my-name"
                    className="w-full px-4 py-3.5 text-base outline-none transition-all duration-200 rounded-r-xl border border-l-0 focus:ring-4"
                    style={{ ...inputStyle, borderRadius: '0 12px 12px 0', '--tw-ring-color': 'rgba(0,113,227,0.18)' }}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium mb-2" style={{ color: 'var(--fg)' }}>
                  Password <span className="font-normal" style={{ color: 'var(--muted)' }}>(optional)</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
                  <input
                    id="password"
                    type="password"
                    maxLength={128}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Leave blank for public"
                    className="w-full pl-10 pr-4 py-3.5 text-base outline-none transition-all duration-200 focus:ring-4"
                    style={{ ...inputStyle, '--tw-ring-color': 'rgba(0,113,227,0.18)' }}
                  />
                </div>
              </div>
            </div>

            {error && (
              <div role="alert" className="flex items-start gap-3 px-4 py-3.5 rounded-2xl text-sm" style={{ background: 'rgba(255,59,48,0.10)', color: '#ff3b30', border: '1px solid rgba(255,59,48,0.25)' }}>
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <p className="leading-relaxed">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex items-center justify-center gap-2 py-4 px-6 text-base font-semibold rounded-2xl transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.98]"
              style={{ background: 'var(--accent)', color: 'var(--accent-fg)', boxShadow: '0 4px 14px rgba(0,113,227,0.35)' }}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Shortening…
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5" />
                  Shorten URL
                </>
              )}
            </button>
          </fieldset>
        </form>

        {shortUrl && (
          <div className="mx-6 sm:mx-8 mb-6 px-5 py-4 rounded-2xl flex flex-col sm:flex-row sm:items-center gap-3 animate-in fade-in slide-in-from-bottom-2 duration-300"
            style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', boxShadow: 'var(--shadow)' }} aria-live="polite">
            <a
              href={shortUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 text-base font-medium truncate hover:underline"
              style={{ color: 'var(--accent)' }}
            >
              {shortUrl}
            </a>
            <button
              type="button"
              onClick={copyToClipboard}
              className="shrink-0 px-4 py-2 text-sm font-medium rounded-xl transition-all duration-200 active:scale-95"
              style={isCopied
                ? { background: 'rgba(52,199,89,0.15)', color: '#34c759', border: '1px solid rgba(52,199,89,0.3)' }
                : { background: 'var(--bg)', color: 'var(--fg)', border: '1px solid var(--border)' }}
            >
              {isCopied ? (
                <span className="flex items-center gap-1.5"><Check className="w-4 h-4" /> Copied</span>
              ) : (
                <span className="flex items-center gap-1.5"><Copy className="w-4 h-4" /> Copy</span>
              )}
            </button>
          </div>
        )}

        {recent.length > 0 && (
          <div className="px-6 sm:px-8 pb-7">
            <p className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: 'var(--muted)' }}>Recent (this browser)</p>
            <ul className="space-y-2">
              {recent.map((item) => (
                <li key={item} className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl transition-colors hover:bg-black/5 dark:hover:bg-white/5" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)' }}>
                  <a href={item} target="_blank" rel="noopener noreferrer" className="truncate text-sm hover:underline" style={{ color: 'var(--accent)' }}>{item}</a>
                  <button
                    type="button"
                    onClick={() => { navigator.clipboard?.writeText(item).catch(() => {}); }}
                    className="shrink-0 text-xs font-medium px-3 py-1.5 rounded-lg transition-colors"
                    style={{ color: 'var(--muted)' }}
                  >
                    Copy
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}