import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Filtros, Vazio } from '../../comum';
import { TelaDaFazenda } from '../componentes/TelaDaFazenda.tsx';
import type { EventoDaLinhaDoTempo, TipoDeEventoDaLinha } from '../tipos.ts';

export const prancheta = 'T-408' as const;

type Filtro = 'todos' | TipoDeEventoDaLinha;

const FILTROS: ReadonlyArray<{ readonly valor: Filtro; readonly rotulo: string }> = [
  { valor: 'todos', rotulo: 'Tudo' },
  { valor: 'chuva', rotulo: 'Chuva' },
  { valor: 'pedido', rotulo: 'Pedidos' },
  { valor: 'acao', rotulo: 'Ações' },
  { valor: 'entrega', rotulo: 'Entregas' },
  { valor: 'morte', rotulo: 'Mortes' },
];

const ROTULO_DO_TIPO: Readonly<Record<TipoDeEventoDaLinha, string>> = {
  chuva: 'Chuva',
  pedido: 'Pedido',
  acao: 'Ação',
  entrega: 'Entrega',
  morte: 'Mortes em revisão',
};

function agruparPorDia(eventos: ReadonlyArray<EventoDaLinhaDoTempo>) {
  const dias = [...new Set(eventos.map((evento) => evento.dia))];
  return dias.map((dia) => ({ dia, eventos: eventos.filter((evento) => evento.dia === dia) }));
}

function CorpoDaLinhaDoTempo({ eventos }: { readonly eventos: ReadonlyArray<EventoDaLinhaDoTempo> }) {
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const visiveis = eventos.filter((evento) => filtro === 'todos' || evento.tipo === filtro);
  return (
    <>
      <Filtros rotulo="Tipo de evento" opcoes={FILTROS} ativo={filtro} aoMudar={setFiltro} />
      {visiveis.length === 0 ? (
        <Vazio titulo="Nada neste filtro">Escolha outro tipo de evento.</Vazio>
      ) : (
        agruparPorDia(visiveis).map((grupo) => (
          <section key={grupo.dia} className="flex flex-col gap-2">
            <h2 className="font-body text-titulo-3 font-semibold tabular-nums">{grupo.dia}</h2>
            <ul className="flex flex-col divide-y divide-border border border-border bg-card">
              {grupo.eventos.map((evento) => (
                <li key={evento.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                  <span className="rounded-[3px] bg-secondary px-2 py-0.5 text-xs font-semibold">
                    {ROTULO_DO_TIPO[evento.tipo]}
                  </span>
                  <span className="font-medium">{evento.titulo}</span>
                  <span className="text-[13px] text-muted-foreground">{evento.detalhe}</span>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </>
  );
}

export function TelaLinhaDoTempo() {
  const { exemplos } = useCasosDeUso();
  return (
    <TelaDaFazenda
      ler={exemplos.fazenda.lerLinhaDoTempo}
      area="Acompanhamento"
      titulo="Linha do tempo"
      descricao="Tudo o que aconteceu na fazenda, dia a dia."
    >
      {(eventos) => <CorpoDaLinhaDoTempo eventos={eventos} />}
    </TelaDaFazenda>
  );
}
