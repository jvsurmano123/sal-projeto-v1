import type { ColunaDaTabela } from '@central/ui';
import { percentualDaCarga, BarraDeCarga } from './BarraDeCarga.tsx';
import { SeloDaCarga } from './SeloDaCarga.tsx';
import type { ConsultorDaEquipe } from '../tipos.ts';

export type FiltroDaEquipe = 'todos' | 'acima' | 'vermelho' | 'atrasadas';

export function filtrarEquipe(consultores: ReadonlyArray<ConsultorDaEquipe>, filtro: FiltroDaEquipe) {
  if (filtro === 'acima') return consultores.filter(({ horas, capacidade }) => horas > capacidade);
  if (filtro === 'vermelho') return consultores.filter(({ clientesNoVermelho }) => clientesNoVermelho > 0);
  if (filtro === 'atrasadas') return consultores.filter((c) => c.visitasFeitas < c.visitasContratadas);
  return consultores;
}

function Proporcao(props: { readonly feitas: number; readonly previstas: number }) {
  const largura = props.previstas === 0 ? 0 : Math.round((props.feitas / props.previstas) * 100);
  return (
    <span className="flex flex-col gap-1">
      <span>
        {String(props.feitas)} de {String(props.previstas)}
      </span>
      <span className="block h-1 w-28 bg-secondary">
        <span className="block h-1 bg-status-ok" style={{ width: `${String(largura)}%` }} />
      </span>
    </span>
  );
}

export function totalDaEquipe(consultores: ReadonlyArray<ConsultorDaEquipe>) {
  const soma = (campo: (c: ConsultorDaEquipe) => number) => consultores.reduce((total, c) => total + campo(c), 0);
  const horas = soma((c) => c.horas);
  const capacidade = soma((c) => c.capacidade);
  return {
    visitas: `${String(soma((c) => c.visitasFeitas))} de ${String(soma((c) => c.visitasContratadas))}`,
    entregas: `${String(soma((c) => c.entregasEmDia))} de ${String(soma((c) => c.entregasPrevistas))}`,
    alertas: soma((c) => c.alertas),
    vermelho: soma((c) => c.clientesNoVermelho),
    carga: `${String(horas)} h / ${String(capacidade)} h · ${String(percentualDaCarga(horas, capacidade))}%`,
  };
}

export function colunasDaEquipe(aoAbrir: (consultor: ConsultorDaEquipe) => void): ColunaDaTabela<ConsultorDaEquipe>[] {
  return [
    {
      id: 'consultor',
      titulo: 'Consultor',
      tipo: 'texto',
      ordenarPor: ({ nome }) => nome,
      celula: (consultor) => (
        <button
          type="button"
          aria-label={`Abrir ${consultor.nome}`}
          onClick={() => {
            aoAbrir(consultor);
          }}
          className="flex items-center gap-3 text-left"
        >
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground"
          >
            {consultor.iniciais}
          </span>
          <span className="flex flex-col items-start">
            <span className="font-semibold">{consultor.nome}</span>
            <span className="text-xs font-normal text-muted-foreground">{consultor.detalhe}</span>
          </span>
        </button>
      ),
    },
    {
      id: 'visitas',
      titulo: 'Visitas feitas × contratadas',
      tipo: 'texto',
      celula: (c) => <Proporcao feitas={c.visitasFeitas} previstas={c.visitasContratadas} />,
    },
    {
      id: 'entregas',
      titulo: 'Entregas em dia',
      tipo: 'numero',
      celula: (c) => `${String(c.entregasEmDia)} de ${String(c.entregasPrevistas)}`,
    },
    { id: 'alertas', titulo: 'Alertas', tipo: 'numero', ordenarPor: (c) => c.alertas, celula: (c) => c.alertas },
    { id: 'vermelho', titulo: 'No vermelho', tipo: 'numero', celula: (c) => c.clientesNoVermelho },
    {
      id: 'carga',
      titulo: 'Carga (h no mês × alvo)',
      tipo: 'texto',
      ordenarPor: (c) => percentualDaCarga(c.horas, c.capacidade),
      celula: (c) => (
        <span className="flex flex-col gap-1">
          <span className="tabular-nums">
            {String(c.horas)} h / {String(c.capacidade)} h · {String(percentualDaCarga(c.horas, c.capacidade))}%
          </span>
          <BarraDeCarga horas={c.horas} capacidade={c.capacidade} />
        </span>
      ),
    },
    { id: 'situacao', titulo: 'Situação', tipo: 'texto', celula: (c) => <SeloDaCarga situacao={c.situacao} /> },
  ];
}
