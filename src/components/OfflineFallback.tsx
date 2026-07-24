import React from 'react';
import { WifiOff, Home, RefreshCcw, ShieldAlert, Package } from 'lucide-react';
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

  // Determinar tipo de erro para diferenciação visual
  const errorMsg = error?.message || String(error || '');
  const isChunkError = /chunk|import|Loading chunk|dynamically imported/i.test(errorMsg);

  const ErrorIcon = isChunkError ? Package : WifiOff;
  const errorTitle = isChunkError ? 'Erro ao carregar módulo' : 'Sem conexão';
  const errorDescription = isChunkError
    ? `Não foi possível carregar ${moduleName}. Verifique sua conexão e tente novamente.`
    : `O acesso a ${moduleName} requer uma conexão ativa para carregar novos dados.`;

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-6 bg-gradient-to-br from-secondary to-background">
      <div
        role="alert"
        className="max-w-md w-full rounded-none border border-border p-12 text-center bg-background relative overflow-hidden"
      >
        {/* Glow indicador de status */}
        <div
          className="absolute -top-12 -right-12 w-[150px] h-[150px] rounded-full opacity-10 pointer-events-none bg-signal"
          style={{ filter: 'blur(100px)' }}
        />

        <div className="w-20 h-20 rounded-none flex items-center justify-center mx-auto mb-6 border border-destructive/20 bg-destructive/10">
          <ErrorIcon size={40} className="text-destructive" />
        </div>

        <h1 className="text-3xl font-extrabold mb-4 tracking-tight text-foreground font-body">
          {errorTitle}
        </h1>

        <p className="text-base text-muted-foreground leading-relaxed mb-8 font-body">
          {errorDescription}
        </p>

        {error && (
          <div className="bg-destructive/5 rounded-none p-4 mb-8 border border-destructive/10 flex items-start gap-3 text-left">
            <ShieldAlert
              size={18}
              className="text-destructive mt-0.5 shrink-0"
            />
            <p className="text-sm text-destructive/80 font-mono break-all">
              {errorMsg}
            </p>
          </div>
        )}

        <div className="grid gap-3">
          <button
            onClick={() => window.location.reload()}
            aria-label="Tentar reconectar à internet"
            className="w-full py-4 rounded-none bg-card text-card-foreground font-bold text-base flex items-center justify-center gap-2.5 cursor-pointer transition-transform hover:scale-[1.02] border border-border"
          >
            <RefreshCcw size={20} />
            Tentar Reconectar
          </button>

          <button
            onClick={() => navigate('/')}
            aria-label="Navegar para o dashboard"
            className="w-full py-4 rounded-none bg-transparent text-foreground border border-border font-semibold text-sm flex items-center justify-center gap-2.5 cursor-pointer hover:bg-muted transition-colors"
          >
            <Home size={18} />
            Ir para Dashboard
          </button>
        </div>

        <p className="mt-8 text-xs text-muted-foreground/50 font-medium font-body">
          Máxima Agronegócios • Plataforma de Inteligência
        </p>
      </div>
    </div>
  );
};

export default OfflineFallback;
