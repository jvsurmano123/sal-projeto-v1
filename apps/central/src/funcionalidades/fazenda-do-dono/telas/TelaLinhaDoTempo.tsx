import { GitMerge } from 'lucide-react';
import { useState } from 'react';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { Filtros, Vazio } from '../../comum';
import { TelaDaFazenda } from '../componentes/TelaDaFazenda.tsx';
import type { CategoriaDaLinha, EventoDaLinhaDoTempo, TomDoEvento } from '../tipos.ts';

export const prancheta = 'T-408' as const;

type Filtro = 'todos' | CategoriaDaLinha;

const FILTROS: ReadonlyArray<{ readonly valor: Filtro; readonly rotulo: string }> = [
  { valor: 'todos', rotulo: 'Tudo' },
  { valor: 'rebanho', rotulo: 'Eventos do rebanho' },
  { valor: 'entrega', rotulo: 'Entregas' },
  { valor: 'visita', rotulo: 'Visitas' },
  { valor: 'acao', rotulo: 'Ações' },
  { valor: 'alerta', rotulo: 'Alertas' },
];

const COR_DO_PONTO: Readonly<Record<TomDoEvento, string>> = {
  entrega: 'bg-status-info',
  ok: 'bg-status-ok',
  warning: 'bg-status-warning',
  danger: 'bg-status-danger',
  chuva: 'bg-chart-3',
};

function agruparPorDia(eventos: ReadonlyArray<EventoDaLinhaDoTempo>) {
  const dias = [...new Set(eventos.map((evento) => evento.dia))];
  return dias.map((dia) => ({ dia, eventos: eventos.filter((evento) => evento.dia === dia) }));
}

function Evento({ evento }: { readonly evento: EventoDaLinhaDoTempo }) {
  return (
    <li className="flex gap-3.5 border-b border-border py-3.5">
      <span className="w-16 shrink-0 text-[13px] leading-4 text-muted-foreground tabular-nums">{evento.hora}</span>
      <span aria-hidden="true" className={`mt-1 size-3 shrink-0 rounded-full ${COR_DO_PONTO[evento.tom]}`} />
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-[15px] leading-[18px] font-semibold">{evento.titulo}</p>
        <p className="text-[13px] leading-4 text-muted-foreground">
          {evento.detalhe}
          {evento.emRevisao === null ? null : (
            <>
              {' · '}
              <span className="inline-flex items-center gap-1 font-semibold text-status-conflict">
                <GitMerge aria-hidden="true" className="size-3.5" />
                em revisão
              </span>{' '}
              ({evento.emRevisao})
            </>
          )}
        </p>
      </div>
    </li>
  );
}

function CorpoDaLinhaDoTempo({ eventos }: { readonly eventos: ReadonlyArray<EventoDaLinhaDoTempo> }) {
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const visiveis = eventos.filter((evento) => filtro === 'todos' || evento.categoria === filtro);
  return (
    <>
      <Filtros rotulo="Tipo de evento" opcoes={FILTROS} ativo={filtro} aoMudar={setFiltro} />
      {visiveis.length === 0 ? (
        <Vazio titulo="Nada neste filtro">Escolha outro tipo de evento.</Vazio>
      ) : (
        <div className="flex max-w-[820px] flex-col">
          {agruparPorDia(visiveis).map((grupo) => (
            <section key={grupo.dia} aria-label={grupo.dia}>
              <h2 className="border-b border-border py-2 font-body text-xs leading-4 font-semibold tracking-[0.1em] text-muted-foreground uppercase">
                {grupo.dia}
              </h2>
              <ul>
                {grupo.eventos.map((evento) => (
                  <Evento key={evento.id} evento={evento} />
                ))}
              </ul>
            </section>
          ))}
        </div>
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
      sobretitulo="Início · PBC › Linha do tempo"
      titulo="Linha do tempo"
      descricao="Tudo o que aconteceu na fazenda, num lugar só."
    >
      {(eventos) => <CorpoDaLinhaDoTempo eventos={eventos} />}
    </TelaDaFazenda>
  );
}
