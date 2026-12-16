import type { ColunaDaTabela } from '@central/ui';
import { percentualDaCarga, BarraDeCarga } from './BarraDeCarga.tsx';
import { SeloDaCarga } from './SeloDaCarga.tsx';
import { cargaConhecida, ouSemBase, SemBase } from './SemBase.tsx';
import type { ConsultorDaEquipe } from '../tipos.ts';

export type FiltroDaEquipe = 'todos' | 'acima' | 'vermelho' | 'atrasadas';

function acimaDaCapacidade({ horas, capacidade }: ConsultorDaEquipe) {
  const carga = cargaConhecida(horas, capacidade);
  return carga !== null && carga.horas > carga.capacidade;
}

export function filtrarEquipe(consultores: ReadonlyArray<ConsultorDaEquipe>, filtro: FiltroDaEquipe) {
  if (filtro === 'acima') return consultores.filter(acimaDaCapacidade);
  if (filtro === 'vermelho') return consultores.filter(({ clientesNoVermelho }) => (clientesNoVermelho ?? 0) > 0);
  if (filtro === 'atrasadas')
    return consultores.filter((c) => c.visitasContratadas !== null && c.visitasFeitas < c.visitasContratadas);
  return consultores;
}

function Proporcao(props: { readonly feitas: number; readonly previstas: number | null }) {
  if (props.previstas === null) {
    return (
      <span className="flex flex-col">
        <span>{String(props.feitas)} feitas</span>
        <span className="text-xs">
          contratadas: <SemBase />
        </span>
      </span>
    );
  }
  const largura = props.previstas === 0 ? 0 : Math.min(100, Math.round((props.feitas / props.previstas) * 100));
  return (
    <span className="flex flex-col gap-1">
      <span>
        {String(props.feitas)} de {props.previstas.toLocaleString('pt-BR')}
      </span>
      <span className="block h-1 w-28 bg-secondary">
        <span className="block h-1 bg-status-ok" style={{ width: `${String(largura)}%` }} />
      </span>
    </span>
  );
}

function somaConhecida(consultores: ReadonlyArray<ConsultorDaEquipe>, campo: (c: ConsultorDaEquipe) => number | null) {
  const valores = consultores.map(campo);
  if (valores.some((valor) => valor === null)) return null;
  return valores.reduce<number>((total, valor) => total + (valor ?? 0), 0);
}

function deOuSemBase(feitas: number | null, previstas: number | null) {
  return feitas === null || previstas === null ? (
    <SemBase />
  ) : (
    `${feitas.toLocaleString('pt-BR')} de ${previstas.toLocaleString('pt-BR')}`
  );
}

export function totalDaEquipe(consultores: ReadonlyArray<ConsultorDaEquipe>) {
  const soma = (campo: (c: ConsultorDaEquipe) => number | null) => somaConhecida(consultores, campo);
  const carga = cargaConhecida(
    soma((c) => c.horas),
    soma((c) => c.capacidade),
  );
  return {
    visitas: deOuSemBase(
      soma((c) => c.visitasFeitas),
      soma((c) => c.visitasContratadas),
    ),
    entregas: deOuSemBase(
      soma((c) => c.entregasEmDia),
      soma((c) => c.entregasVencidas),
    ),
    alertas: ouSemBase(soma((c) => c.alertas)),
    vermelho: ouSemBase(soma((c) => c.clientesNoVermelho)),
    carga:
      carga === null ? (
        <SemBase />
      ) : (
        `${String(carga.horas)} h / ${String(carga.capacidade)} h · ${String(percentualDaCarga(carga.horas, carga.capacidade))}%`
      ),
  };
}

function CelulaDaCarga({ consultor }: { readonly consultor: ConsultorDaEquipe }) {
  const carga = cargaConhecida(consultor.horas, consultor.capacidade);
  if (carga === null) return <SemBase />;
  return (
    <span className="flex flex-col gap-1">
      <span className="tabular-nums">
        {String(carga.horas)} h / {String(carga.capacidade)} h ·{' '}
        {String(percentualDaCarga(carga.horas, carga.capacidade))}%
      </span>
      <BarraDeCarga horas={carga.horas} capacidade={carga.capacidade} />
    </span>
  );
}

function ordemDaCarga({ horas, capacidade }: ConsultorDaEquipe) {
  const carga = cargaConhecida(horas, capacidade);
  return carga === null ? -1 : percentualDaCarga(carga.horas, carga.capacidade);
}

function NomeDoConsultor(props: { readonly consultor: ConsultorDaEquipe; readonly aoAbrir: () => void }) {
  const { consultor } = props;
  return (
    <button
      type="button"
      aria-label={`Abrir ${consultor.nome}`}
      onClick={props.aoAbrir}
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
  );
}

export function colunasDaEquipe(aoAbrir: (consultor: ConsultorDaEquipe) => void): ColunaDaTabela<ConsultorDaEquipe>[] {
  return [
    {
      id: 'consultor',
      titulo: 'Consultor',
      tipo: 'texto',
      ordenarPor: ({ nome }) => nome,
      celula: (consultor) => (
        <NomeDoConsultor
          consultor={consultor}
          aoAbrir={() => {
            aoAbrir(consultor);
          }}
        />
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
      titulo: 'Entregas em dia (das vencidas)',
      tipo: 'numero',
      celula: (c) => deOuSemBase(c.entregasEmDia, c.entregasVencidas),
    },
    {
      id: 'alertas',
      titulo: 'Alertas',
      tipo: 'numero',
      ordenarPor: (c) => c.alertas ?? -1,
      celula: (c) => ouSemBase(c.alertas),
    },
    { id: 'vermelho', titulo: 'No vermelho', tipo: 'numero', celula: (c) => ouSemBase(c.clientesNoVermelho) },
    {
      id: 'carga',
      titulo: 'Carga (h no mês × alvo)',
      tipo: 'texto',
      ordenarPor: ordemDaCarga,
      celula: (c) => <CelulaDaCarga consultor={c} />,
    },
    { id: 'situacao', titulo: 'Situação', tipo: 'texto', celula: (c) => <SeloDaCarga situacao={c.situacao} /> },
  ];
}

export function totalDosIndicadores(consultores: ReadonlyArray<ConsultorDaEquipe>) {
  const soma = (campo: (c: ConsultorDaEquipe) => number | null) => somaConhecida(consultores, campo);
  return {
    feitas: soma((c) => c.visitasFeitas) ?? 0,
    contratadas: soma((c) => c.visitasContratadas),
    emDia: soma((c) => c.entregasEmDia),
    previstas: soma((c) => c.entregasPrevistas),
    vencidas: soma((c) => c.entregasVencidas),
  };
}
