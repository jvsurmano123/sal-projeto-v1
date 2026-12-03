import type { NumeroDoBlocoDaTelaDeVisao, TomDaTelaDeVisao } from '@central/aplicacao';
import { cn } from '@central/ui';

const TOM: Record<TomDaTelaDeVisao, string> = {
  neutro: 'border-border',
  ok: 'border-border',
  warning: 'border-border',
  danger: 'border-border',
  estimado: 'border-dashed border-muted-foreground bg-status-estimated-soft',
};

const BARRA: Record<TomDaTelaDeVisao, string> = {
  neutro: 'border-t-3 border-t-status-offline',
  ok: 'border-t-3 border-t-status-ok',
  warning: 'border-t-3 border-t-status-warning',
  danger: 'border-t-3 border-t-status-danger',
  estimado: '',
};

export const TEXTO_DO_TOM: Record<TomDaTelaDeVisao, string> = {
  neutro: 'text-muted-foreground',
  ok: 'text-status-ok',
  warning: 'text-status-warning',
  danger: 'text-status-danger',
  estimado: 'text-muted-foreground',
};

function Corpo({ numero }: { readonly numero: NumeroDoBlocoDaTelaDeVisao }) {
  return (
    <>
      <span className="text-[13px] leading-4 font-medium text-foreground">{numero.rotulo}</span>
      <span className="flex flex-wrap items-baseline gap-x-1.5">
        <span className="text-[28px] leading-8 font-semibold text-foreground tabular-nums">{numero.valor}</span>
        {numero.unidade === null ? null : (
          <span className="text-[13px] leading-4 text-muted-foreground">{numero.unidade}</span>
        )}
      </span>
      {numero.detalhe === null ? null : (
        <span className={cn('text-xs leading-4 font-medium', TEXTO_DO_TOM[numero.tom])}>{numero.detalhe}</span>
      )}
    </>
  );
}

export function NumeroDoPbc(props: { readonly numero: NumeroDoBlocoDaTelaDeVisao; readonly aoAbrir: () => void }) {
  const { numero } = props;
  const classes = cn(
    'flex min-w-0 flex-col gap-1 border bg-card p-4 text-left',
    TOM[numero.tom],
    numero.destaque === 'sim' && BARRA[numero.tom],
  );
  if (numero.abreDetalhe === 'sim') {
    return (
      <button
        type="button"
        aria-label={`${numero.rotulo}: abrir o detalhamento`}
        onClick={props.aoAbrir}
        className={cn(classes, 'min-h-11 cursor-pointer hover:bg-secondary')}
      >
        <Corpo numero={numero} />
      </button>
    );
  }
  return (
    <div className={classes}>
      <Corpo numero={numero} />
    </div>
  );
}
