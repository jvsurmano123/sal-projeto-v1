import type { DadosDoMapaDaTelaDePastagem, PastoDaTelaDePastagem } from '@central/aplicacao';
import { LegendaDoMapa } from './LegendaDoMapa.tsx';
import { MapaEsquematico } from './MapaEsquematico.tsx';
import type { IndicadorDoMapa } from './indicadoresDoMapa.ts';
import { PainelDoPasto } from './PainelDoPasto.tsx';

export function MapaComPainel(props: {
  readonly conteudo: DadosDoMapaDaTelaDePastagem;
  readonly pastos: readonly PastoDaTelaDePastagem[];
  readonly indicador: IndicadorDoMapa;
  readonly selecionado: PastoDaTelaDePastagem | undefined;
  readonly fazendaId: string;
  readonly aoSelecionar: (id: string) => void;
}) {
  const { baixadoEm, tamanho } = props.conteudo.mapaOffline;
  return (
    <section
      aria-label="Mapa dos pastos"
      className="grid grid-cols-1 border border-border bg-card lg:grid-cols-[1fr_320px]"
    >
      <div className="flex min-w-0 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2 text-[13px]">
          <span className="font-semibold text-foreground">Satélite</span>
          <span className="border border-border bg-secondary px-2 py-1 text-foreground">
            Mapa offline baixado · {baixadoEm} · {tamanho}
          </span>
        </div>
        <MapaEsquematico
          pastos={props.pastos}
          indicador={props.indicador}
          selecionadoId={props.selecionado?.id}
          aoSelecionar={props.aoSelecionar}
        />
        <LegendaDoMapa indicador={props.indicador} pastos={props.pastos} />
      </div>
      <PainelDoPasto
        pasto={props.selecionado}
        fazendaId={props.fazendaId}
        epocaDoSuporte={props.conteudo.epocaDoSuporte}
      />
    </section>
  );
}
