import React from 'react';
import Logo from '@/components/Logo';

interface AuthLayoutProps {
  children: React.ReactNode;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({ children }) => {
  return (
    <div className="min-h-screen bg-background flex flex-col lg:grid lg:grid-cols-2">
      {/* ── Brand Side ── */}
      <div className="hidden lg:flex flex-col justify-between bg-secondary p-14 xl:p-20 relative overflow-hidden">
        {/* Dotted pattern */}
        <div className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage: 'radial-gradient(circle, var(--foreground) 1.5px, transparent 1.5px)',
            backgroundSize: '28px 28px',
          }}
        />
        {/* Top gradient fade */}
        <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-b from-background/40 to-transparent" />

        <div className="relative z-10">
          <Logo style={{ height: '52px', width: 'auto' }} />
        </div>

        <div className="relative z-10 space-y-8">
          <div className="space-y-4">
            <h1 className="font-display text-5xl xl:text-6xl font-bold text-foreground leading-tight tracking-tight">
              Sua fazenda
              <br />
              na palma da mão
            </h1>
            <p className="text-lg text-muted-foreground leading-relaxed max-w-md">
              Gestão inteligente de pastos, rebanho, suplementação e logística de sal mineral — tudo integrado em um só lugar.
            </p>
          </div>

          <div className="flex gap-12 pt-4">
            <div>
              <p className="font-display text-4xl font-bold text-signal">+600</p>
              <p className="text-sm text-muted-foreground mt-1.5">Pastos monitorados</p>
            </div>
            <div className="w-px bg-border" />
            <div>
              <p className="font-display text-4xl font-bold text-signal">+80k</p>
              <p className="text-sm text-muted-foreground mt-1.5">Kg de sal distribuídos</p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-muted-foreground/70">
          © {new Date().getFullYear()} Máxima Agronegócios
        </p>
      </div>

      {/* ── Form Side ── */}
      <div className="flex items-center justify-center px-6 py-14 lg:p-14 xl:p-20">
        <div className="w-full max-w-[440px] space-y-10">
          {/* Mobile brand */}
          <div className="flex flex-col items-center gap-3 lg:hidden">
            <Logo style={{ height: '52px', width: 'auto' }} />
          </div>

          {children}
        </div>
      </div>
    </div>
  );
};
