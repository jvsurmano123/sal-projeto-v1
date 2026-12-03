import type { PastoDaTelaDePastagem } from '@central/aplicacao';
import { SeloDeStatus } from '@central/ui';
import type { ReactNode } from 'react';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { LinkDeAcao } from './LinkDeAcao.tsx';
import { formatarUaHa, seloDaSituacao } from './situacaoDoPasto.ts';

function Linha({ rotulo, children }: { readonly rotulo: string; readonly children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-border py-2 text-sm">
      <dt className="text-muted-foreground">{rotulo}</dt>
      <dd className="text-right font-semibold text-foreground tabular-nums">{children}</dd>
    </div>
  );
}

export function PainelDoPasto(props: {
  readonly pasto: PastoDaTelaDePastagem | undefined;
  readonly fazendaId: string;
  readonly epocaDoSuporte: string;
}) {
  const { pasto } = props;
  if (pasto === undefined) {
    return (
      <aside className="flex flex-col gap-2 border-t border-border bg-card p-4 lg:border-t-0 lg:border-l lg:p-6">
        <p className="text-sm text-muted-foreground">Nenhum pasto selecionado. Clique num pasto do mapa ou da lista.</p>
      </aside>
    );
  }
  const selo = seloDaSituacao(pasto);
  const eficiencia = Math.round((pasto.areaEfetivaHa / pasto.areaHa) * 100);
  return (
    <aside
      aria-label={`Pasto ${pasto.nome}`}
      className="flex flex-col gap-4 border-t border-border bg-card p-4 lg:border-t-0 lg:border-l lg:p-6"
    >
      <div className="flex flex-col gap-1">
        <p className="text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">
          Retiro {pasto.retiro} · selecionado
        </p>
        <h3 className="font-display text-titulo-2 font-semibold text-foreground">{pasto.nome}</h3>
        <div>
          <SeloDeStatus estado={selo.estado} palavra={selo.palavra} {...(selo.icone ? { icone: selo.icone } : {})} />
        </div>
      </div>
      <dl>
        <Linha rotulo="Lotação">{pasto.lotacaoUaHa === null ? '—' : `${formatarUaHa(pasto.lotacaoUaHa)} UA/ha`}</Linha>
        <Linha rotulo={`Suporte (${props.epocaDoSuporte})`}>{formatarUaHa(pasto.suporteUaHa)} UA/ha</Linha>
        <Linha rotulo="Área efetiva">
          {pasto.areaEfetivaHa} ha · {eficiencia}%
        </Linha>
        <Linha rotulo="Capim">{pasto.capim}</Linha>
        <Linha rotulo="Lote">{pasto.lote === null ? 'sem lote' : `${pasto.lote} · ${String(pasto.cabecas)} cab`}</Linha>
        <Linha rotulo="Ocupado há">{pasto.ocupadoHaDias === null ? '—' : `${String(pasto.ocupadoHaDias)} dias`}</Linha>
      </dl>
      <LinkDeAcao tipo="primario" para={enderecoDaFazenda(props.fazendaId, 'pastos')}>
        Abrir pasto →
      </LinkDeAcao>
      <p className="text-xs leading-4 text-muted-foreground">
        Clique num pasto do mapa ou da lista. A lista e o mapa ficam sincronizados.
      </p>
    </aside>
  );
}
