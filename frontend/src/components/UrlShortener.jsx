import { useEffect, useRef, useState } from 'react';
import { Link2, Copy, Check, AlertCircle, Loader2, Lock } from 'lucide-react';
import { shortenUrl } from '../api';
import { isHttpUrl, isReservedCode } from '../utils';

const panel = {
  border: '2px solid var(--border)',
  backgroundColor: 'var(--bg)',
};

const inputBase = {
  backgroundColor: 'var(--bg)',
  color: 'var(--fg)',
  border: '2px solid var(--border)',
  fontFamily: 'var(--font-mono)',
};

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

  const labelCls = 'block font-mono text-xs uppercase tracking-widest mb-2 opacity-70';

  return (
    <div className="w-full max-w-2xl mx-auto">
      <p className="sr-only" aria-live="polite">{statusMessage}</p>
      <div style={panel}>
        <div className="border-b-2 p-5 sm:p-6 flex items-center justify-between gap-4" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-3">
            <Link2 className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">SHORTEN_LINK</h2>
          </div>
          <span className="font-mono text-xs opacity-60 hidden sm:inline">// paste url below</span>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
          <fieldset disabled={isLoading} className="space-y-5">
            <div>
              <label htmlFor="url" className={labelCls}>Destination URL</label>
              <input
                id="url"
                type="url"
                maxLength={2048}
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com/very-long-url"
                className="w-full px-4 py-3 outline-none transition-colors focus:ring-0"
                style={inputBase}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="alias" className={labelCls}>Custom Alias (opt)</label>
                <div className="flex items-stretch">
                  <span className="px-3 py-3 border-2 border-r-0 font-mono text-sm flex items-center" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)', opacity: 0.6 }}>/</span>
                  <input
                    id="alias"
                    type="text"
                    maxLength={64}
                    value={alias}
                    onChange={(e) => setAlias(e.target.value)}
                    placeholder="my-custom-name"
                    className="w-full px-4 py-3 outline-none transition-colors focus:ring-0 border-2 border-l-0"
                    style={inputBase}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className={labelCls}>Password (opt)</label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-60" />
                  <input
                    id="password"
                    type="password"
                    maxLength={128}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="leave blank for public"
                    className="w-full pl-10 pr-4 py-3 outline-none transition-colors focus:ring-0"
                    style={inputBase}
                  />
                </div>
              </div>
            </div>

            {error && (
              <div role="alert" className="flex items-start gap-3 p-4 font-mono text-sm border-2" style={{ borderColor: 'var(--accent)', backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}>
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <p>{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex items-center justify-center gap-2 py-3 px-6 font-mono text-sm uppercase tracking-widest font-bold border-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--fg)', color: 'var(--bg)' }}
              onMouseEnter={(e) => { if (!isLoading) { e.currentTarget.style.backgroundColor = 'var(--accent)'; e.currentTarget.style.color = 'var(--accent-fg)'; e.currentTarget.style.borderColor = 'var(--accent)'; } }}
              onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'var(--fg)'; e.currentTarget.style.color = 'var(--bg)'; e.currentTarget.style.borderColor = 'var(--border)'; }}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Shortening...
                </>
              ) : (
                '>> Shorten'
              )}
            </button>
          </fieldset>
        </form>

        {recent.length > 0 && (
          <div className="border-t-2 p-5 sm:p-6" style={{ borderColor: 'var(--border)' }}>
            <p className="font-mono text-xs uppercase tracking-widest opacity-60 mb-3">// recent (this browser)</p>
            <ul className="space-y-2">
              {recent.map((item) => (
                <li key={item} className="flex items-center justify-between gap-3 font-mono text-xs sm:text-sm">
                  <a href={item} target="_blank" rel="noopener noreferrer" className="truncate hover:underline" style={{ color: 'var(--accent)' }}>{item}</a>
                  <button
                    type="button"
                    onClick={() => { navigator.clipboard?.writeText(item).catch(() => {}); }}
                    className="shrink-0 px-2 py-1 border opacity-60 hover:opacity-100 transition-opacity"
                    style={{ borderColor: 'var(--border)' }}
                    aria-label={`Copy ${item}`}
                  >
                    copy
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {shortUrl && (
          <div className="border-t-2 p-5 sm:p-6" style={{ borderColor: 'var(--border)' }} aria-live="polite">
            <p className="font-mono text-xs uppercase tracking-widest opacity-60 mb-3">// result</p>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <a
                href={shortUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 font-mono text-sm sm:text-base break-all underline-offset-4 hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                {shortUrl}
              </a>
              <button
                type="button"
                onClick={copyToClipboard}
                className="shrink-0 px-4 py-2 font-mono text-xs uppercase tracking-widest border-2 transition-colors"
                style={isCopied
                  ? { borderColor: 'var(--accent)', backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }
                  : { borderColor: 'var(--border)', backgroundColor: 'transparent', color: 'var(--fg)' }}
              >
                {isCopied ? (
                  <span className="flex items-center gap-2"><Check className="w-3.5 h-3.5" /> Copied</span>
                ) : (
                  <span className="flex items-center gap-2"><Copy className="w-3.5 h-3.5" /> Copy</span>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}