import { useEffect, useRef, useState } from 'react';
import { Lock, Loader2, AlertCircle, ArrowRight } from 'lucide-react';
import { unlockUrl } from '../api';
import { isHttpUrl } from '../utils';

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

export default function Unlock({ shortCode }) {
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const requestRef = useRef(null);

  useEffect(() => () => requestRef.current?.abort(), []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!password) {
      setError('Please enter a password');
      return;
    }

    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    const focusTarget = document.activeElement;
    setIsLoading(true);

    try {
      const data = await unlockUrl(shortCode, password, controller.signal);
      if (controller.signal.aborted) return;
      if (!isHttpUrl(data.original_url)) throw new Error('Invalid destination');
      window.location.assign(data.original_url);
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

  return (
    <div className="w-full max-w-md mx-auto">
      <div style={card} className="overflow-hidden">
        <div className="px-6 sm:px-8 pt-7 pb-5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #ff9500, #ff3b30)', color: '#fff', boxShadow: '0 4px 12px rgba(255,59,48,0.3)' }}>
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Protected link</h2>
            <p className="text-sm" style={{ color: 'var(--muted)' }}>This link requires a password.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="px-6 sm:px-8 pb-8 space-y-5">
          <fieldset disabled={isLoading} className="space-y-5">
            <div>
              <label htmlFor="password" className="block text-sm font-medium mb-2" style={{ color: 'var(--fg)' }}>Enter password</label>
              <input
                id="password"
                type="password"
                maxLength={128}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-3.5 text-base outline-none transition-all duration-200 focus:ring-4"
                style={{ ...inputStyle, '--tw-ring-color': 'rgba(0,113,227,0.18)' }}
                required
              />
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
                  Unlocking…
                </>
              ) : (
                <>
                  Unlock link
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </fieldset>
        </form>
      </div>
    </div>
  );
}