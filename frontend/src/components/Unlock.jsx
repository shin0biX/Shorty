import { useEffect, useRef, useState } from 'react';
import { Lock, Loader2, AlertCircle } from 'lucide-react';
import { unlockUrl } from '../api';
import { isHttpUrl } from '../utils';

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
      <div style={panel}>
        <div className="border-b-2 p-5 sm:p-6 flex items-center gap-3" style={{ borderColor: 'var(--border)' }}>
          <Lock className="w-5 h-5" style={{ color: 'var(--accent)' }} />
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">UNLOCK_LINK</h2>
        </div>

        <div className="p-5 sm:p-6">
          <p className="font-mono text-xs opacity-60 mb-5">// password required to continue</p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <fieldset disabled={isLoading} className="space-y-5">
              <div>
                <label htmlFor="password" className="block font-mono text-xs uppercase tracking-widest mb-2 opacity-70">Enter Password</label>
                <input
                  id="password"
                  type="password"
                  maxLength={128}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 py-3 outline-none transition-colors focus:ring-0"
                  style={inputBase}
                  required
                />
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
                    Unlocking...
                  </>
                ) : (
                  '>> Unlock'
                )}
              </button>
            </fieldset>
          </form>
        </div>
      </div>
    </div>
  );
}