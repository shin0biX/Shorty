import { useEffect, useRef, useState } from 'react';
import { BarChart3, AlertCircle, Loader2, Link2, MousePointerClick, ArrowUpRight } from 'lucide-react';
import { getAnalytics } from '../api';
import { parseShortCode } from '../utils';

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

const tabular = { fontVariantNumeric: 'tabular-nums' };

export default function Analytics() {
  const [shortCode, setShortCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const requestRef = useRef(null);

  useEffect(() => () => requestRef.current?.abort(), []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    const cleanCode = parseShortCode(shortCode);

    if (!cleanCode) {
      setError('Please enter a valid short code or URL');
      return;
    }

    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    const focusTarget = document.activeElement;
    setIsLoading(true);

    try {
      const analyticsData = await getAnalytics(cleanCode, controller.signal);
      if (controller.signal.aborted) return;
      setData(analyticsData);
      setStatusMessage(`Analytics loaded for ${analyticsData.short_code}: ${analyticsData.clicks} clicks.`);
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

  const renderBar = (name, count, total, color) => (
    <div key={name} className="space-y-1">
      <div className="flex justify-between font-mono text-xs">
        <span className="truncate">{name}</span>
        <span className="opacity-60" style={tabular}>{Math.round((count / (total || 1)) * 100)}%</span>
      </div>
      <div className="w-full h-2 border" style={{ borderColor: 'var(--border)', backgroundColor: 'transparent' }}>
        <div className="h-full" style={{ width: `${(count / (total || 1)) * 100}%`, backgroundColor: color }} />
      </div>
      <div className="font-mono text-xs opacity-60" style={tabular}>{count}</div>
    </div>
  );

  return (
    <div className="w-full max-w-3xl mx-auto">
      <p className="sr-only" aria-live="polite">{statusMessage}</p>
      <div style={panel}>
        <div className="border-b-2 p-5 sm:p-6 flex items-center justify-between gap-4" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-3">
            <BarChart3 className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">ANALYTICS</h2>
          </div>
          <span className="font-mono text-xs opacity-60 hidden sm:inline">// enter code or url</span>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
          <fieldset disabled={isLoading} className="space-y-5">
            <div>
              <label htmlFor="shortCode" className="block font-mono text-xs uppercase tracking-widest mb-2 opacity-70">Short Link or Code</label>
              <div className="relative">
                <Link2 className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-60" />
                <input
                  id="shortCode"
                  type="text"
                  maxLength={256}
                  value={shortCode}
                  onChange={(e) => setShortCode(e.target.value)}
                  placeholder="e.g. alias123 or https://shorty.../alias123"
                  className="w-full pl-10 pr-4 py-3 outline-none transition-colors focus:ring-0"
                  style={inputBase}
                  required
                />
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
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Fetching...
                </>
              ) : (
                '>> View Analytics'
              )}
            </button>
          </fieldset>
        </form>

        {!data && !isLoading && !error && (
          <div className="border-t-2 p-5 sm:p-6" style={{ borderColor: 'var(--border)' }}>
            <p className="font-mono text-xs uppercase tracking-widest opacity-40">// no data yet — enter a short code above</p>
          </div>
        )}

        {data && (
          <div className="border-t-2 p-5 sm:p-6 space-y-6" aria-live="polite">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 font-mono text-xs opacity-60">
              <span>// analytics for <span style={{ color: 'var(--fg)', opacity: 1 }}>{data.short_code}</span></span>
              <span style={tabular}>{data.clicks} clicks</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="border-2 p-5" style={{ borderColor: 'var(--border)' }}>
                <div className="flex items-center gap-2 mb-3 opacity-60">
                  <MousePointerClick className="w-4 h-4" />
                  <span className="font-mono text-xs uppercase tracking-widest">Total Clicks</span>
                </div>
                <p className="text-4xl sm:text-5xl font-bold tracking-tight" style={tabular}>{data.clicks}</p>
              </div>

              <div className="border-2 p-5" style={{ borderColor: 'var(--border)' }}>
                <p className="font-mono text-xs uppercase tracking-widest opacity-60 mb-2">Destination</p>
                <a
                  href={data.original_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-start gap-2 font-mono text-sm break-all hover:underline"
                  style={{ color: 'var(--accent)' }}
                >
                  <span className="break-all">{data.original_url}</span>
                  <ArrowUpRight className="w-4 h-4 shrink-0 opacity-60 group-hover:opacity-100" />
                </a>
              </div>
            </div>

            {data.clicks > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t-2" style={{ borderColor: 'var(--border)' }}>
                {data.devices && Object.keys(data.devices).length > 0 && (
                  <div className="space-y-3">
                    <h3 className="font-mono text-xs uppercase tracking-widest opacity-60">// devices</h3>
                    <div className="space-y-3">
                      {Object.entries(data.devices).sort((a, b) => b[1] - a[1]).map(([name, count]) =>
                        renderBar(name, count, data.tracked || data.clicks || 1, 'var(--fg)')
                      )}
                    </div>
                  </div>
                )}

                {data.browsers && Object.keys(data.browsers).length > 0 && (
                  <div className="space-y-3">
                    <h3 className="font-mono text-xs uppercase tracking-widest opacity-60">// browsers</h3>
                    <div className="space-y-3">
                      {Object.entries(data.browsers).sort((a, b) => b[1] - a[1]).map(([name, count]) =>
                        renderBar(name, count, data.tracked || data.clicks || 1, 'var(--accent)')
                      )}
                    </div>
                  </div>
                )}

                {data.os && Object.keys(data.os).length > 0 && (
                  <div className="space-y-3">
                    <h3 className="font-mono text-xs uppercase tracking-widest opacity-60">// operating systems</h3>
                    <div className="space-y-3">
                      {Object.entries(data.os).sort((a, b) => b[1] - a[1]).map(([name, count]) =>
                        renderBar(name, count, data.tracked || data.clicks || 1, 'var(--fg)')
                      )}
                    </div>
                  </div>
                )}

                {data.countries && Object.keys(data.countries).length > 0 && (
                  <div className="space-y-3">
                    <h3 className="font-mono text-xs uppercase tracking-widest opacity-60">// countries</h3>
                    <div className="space-y-3">
                      {Object.entries(data.countries).sort((a, b) => b[1] - a[1]).map(([name, count]) =>
                        renderBar(name, count, data.tracked || data.clicks || 1, 'var(--accent)')
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}