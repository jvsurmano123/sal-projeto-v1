import type {
  DadosDaLinhaDoTempoDaTelaDeVisao,
  EventoDaLinhaDoTempoDaTelaDeVisao,
  TipoDeEventoDaLinhaDoTempoDaTelaDeVisao,
} from '@central/aplicacao';
import { useState } from 'react';
import { Link } from 'react-router';
import { useCasosDeUso } from '../../../app/ProvedorDeCasosDeUso';
import { enderecoDaFazenda } from '../../carteira/index.ts';
import { ChipDeFiltro, PaginaDaAba, Seletor, useDadosDaTela } from '../../cliente/index.ts';
import { EventoDaLinhaDoTempo } from '../componentes/EventoDaLinhaDoTempo.tsx';

export const prancheta = 'T-201' as const;

type Filtro = TipoDeEventoDaLinhaDoTempoDaTelaDeVisao | 'todos';

const CHIPS: readonly { readonly valor: Filtro; readonly rotulo: string }[] = [
  { valor: 'todos', rotulo: 'Todos' },
  { valor: 'rebanho', rotulo: 'Eventos do rebanho' },
  { valor: 'entrega', rotulo: 'Entregas' },
  { valor: 'visita', rotulo: 'Visitas' },
  { valor: 'acao', rotulo: 'Ações' },
  { valor: 'alerta', rotulo: 'Alertas' },
  { valor: 'pastagem', rotulo: 'Pastagem' },
];

function contar(eventos: readonly EventoDaLinhaDoTempoDaTelaDeVisao[], filtro: Filtro) {
  return filtro === 'todos' ? eventos.length : eventos.filter((evento) => evento.tipo === filtro).length;
}

function agruparPorDia(eventos: readonly EventoDaLinhaDoTempoDaTelaDeVisao[]) {
  return eventos.reduce<{ dia: string; eventos: EventoDaLinhaDoTempoDaTelaDeVisao[] }[]>((grupos, evento) => {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo?.dia === evento.dia)
      return [...grupos.slice(0, -1), { dia: ultimo.dia, eventos: [...ultimo.eventos, evento] }];
    return [...grupos, { dia: evento.dia, eventos: [evento] }];
  }, []);
}

function Feed(props: { readonly linhaDoTempo: DadosDaLinhaDoTempoDaTelaDeVisao; readonly fazendaId: string }) {
  const [dias, setDias] = useState('30');
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const noPeriodo = props.linhaDoTempo.eventos.filter((evento) => evento.diasAtras <= Number(dias));
  const visiveis = filtro === 'todos' ? noPeriodo : noPeriodo.filter((evento) => evento.tipo === filtro);
  return (
    <>
      <Seletor
        rotulo="Período"
        valor={dias}
        opcoes={props.linhaDoTempo.periodos.map((periodo) => ({ valor: String(periodo.dias), rotulo: periodo.rotulo }))}
        aoMudar={setDias}
      />
      <div role="group" aria-label="Tipo de evento" className="flex flex-wrap gap-2">
        {CHIPS.map((chip) => (
          <ChipDeFiltro
            key={chip.valor}
            ativo={chip.valor === filtro ? 'sim' : 'nao'}
            aoClicar={() => {
              setFiltro(chip.valor);
            }}
          >
            {chip.rotulo} · {contar(noPeriodo, chip.valor)}
          </ChipDeFiltro>
        ))}
      </div>
      {visiveis.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum evento neste período e tipo.</p>
      ) : (
        <div className="flex flex-col border border-border">
          {agruparPorDia(visiveis).map((grupo) => (
            <section key={grupo.dia} aria-label={grupo.dia}>
              <h3 className="bg-secondary px-4 py-2 text-xs font-semibold tracking-[0.1em] text-muted-foreground uppercase">
                {grupo.dia}
              </h3>
              <ul>
                {grupo.eventos.map((evento) => (
                  <EventoDaLinhaDoTempo key={evento.id} evento={evento} fazendaId={props.fazendaId} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      <p className="text-[13px] leading-[18px] text-muted-foreground">{props.linhaDoTempo.regra}</p>
    </>
  );
}

export function TelaLinhaDoTempo() {
  const { paginaDoCliente } = useCasosDeUso();
  const leitura = useDadosDaTela(paginaDoCliente.visao.linhaDoTempo);
  return (
    <PaginaDaAba
      titulo="Linha do tempo da fazenda"
      descricao={
        <Link
          to={enderecoDaFazenda(leitura.fazendaId, 'pbc')}
          className="inline-flex min-h-11 items-center text-primary lg:min-h-0"
        >
          ‹ Visão · PBC
        </Link>
      }
      leitura={leitura}
    >
      {(linhaDoTempo) => <Feed linhaDoTempo={linhaDoTempo} fazendaId={leitura.fazendaId} />}
    </PaginaDaAba>
  );
}
