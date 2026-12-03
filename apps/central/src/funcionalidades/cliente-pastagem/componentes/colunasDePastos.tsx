import type { PastoDaTelaDePastagem } from '@central/aplicacao';
import { SeloDeStatus } from '@central/ui';
import type { ColunaDeLeitura } from '../../cliente/index.ts';
import { percentualDeAee } from './agrupamentos.ts';
import { seloDaSituacao } from './situacaoDoPasto.ts';

type Coluna = ColunaDeLeitura<PastoDaTelaDePastagem>;

export type AcoesDasColunas = {
  readonly marcados: ReadonlySet<string>;
  readonly selecionadoId: string | undefined;
  readonly aoMarcar: (id: string) => void;
  readonly aoSelecionar: (id: string) => void;
};

function Selo({ pasto }: { readonly pasto: PastoDaTelaDePastagem }) {
  const selo = seloDaSituacao(pasto);
  return <SeloDeStatus estado={selo.estado} palavra={selo.palavra} {...(selo.icone ? { icone: selo.icone } : {})} />;
}

function colunaDeMarca(acoes: AcoesDasColunas): Coluna {
  return {
    id: 'marcar',
    titulo: 'Marcar',
    tipo: 'texto',
    celula: (pasto) => (
      <input
        type="checkbox"
        aria-label={`Marcar ${pasto.nome}`}
        checked={acoes.marcados.has(pasto.id)}
        onChange={() => {
          acoes.aoMarcar(pasto.id);
        }}
        className="size-5 accent-primary"
      />
    ),
  };
}

function colunaDeNome(acoes: AcoesDasColunas): Coluna {
  return {
    id: 'pasto',
    titulo: 'Pasto',
    tipo: 'texto',
    celula: (pasto) => (
      <button
        type="button"
        aria-pressed={pasto.id === acoes.selecionadoId}
        onClick={() => {
          acoes.aoSelecionar(pasto.id);
        }}
        className="min-h-11 cursor-pointer text-left font-semibold text-foreground hover:underline lg:min-h-0"
      >
        {pasto.nome}
      </button>
    ),
  };
}

function colunaDeLote(): Coluna {
  return {
    id: 'lote',
    titulo: 'Lote · cabeças',
    tipo: 'texto',
    celula: (pasto) =>
      pasto.lote === null ? (
        <span className="text-muted-foreground">sem lote</span>
      ) : (
        `${pasto.lote} · ${String(pasto.cabecas)}`
      ),
  };
}

export function colunasDePastos(acoes: AcoesDasColunas): readonly Coluna[] {
  return [
    colunaDeMarca(acoes),
    colunaDeNome(acoes),
    { id: 'retiro', titulo: 'Retiro', tipo: 'texto', celula: (pasto) => pasto.retiro },
    { id: 'area', titulo: 'Área (ha)', tipo: 'numero', celula: (pasto) => pasto.areaHa },
    { id: 'aee', titulo: 'AEE', tipo: 'numero', celula: (pasto) => `${String(percentualDeAee(pasto))}%` },
    { id: 'capim', titulo: 'Capim', tipo: 'texto', celula: (pasto) => pasto.capim },
    colunaDeLote(),
    { id: 'ua', titulo: 'Cap. UA', tipo: 'numero', celula: (pasto) => pasto.capacidadeUa },
    { id: 'lotacao', titulo: 'Lotação × suporte', tipo: 'texto', celula: (pasto) => <Selo pasto={pasto} /> },
    { id: 'cochos', titulo: 'Cochos', tipo: 'numero', celula: (pasto) => pasto.cochos },
  ];
}
