import type { Meta, StoryObj } from '@storybook/react-vite';

import { SeloDeStatus, type EstadoDoSelo } from './SeloDeStatus';
import { TabelaDensa, type ColunaDaTabela } from './TabelaDensa';

type LoteDeExemplo = {
  codigo: string;
  categoria: string;
  pasto: string;
  cabecas: number;
  peso: number | undefined;
  lotacao: string;
  consumo: string;
  situacao: EstadoDoSelo;
  palavra: string;
};

const LOTES: readonly LoteDeExemplo[] = [
  {
    codigo: 'L-07 Vacas paridas',
    categoria: 'Vaca + bezerro ao pé',
    pasto: 'Baixadão',
    cabecas: 612,
    peso: 438,
    lotacao: '1,04',
    consumo: '96 g/cab/dia',
    situacao: 'ok',
    palavra: 'Na meta',
  },
  {
    codigo: 'L-14 Garrotes',
    categoria: 'Garrote 12–24 m',
    pasto: 'Aroeira',
    cabecas: 412,
    peso: 312,
    lotacao: '1,32',
    consumo: '182 g/cab/dia',
    situacao: 'warning',
    palavra: 'Atenção · lotação',
  },
  {
    codigo: 'L-21 Novilhas',
    categoria: 'Novilha 12–24 m',
    pasto: 'Sucupira',
    cabecas: 380,
    peso: undefined,
    lotacao: '≈ 0,81',
    consumo: 'sem plano',
    situacao: 'estimated',
    palavra: 'Estimado',
  },
  {
    codigo: 'L-03 Bois terminação',
    categoria: 'Boi > 36 m',
    pasto: 'Jatobá',
    cabecas: 286,
    peso: 512,
    lotacao: '1,11',
    consumo: '262 g/cab/dia',
    situacao: 'ok',
    palavra: 'Na meta',
  },
  {
    codigo: 'L-18 Bezerros desmama',
    categoria: 'Bezerro 7–12 m',
    pasto: 'Capão Seco',
    cabecas: 498,
    peso: 196,
    lotacao: '0,88',
    consumo: '90 g/cab/dia',
    situacao: 'danger',
    palavra: 'Crítico · −25%',
  },
];

const formatar = (numero: number) => numero.toLocaleString('pt-BR');

const COLUNAS: readonly ColunaDaTabela<LoteDeExemplo>[] = [
  { id: 'lote', titulo: 'Lote', tipo: 'texto', celula: (lote) => lote.codigo, ordenarPor: (lote) => lote.codigo },
  { id: 'categoria', titulo: 'Categoria', tipo: 'texto', celula: (lote) => lote.categoria },
  { id: 'pasto', titulo: 'Pasto', tipo: 'texto', celula: (lote) => lote.pasto, ordenarPor: (lote) => lote.pasto },
  {
    id: 'cabecas',
    titulo: 'Cab',
    tipo: 'numero',
    celula: (lote) => formatar(lote.cabecas),
    ordenarPor: (lote) => lote.cabecas,
  },
  {
    id: 'peso',
    titulo: 'Peso médio',
    tipo: 'numero',
    celula: (lote) =>
      lote.peso === undefined ? (
        <span className="text-muted-foreground">sem pesagem</span>
      ) : (
        `${formatar(lote.peso)} kg`
      ),
    ordenarPor: (lote) => lote.peso ?? 0,
  },
  { id: 'lotacao', titulo: 'UA/ha', tipo: 'numero', celula: (lote) => lote.lotacao },
  { id: 'consumo', titulo: 'Consumo', tipo: 'numero', celula: (lote) => lote.consumo },
  {
    id: 'situacao',
    titulo: 'Situação',
    tipo: 'texto',
    celula: (lote) => <SeloDeStatus estado={lote.situacao} palavra={lote.palavra} />,
  },
];

const somarCabecas = (lotes: readonly LoteDeExemplo[]) => lotes.reduce((soma, lote) => soma + lote.cabecas, 0);

const BUSCA = { rotulo: 'Buscar lote por código ou nome', textoDaLinha: (lote: LoteDeExemplo) => lote.codigo };

const contarLotes = (lotes: readonly LoteDeExemplo[]) =>
  `${formatar(lotes.length)} ${lotes.length === 1 ? 'lote' : 'lotes'} · ${formatar(somarCabecas(lotes))} cab`;

function BotaoExportar() {
  return (
    <button
      type="button"
      className="inline-flex h-9 cursor-pointer items-center border border-input bg-card px-3 text-sm font-medium hover:bg-secondary"
    >
      Exportar
    </button>
  );
}

function CatalogoDaTabela() {
  return (
    <div className="flex max-w-conteudo flex-col gap-8">
      <h1 className="text-titulo-1">Tabela densa</h1>
      <TabelaDensa
        rotulo="Lotes da fazenda"
        colunas={COLUNAS}
        linhas={LOTES}
        chaveDaLinha={(lote) => lote.codigo}
        busca={BUSCA}
        contador={contarLotes}
        vazio="Nenhum lote encontrado. Limpe a busca para ver todos."
        total={(lotes) => ({ cabecas: formatar(somarCabecas(lotes)), peso: '357 kg', lotacao: '≈ 1,05' })}
        acoes={<BotaoExportar />}
      />
      <section className="flex flex-col gap-3">
        <h2 className="text-titulo-2">Carregando</h2>
        <TabelaDensa
          rotulo="Lotes da fazenda carregando"
          colunas={COLUNAS}
          linhas={[]}
          chaveDaLinha={(lote) => lote.codigo}
          busca={BUSCA}
          contador={contarLotes}
          vazio="Nenhum lote."
          situacao="carregando"
        />
      </section>
    </div>
  );
}

const meta = {
  title: '01 · Design system/07 · Componentes · Dados/Tabela densa',
  component: CatalogoDaTabela,
} satisfies Meta<typeof CatalogoDaTabela>;

export default meta;

type Historia = StoryObj<typeof meta>;

export const Claro: Historia = { globals: { tema: 'claro' } };

export const Escuro: Historia = { globals: { tema: 'escuro' } };
