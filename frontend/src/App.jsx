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
    <div className="min-h-screen flex flex-col relative" style={{ backgroundColor: 'var(--bg)', color: 'var(--fg)' }}>
      {/* Soft ambient background */}
      <div className="fixed inset-0 -z-10 pointer-events-none" aria-hidden="true">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1200px] h-[600px] rounded-full opacity-40 blur-3xl"
          style={{ background: 'radial-gradient(circle, var(--accent) 0%, transparent 60%)', filter: 'blur(120px)', opacity: 0.08 }} />
      </div>

      <header className="sticky top-0 z-20" style={{ background: 'var(--glass)', backdropFilter: 'blur(20px) saturate(180%)', WebkitBackdropFilter: 'blur(20px) saturate(180%)', borderBottom: '1px solid var(--border)' }}>
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: 'var(--accent)', color: 'var(--accent-fg)', boxShadow: '0 2px 8px rgba(0,113,227,0.35)' }}>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
              </svg>
            </div>
            <span className="font-semibold text-[17px] tracking-tight">Shorty</span>
          </div>
          <nav className="flex items-center gap-2">
            <a
              href="https://github.com/shin0biX/Shorty"
              target="_blank"
              rel="noopener noreferrer"
              className="w-9 h-9 rounded-full flex items-center justify-center transition-colors hover:bg-black/5 dark:hover:bg-white/10"
              aria-label="GitHub Repository"
            >
              <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
              </svg>
            </a>
            <button
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="w-9 h-9 rounded-full flex items-center justify-center transition-colors hover:bg-black/5 dark:hover:bg-white/10"
              aria-label="Toggle Dark Mode"
              aria-pressed={isDarkMode}
            >
              {isDarkMode ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
            </button>
          </nav>
        </div>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-5 sm:px-8 py-10 sm:py-16">
        {!isUnlockPage && (
          <div className="mb-10 text-center">
            <h1 className="text-4xl sm:text-6xl font-semibold tracking-tight leading-[1.05] mb-4">
              Short links,<br />
              <span style={{ color: 'var(--accent)' }}>big results.</span>
            </h1>
            <p className="text-base sm:text-lg max-w-xl mx-auto" style={{ color: 'var(--muted)' }}>
              Create clean, memorable links and track every click in real time.
            </p>
          </div>
        )}

        {!isUnlockPage && (
          <div className="mb-8 flex justify-center">
            <div role="tablist" aria-label="Shorty tools" onKeyDown={handleTabKeyDown}
              className="inline-flex p-1 rounded-full" style={{ background: 'var(--glass)', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)', border: '1px solid var(--border)', boxShadow: 'var(--shadow)' }}>
              {['shorten', 'analytics'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  id={`${tab}-tab`}
                  aria-selected={activeTab === tab}
                  aria-controls={`${tab}-panel`}
                  tabIndex={activeTab === tab ? 0 : -1}
                  onClick={() => setActiveTab(tab)}
                  className="px-5 py-2 text-sm font-medium rounded-full transition-all duration-200 capitalize"
                  style={activeTab === tab
                    ? { background: 'var(--fg)', color: 'var(--bg)', boxShadow: '0 1px 3px rgba(0,0,0,0.12)' }
                    : { color: 'var(--muted)' }}
                >
                  {tab === 'shorten' ? 'Shorten' : 'Analytics'}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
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

      <footer className="py-8 text-center text-xs" style={{ color: 'var(--muted)' }}>
        <p>© {new Date().getFullYear()} Shorty · Built with FastAPI & React</p>
      </footer>
    </div>
  );
}

export default App;
