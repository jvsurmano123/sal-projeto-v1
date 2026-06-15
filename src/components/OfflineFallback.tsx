import React from 'react';
import { WifiOff, Home, RefreshCcw, ShieldAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface OfflineFallbackProps {
  moduleName?: string;
  error?: any;
}

const OfflineFallback: React.FC<OfflineFallbackProps> = ({
  moduleName = 'este módulo',
  error
}) => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-6 bg-gradient-to-br from-secondary to-background text-primary-foreground">
      <div className="max-w-md w-full rounded-3xl border border p-12 text-center backdrop-blur-xl bg-background/[0.03] shadow-[0_40px_100px_rgba(0,0,0,0.5)] relative overflow-hidden">
        {/* Glow effect */}
        <div className="absolute -top-12 -right-12 w-[150px] h-[150px] rounded-full opacity-10 pointer-events-none bg-[var(--primary-neon,#00ff88)] blur-[100px]" />

        <div className="w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-destructive/20 bg-destructive/10">
          <WifiOff size={40} className="text-destructive" />
        </div>

        <h1 className="text-3xl font-extrabold mb-4 tracking-tight text-primary-foreground">
          Modulo Offline
        </h1>

        <p className="text-[17px] text-primary-foreground/60 leading-relaxed mb-8">
          O acesso a <span className="text-primary-foreground font-semibold">{moduleName}</span> requer uma
          conexão ativa no momento para carregar novos dados.
        </p>

        {error && (
          <div className="bg-destructive/5 rounded-2xl p-4 mb-8 border border-destructive/10 flex items-start gap-3 text-left">
            <ShieldAlert
              size={18}
              className="text-destructive mt-0.5 shrink-0"
            />
            <p className="text-sm text-destructive/80 font-mono break-all">
              {error.message || String(error)}
            </p>
          </div>
        )}

        <div className="grid gap-3">
          <button
            onClick={() => window.location.reload()}
            className="w-full py-4 rounded-2xl bg-[var(--card-bg,#13110e)] text-[var(--text-primary,#fafafa)] font-bold text-base flex items-center justify-center gap-2.5 cursor-pointer transition-transform hover:scale-[1.02] border-none"
          >
            <RefreshCcw size={20} />
            Tentar Reconectar
          </button>

          <button
            onClick={() => navigate('/')}
            className="w-full py-4 rounded-2xl bg-background/5 text-primary-foreground border border-white/10 font-semibold text-[15px] flex items-center justify-center gap-2.5 cursor-pointer"
          >
            <Home size={18} />
            Ir para Dashboard
          </button>
        </div>

        <p className="mt-8 text-[13px] text-primary-foreground/30 font-medium">
          Máxima Agronegócios • Plataforma de Inteligência
        </p>
      </div>
    </div>
  );
};

export default OfflineFallback;
