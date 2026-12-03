import type {
  FaixaDoSemaforo,
  IndicadorDeMeta,
  MetasDeExemplo,
} from '../../../funcionalidades/padroes-maxima/portas.ts';

function faixa(estado: FaixaDoSemaforo['estado'], texto: string, peso: number): FaixaDoSemaforo {
  return { estado, texto, peso };
}

const INDICADORES: ReadonlyArray<IndicadorDeMeta> = [
  {
    id: 'gmd',
    nome: 'GMD',
    unidade: 'kg/cab/dia',
    logica: 'Maior é melhor',
    alterado: 'nao',
    faixas: [
      faixa('danger', 'Crítico < 80%', 20),
      faixa('warning', 'Atenção 80–99%', 20),
      faixa('ok', 'Na meta ≥ 100%', 60),
    ],
  },
  {
    id: 'mortalidade',
    nome: 'Mortalidade',
    unidade: '% ao ano',
    logica: 'Menor é melhor',
    alterado: 'nao',
    faixas: [
      faixa('ok', 'Na meta ≤ 100%', 45),
      faixa('warning', 'Atenção até 150%', 25),
      faixa('danger', 'Crítico > 150%', 30),
    ],
  },
  {
    id: 'consumo',
    nome: 'Consumo de suplemento',
    unidade: 'g/cab/dia vs PAN',
    logica: 'Perto é melhor',
    alterado: 'sim',
    faixas: [
      faixa('danger', '< 75%', 20),
      faixa('warning', '75–89%', 15),
      faixa('ok', '90–110%', 30),
      faixa('warning', '111–125%', 15),
      faixa('danger', '> 125%', 20),
    ],
  },
  {
    id: 'lotacao',
    nome: 'Taxa de lotação',
    unidade: 'UA/ha vs capacidade',
    logica: 'Perto é melhor',
    alterado: 'nao',
    faixas: [
      faixa('warning', '< 70% subpastejo', 25),
      faixa('ok', '70–100%', 45),
      faixa('danger', '> 100% superlotado', 30),
    ],
  },
];

export const metasDeExemplo: MetasDeExemplo = {
  documento: {
    versaoPublicada: 2,
    baseadoEm: 'v2 (10/03/2026)',
    modoInicial: 'rascunho',
    alteracoesIniciais: 1,
    detalhe: '',
  },
  totalDoNucleo: 8,
  totalDeOpcionais: 14,
  indicadoresDoNucleo: INDICADORES,
  indicadoresRestantesDoNucleo: 4,
};
