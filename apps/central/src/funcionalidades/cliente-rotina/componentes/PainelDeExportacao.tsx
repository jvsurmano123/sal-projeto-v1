import { cn } from '@central/ui';
import { Download, LoaderCircle } from 'lucide-react';
import { useState } from 'react';

const CELULA = 'flex h-10 items-center gap-2 px-3.5 text-sm font-medium text-foreground border-l border-border';

export function PainelDeExportacao(props: { readonly vazio: 'sim' | 'nao'; readonly aoExportar: () => Promise<void> }) {
  const [gerando, setGerando] = useState<'sim' | 'nao'>('nao');
  const bloqueado = props.vazio === 'sim' || gerando === 'sim';
  return (
    <div role="group" aria-label="Exportar" className="flex flex-wrap items-center border border-input bg-card">
      <span className="flex h-10 items-center px-3.5 text-sm font-semibold text-foreground">Exportar</span>
      <button
        type="button"
        disabled={bloqueado}
        title={props.vazio === 'sim' ? 'Nada para exportar no período' : undefined}
        aria-busy={gerando === 'sim'}
        onClick={() => {
          setGerando('sim');
          void props.aoExportar().finally(() => {
            setGerando('nao');
          });
        }}
        className={cn(CELULA, 'cursor-pointer hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50')}
      >
        {gerando === 'sim' ? (
          <LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" />
        ) : (
          <Download aria-hidden="true" className="size-4" />
        )}
        Planilha (XLSX)
      </button>
    </div>
  );
}
