import { cn } from '@central/ui';

const SAIDAS = ['Auditoria (PDF)', 'Desvios (PDF)', 'Planilha (XLSX)'] as const;

const CELULA = 'h-10 px-3.5 text-sm font-medium text-foreground border-l border-border';

export function PainelDeExportacao(props: { readonly vazio: 'sim' | 'nao'; readonly aoExportar: () => void }) {
  return (
    <div role="group" aria-label="Exportar" className="flex flex-wrap items-center border border-input bg-card">
      <span className="flex h-10 items-center px-3.5 text-sm font-semibold text-foreground">Exportar</span>
      {SAIDAS.map((saida) => (
        <button
          key={saida}
          type="button"
          disabled={props.vazio === 'sim'}
          onClick={props.aoExportar}
          className={cn(CELULA, 'cursor-pointer hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50')}
        >
          {saida}
        </button>
      ))}
    </div>
  );
}
