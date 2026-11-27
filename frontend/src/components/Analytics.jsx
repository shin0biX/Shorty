import { useEffect, useRef, useState } from 'react';
import { BarChart3, AlertCircle, Loader2, Link2, MousePointerClick, ArrowUpRight } from 'lucide-react';
import { getAnalytics } from '../api';
import { parseShortCode } from '../utils';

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
    <div key={name} className="space-y-1.5">
      <div className="flex justify-between text-sm">
        <span className="truncate font-medium">{name}</span>
        <span className="tabular-nums" style={{ color: 'var(--muted)' }}>{Math.round((count / (total || 1)) * 100)}%</span>
      </div>
      <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg)' }}>
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${(count / (total || 1)) * 100}%`, background: color }} />
      </div>
      <div className="text-xs tabular-nums" style={{ color: 'var(--muted)' }}>{count}</div>
    </div>
  );

  return (
    <div className="w-full max-w-3xl mx-auto">
      <p className="sr-only" aria-live="polite">{statusMessage}</p>
      <div style={card} className="overflow-hidden">
        <div className="px-6 sm:px-8 pt-7 pb-5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #5ac8fa, #0071e3)', color: '#fff', boxShadow: '0 4px 12px rgba(0,113,227,0.3)' }}>
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Analytics</h2>
            <p className="text-sm" style={{ color: 'var(--muted)' }}>Track clicks and audience insights.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="px-6 sm:px-8 pb-6 space-y-5">
          <fieldset disabled={isLoading} className="space-y-5">
            <div>
              <label htmlFor="shortCode" className="block text-sm font-medium mb-2" style={{ color: 'var(--fg)' }}>Short link or code</label>
              <div className="relative">
                <Link2 className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--muted)' }} />
                <input
                  id="shortCode"
                  type="text"
                  maxLength={256}
                  value={shortCode}
                  onChange={(e) => setShortCode(e.target.value)}
                  placeholder="e.g. alias123 or https://shorty…/alias123"
                  className="w-full pl-10 pr-4 py-3.5 text-base outline-none transition-all duration-200 focus:ring-4"
                  style={{ ...inputStyle, '--tw-ring-color': 'rgba(0,113,227,0.18)' }}
                  required
                />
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
                  Fetching…
                </>
              ) : (
                'View analytics'
              )}
            </button>
          </fieldset>
        </form>

        {!data && !isLoading && !error && (
          <div className="px-6 sm:px-8 pb-8">
            <div className="px-5 py-6 rounded-2xl text-center" style={{ background: 'var(--bg-elevated)', border: '1px dashed var(--border)' }}>
              <p className="text-sm" style={{ color: 'var(--muted)' }}>No data yet — enter a short code above to get started.</p>
            </div>
          </div>
        )}

        {data && (
          <div className="px-6 sm:px-8 pb-8 space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300" aria-live="polite">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <p className="text-sm" style={{ color: 'var(--muted)' }}>
                Analytics for <span className="font-semibold" style={{ color: 'var(--fg)' }}>{data.short_code}</span>
              </p>
              <p className="text-sm font-semibold tabular-nums" style={{ color: 'var(--fg)' }}>{data.clicks} clicks</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', boxShadow: 'var(--shadow)' }}>
                <div className="flex items-center gap-2 mb-3" style={{ color: 'var(--muted)' }}>
                  <MousePointerClick className="w-4 h-4" />
                  <span className="text-xs font-medium uppercase tracking-wider">Total clicks</span>
                </div>
                <p className="text-4xl sm:text-5xl font-semibold tracking-tight tabular-nums" style={{ color: 'var(--fg)' }}>{data.clicks}</p>
              </div>

              <div className="p-5 rounded-2xl" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', boxShadow: 'var(--shadow)' }}>
                <p className="text-xs font-medium uppercase tracking-wider mb-2" style={{ color: 'var(--muted)' }}>Destination</p>
                <a
                  href={data.original_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-start gap-2 text-sm font-medium break-all hover:underline"
                  style={{ color: 'var(--accent)' }}
                >
                  <span className="break-all">{data.original_url}</span>
                  <ArrowUpRight className="w-4 h-4 shrink-0 opacity-60 group-hover:opacity-100 mt-0.5" />
                </a>
              </div>
            </div>

            {data.clicks > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4" style={{ borderTop: '1px solid var(--border)' }}>
                {data.devices && Object.keys(data.devices).length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--muted)' }}>Devices</h3>
                    <div className="space-y-3">
                      {Object.entries(data.devices).sort((a, b) => b[1] - a[1]).map(([name, count]) =>
                        renderBar(name, count, data.tracked || data.clicks || 1, 'var(--fg)')
                      )}
                    </div>
                  </div>
                )}

                {data.browsers && Object.keys(data.browsers).length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--muted)' }}>Browsers</h3>
                    <div className="space-y-3">
                      {Object.entries(data.browsers).sort((a, b) => b[1] - a[1]).map(([name, count]) =>
                        renderBar(name, count, data.tracked || data.clicks || 1, 'var(--accent)')
                      )}
                    </div>
                  </div>
                )}

                {data.os && Object.keys(data.os).length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--muted)' }}>Operating systems</h3>
                    <div className="space-y-3">
                      {Object.entries(data.os).sort((a, b) => b[1] - a[1]).map(([name, count]) =>
                        renderBar(name, count, data.tracked || data.clicks || 1, 'var(--fg)')
                      )}
                    </div>
                  </div>
                )}

                {data.countries && Object.keys(data.countries).length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--muted)' }}>Countries</h3>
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