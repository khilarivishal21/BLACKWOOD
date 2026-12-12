import { useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, ServerCrash, ShieldCheck } from 'lucide-react';
import { checkHealth } from './services/healthService';

function App() {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchHealth = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await checkHealth();
      setHealth(result.data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Unable to reach the BLACKWOOD API server.'
      );
      setHealth(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHealth();
  }, []);

  return (
    <div className="min-h-screen bg-[#0F0F10] text-[#F8F6F2] flex flex-col justify-between px-6 py-10">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between border-b border-white/10 pb-6">
        <div>
          <span className="text-xs uppercase tracking-[0.35em] text-[#C6A463]">
            Hospitality Platform
          </span>
          <h1
            className="text-3xl font-semibold tracking-[0.18em] mt-1"
            style={{ fontFamily: 'var(--font-serif)' }}
          >
            BLACKWOOD
          </h1>
        </div>
        <span className="text-xs uppercase tracking-[0.2em] text-[#D6D1C7] border border-[#C6A463]/40 px-3 py-1.5 rounded-full">
          Phase 1 · Initialization
        </span>
      </header>

      <main className="max-w-3xl w-full mx-auto my-12">
        <div className="bg-[#18181B] border border-white/10 rounded-2xl p-8 md:p-10 shadow-2xl">
          <p className="text-xs uppercase tracking-[0.3em] text-[#C6A463] mb-3">
            Luxury Stays. Seamless Reservations.
          </p>
          <h2
            className="text-3xl md:text-4xl font-medium text-[#F8F6F2] mb-4"
            style={{ fontFamily: 'var(--font-serif)' }}
          >
            System Connectivity &amp; Health Check
          </h2>
          <p className="text-sm text-[#D6D1C7] leading-relaxed mb-8">
            Verifying live communication between the React + Vite frontend and
            the Express + MongoDB modular monolithic backend.
          </p>

          <div className="bg-[#0F0F10] border border-white/10 rounded-xl p-6 mb-6">
            {loading ? (
              <div className="flex items-center gap-3 text-[#D6D1C7] text-sm">
                <RefreshCw className="w-4 h-4 animate-spin text-[#C6A463]" />
                <span>Contacting BLACKWOOD API (`/api/v1/health`)...</span>
              </div>
            ) : error ? (
              <div className="flex items-start gap-3 text-red-400 text-sm">
                <ServerCrash className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium">API Connection Failed</p>
                  <p className="text-red-300/80 mt-1">{error}</p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-2.5 text-emerald-400 text-sm font-medium">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Connected to {health?.service}</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-white/10 text-xs">
                  <div>
                    <span className="text-[#D6D1C7]/70 uppercase tracking-wider block">
                      API Status
                    </span>
                    <span className="text-[#F8F6F2] font-medium mt-1 block uppercase">
                      {health?.status}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#D6D1C7]/70 uppercase tracking-wider block">
                      Database
                    </span>
                    <span
                      className={`font-medium mt-1 block uppercase ${
                        health?.database === 'connected'
                          ? 'text-emerald-400'
                          : 'text-amber-400'
                      }`}
                    >
                      {health?.database}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#D6D1C7]/70 uppercase tracking-wider block">
                      Environment
                    </span>
                    <span className="text-[#F8F6F2] font-medium mt-1 block uppercase">
                      {health?.environment}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={fetchHealth}
            disabled={loading}
            className="inline-flex items-center gap-2 bg-[#C6A463] hover:bg-[#9E7D41] text-[#0F0F10] font-medium text-xs uppercase tracking-[0.2em] px-5 py-3 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Re-check Connectivity
          </button>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto flex items-center justify-between border-t border-white/10 pt-6 text-xs text-[#D6D1C7]/70">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[#C6A463]" />
          Modular Monolithic Architecture
        </span>
        <span>BLACKWOOD Hospitality Group</span>
      </footer>
    </div>
  );
}

export default App;
