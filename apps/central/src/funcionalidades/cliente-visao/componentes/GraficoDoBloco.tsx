import type { GraficoDoBlocoDaTelaDeVisao, SegmentoDaTelaDeVisao } from '@central/aplicacao';
import { cn } from '@central/ui';

const COR: Record<SegmentoDaTelaDeVisao['tom'], string> = {
  ok: 'bg-status-ok',
  informativo: 'bg-status-info',
  danger: 'bg-status-danger',
  vedado: 'border border-dashed border-muted-foreground bg-status-estimated-soft',
};

function texto(valor: number) {
  return valor.toLocaleString('pt-BR');
}

export function GraficoDoBloco({ grafico }: { readonly grafico: GraficoDoBlocoDaTelaDeVisao }) {
  if (grafico.tipo === 'faixa') {
    const total = grafico.segmentos.reduce((soma, segmento) => soma + segmento.quantidade, 0);
    return (
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-foreground">{grafico.titulo}</p>
        <div role="img" aria-label={grafico.titulo} className="flex h-3 w-full">
          {grafico.segmentos.map((segmento) => (
            <span
              key={segmento.rotulo}
              className={cn('h-full', COR[segmento.tom])}
              style={{ width: `${String((segmento.quantidade / total) * 100)}%` }}
            />
          ))}
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {grafico.segmentos.map((segmento) => (
            <li key={segmento.rotulo}>
              {segmento.marca} {segmento.quantidade} {segmento.rotulo}
            </li>
          ))}
        </ul>
        <p className="text-xs leading-4 text-muted-foreground">{grafico.rodape}</p>
      </div>
    );
  }
  const maximo = Math.max(...grafico.barras.map((barra) => barra.valor));
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium text-foreground">{grafico.titulo}</p>
      <ul className="flex flex-col gap-1.5">
        {grafico.barras.map((barra) => (
          <li key={barra.rotulo} className="flex items-center gap-3 text-xs">
            <span className="w-28 shrink-0 text-foreground">{barra.rotulo}</span>
            <span className="h-2.5 bg-primary" style={{ width: `${String((barra.valor / maximo) * 60)}%` }} />
            <span className="tabular-nums text-foreground">{texto(barra.valor)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
