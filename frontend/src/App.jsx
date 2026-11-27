import { useState, useEffect } from 'react';
import UrlShortener from './components/UrlShortener';
import Analytics from './components/Analytics';
import Unlock from './components/Unlock';
import { Sun, Moon } from 'lucide-react';

function readTheme() {
  try {
    const saved = localStorage.getItem('theme');
    if (saved) return saved === 'dark';
  } catch {
    // Storage can be disabled; theme still works in memory.
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function App() {
  const [activeTab, setActiveTab] = useState('shorten'); // 'shorten' | 'analytics'
  const [isDarkMode, setIsDarkMode] = useState(readTheme);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      try { localStorage.setItem('theme', 'dark'); } catch { /* in-memory fallback */ }
    } else {
      document.documentElement.classList.remove('dark');
      try { localStorage.setItem('theme', 'light'); } catch { /* in-memory fallback */ }
    }
  }, [isDarkMode]);

  const isUnlockPage = window.location.pathname.startsWith('/unlock/');
  let unlockCode = '';
  if (isUnlockPage) {
    try { unlockCode = decodeURIComponent(window.location.pathname.split('/')[2] || ''); } catch { unlockCode = ''; }
  }

  const handleTabKeyDown = (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 'shorten' : event.key === 'End' ? 'analytics'
      : activeTab === 'shorten' ? 'analytics' : 'shorten';
    setActiveTab(next);
    document.getElementById(`${next}-tab`)?.focus();
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg)', color: 'var(--fg)' }}>
      <header className="border-b-2" style={{ borderColor: 'var(--border)' }}>
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs tracking-widest uppercase opacity-60">v1.0</span>
            <span className="font-bold text-xl tracking-tight">SHORTY</span>
            <span className="hidden sm:inline font-mono text-xs opacity-60">— url shortener</span>
          </div>
          <nav className="flex items-center gap-1">
            <a
              href="https://github.com/shin0biX/Shorty"
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 border-2 hover:bg-[var(--fg)] hover:text-[var(--bg)] transition-colors"
              style={{ borderColor: 'var(--border)' }}
              aria-label="GitHub Repository"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
            </svg>
            </a>
            <button
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="p-2 border-2 hover:bg-[var(--fg)] hover:text-[var(--bg)] transition-colors"
              style={{ borderColor: 'var(--border)' }}
              aria-label="Toggle Dark Mode"
              aria-pressed={isDarkMode}
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </nav>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {!isUnlockPage && (
          <div className="mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b-2 pb-6" style={{ borderColor: 'var(--border)' }}>
            <div>
              <p className="font-mono text-xs tracking-widest uppercase opacity-60 mb-2">// 01 — tools</p>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-none">
                Short links.<br />
                <span style={{ color: 'var(--accent)' }}>Big results.</span>
              </h1>
            </div>
            <div role="tablist" aria-label="Shorty tools" onKeyDown={handleTabKeyDown} className="flex border-2 self-start sm:self-end" style={{ borderColor: 'var(--border)' }}>
              <button
                type="button"
                role="tab"
                id="shorten-tab"
                aria-selected={activeTab === 'shorten'}
                aria-controls="shorten-panel"
                tabIndex={activeTab === 'shorten' ? 0 : -1}
                onClick={() => setActiveTab('shorten')}
                className="px-4 py-2 text-sm font-mono uppercase tracking-wider transition-colors"
                style={activeTab === 'shorten'
                  ? { backgroundColor: 'var(--fg)', color: 'var(--bg)' }
                  : { backgroundColor: 'transparent', color: 'var(--fg)' }}
              >
                Shorten
              </button>
              <button
                type="button"
                role="tab"
                id="analytics-tab"
                aria-selected={activeTab === 'analytics'}
                aria-controls="analytics-panel"
                tabIndex={activeTab === 'analytics' ? 0 : -1}
                onClick={() => setActiveTab('analytics')}
                className="px-4 py-2 text-sm font-mono uppercase tracking-wider border-l-2 transition-colors"
                style={{
                  borderColor: 'var(--border)',
                  ...(activeTab === 'analytics'
                    ? { backgroundColor: 'var(--fg)', color: 'var(--bg)' }
                    : { backgroundColor: 'transparent', color: 'var(--fg)' }),
                }}
              >
                Analytics
              </button>
            </div>
          </div>
        )}

        <div className="mb-12">
          {isUnlockPage ? (
            <Unlock shortCode={unlockCode} />
          ) : (
            <>
              <div role="tabpanel" id="shorten-panel" aria-labelledby="shorten-tab" hidden={activeTab !== 'shorten'}>
                <UrlShortener />
              </div>
              <div role="tabpanel" id="analytics-panel" aria-labelledby="analytics-tab" hidden={activeTab !== 'analytics'}>
                <Analytics />
              </div>
            </>
          )}
        </div>
      </main>

      <footer className="border-t-2 mt-auto" style={{ borderColor: 'var(--border)' }}>
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between font-mono text-xs opacity-60">
          <span>© {new Date().getFullYear()} SHORTY</span>
          <span>built with fastapi + react</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
