import {
  criarRepositorioDasForrageirasEmMemoria,
  criarRepositorioDeAjustesDaFazendaEmMemoria,
  criarRepositorioDoPadraoDeManejoEmMemoria,
} from '@central/aplicacao/testes';
import {
  criarDiaDaFazenda,
  ErroInterno,
  VERSAO_REGRA_DA_TABELA_DE_FORRAGEIRAS,
  type DiaDaFazenda,
  type DocumentoDasForrageiras,
  type DocumentoDoPadraoDeManejo,
  type ForrageiraInformada,
  type PadraoDeManejoInformado,
} from '@central/dominio';

const GANHO_DO_MES_NA_PLANILHA = [0.16, 0.18, 0.15, 0.09, 0.06, 0.05, 0.02, 0.01, 0, 0.04, 0.09, 0.15];

const GANHO_DO_MES_NO_DESPONTE = [0.1, 0.1, 0.1, 0.08, 0.08, 0.08, 0.08, 0.08, 0.08, 0.08, 0.07, 0.07];

const PADRAO_DA_PLANILHA: PadraoDeManejoInformado = {
  parametros: {
    ofertaDeForragemNasAguas: 0.05,
    ofertaDeForragemNaSeca: 0.05,
    consumoDoPesoVivo: 0.022,
    faixasDeLotacao: { limiteDoVerde: 1, limiteDoAmarelo: 1.1 },
    mesDeInicioDasAguas: 11,
    materiaSecaDaSilagem: 0.33,
    toneladasDeSilagemPorHectare: 40,
  },
  tamanhoMaximoDeLote: { bezerros: 240, garrotes: 120, engorda: 80, bezerras: 360, novilhas_vacas: 180 },
  curvasDeGanho: [
    {
      grupo: 'BOI',
      curva: { ganhoAnualPorCabeca: 5.5, pesoDeSaidaEmQuilos: 525, distribuicaoMensal: GANHO_DO_MES_NA_PLANILHA },
    },
    {
      grupo: 'GARROTE',
      curva: { ganhoAnualPorCabeca: 5.5, pesoDeSaidaEmQuilos: 300, distribuicaoMensal: GANHO_DO_MES_NA_PLANILHA },
    },
    {
      grupo: 'BEZERRO',
      curva: { ganhoAnualPorCabeca: 5.5, pesoDeSaidaEmQuilos: 420, distribuicaoMensal: GANHO_DO_MES_NA_PLANILHA },
    },
    {
      grupo: 'DESPONTE',
      curva: { ganhoAnualPorCabeca: 7.5, pesoDeSaidaEmQuilos: 525, distribuicaoMensal: GANHO_DO_MES_NO_DESPONTE },
    },
    {
      grupo: 'REPASSE',
      curva: { ganhoAnualPorCabeca: 6, pesoDeSaidaEmQuilos: 525, distribuicaoMensal: GANHO_DO_MES_NA_PLANILHA },
    },
  ],
};

const PADRAO_DA_V2: PadraoDeManejoInformado = {
  ...PADRAO_DA_PLANILHA,
  parametros: { ...PADRAO_DA_PLANILHA.parametros, consumoDoPesoVivo: 0.025, mesDeInicioDasAguas: 10 },
};

const RASCUNHO_DA_V3: PadraoDeManejoInformado = {
  parametros: { ...PADRAO_DA_V2.parametros, ofertaDeForragemNaSeca: 0.055 },
  tamanhoMaximoDeLote: { ...PADRAO_DA_V2.tamanhoMaximoDeLote, garrotes: 150 },
  curvasDeGanho: PADRAO_DA_V2.curvasDeGanho.map((curvaDoGrupo) =>
    curvaDoGrupo.grupo === 'REPASSE'
      ? {
          grupo: curvaDoGrupo.grupo,
          curva: { ...curvaDoGrupo.curva, distribuicaoMensal: [0.15, ...GANHO_DO_MES_NA_PLANILHA.slice(1)] },
        }
      : curvaDoGrupo,
  ),
};

function dia(texto: string): DiaDaFazenda {
  const criado = criarDiaDaFazenda(texto);
  if (!criado.ok) throw new ErroInterno(`dia inválido nos padrões da Fazenda Exemplo: ${texto}`);
  return criado.valor;
}

const VERSOES_USADAS = { padroes: [], regra: 1 } as const;

export const DOCUMENTO_DO_PADRAO_DA_FAZENDA_EXEMPLO: DocumentoDoPadraoDeManejo = {
  versoes: [
    { numero: 1, conteudo: PADRAO_DA_PLANILHA, vigenteDesde: dia('2026-11-01'), versoesUsadas: VERSOES_USADAS },
    { numero: 2, conteudo: PADRAO_DA_V2, vigenteDesde: dia('2026-11-20'), versoesUsadas: VERSOES_USADAS },
  ],
  rascunho: { conteudo: RASCUNHO_DA_V3, baseadoNa: 2 },
};

function forrageira(
  [codigo, nome, sigla]: readonly [string, string, string],
  [producaoPotencial, diferimento, densidadeEmKgMsPorCm, alturas]: readonly [
    number,
    number,
    number,
    ForrageiraInformada['parametros']['alturas'],
  ],
): ForrageiraInformada {
  return {
    codigo,
    nome,
    sigla,
    parametros: { producaoPotencial, diferimento, densidadeEmKgMsPorCm, diasDeSafra: 150, alturas },
  };
}

const TABELA_DA_V4 = {
  forrageiras: [
    forrageira(['braquiarao', 'Braquiarão (Marandu)', 'Bra'], [11_000, 6_500, 90, { entradaEmCm: 45, saidaEmCm: 25 }]),
    forrageira(['decumbens', 'Decumbens', 'Dec'], [8_500, 4_000, 90, { entradaEmCm: 30, saidaEmCm: 15 }]),
    forrageira(['mombaca', 'Mombaça', 'Mom'], [14_000, 6_000, 80, { entradaEmCm: 80, saidaEmCm: 40 }]),
    forrageira(['coloniao', 'Colonião', 'Col'], [12_000, 5_500, 80, { entradaEmCm: 80, saidaEmCm: 40 }]),
    forrageira(
      ['braquiarao_decumbens', 'Braquiarão + decumbens', 'Bra/Dec'],
      [9_500, 4_000, 90, { entradaEmCm: 35, saidaEmCm: 20 }],
    ),
    forrageira(['jaragua', 'Jaraguá', 'Jar'], [7_500, 3_500, 80, { entradaEmCm: 60, saidaEmCm: 30 }]),
    forrageira(['angola', 'Angola', 'Ang'], [9_000, 3_000, 70, 'sem_altura']),
  ],
};

export const DOCUMENTO_DAS_FORRAGEIRAS_DA_FAZENDA_EXEMPLO: DocumentoDasForrageiras = {
  versoes: [
    {
      numero: 4,
      conteudo: TABELA_DA_V4,
      vigenteDesde: dia('2026-07-15'),
      versoesUsadas: { padroes: [], regra: VERSAO_REGRA_DA_TABELA_DE_FORRAGEIRAS },
    },
  ],
  rascunho: null,
};

export function criarPadroesDaFazendaExemplo() {
  const padroes = criarRepositorioDoPadraoDeManejoEmMemoria();
  void padroes.salvar(DOCUMENTO_DO_PADRAO_DA_FAZENDA_EXEMPLO);
  return {
    padroes,
    ajustes: criarRepositorioDeAjustesDaFazendaEmMemoria(),
    forrageiras: criarRepositorioDasForrageirasEmMemoria(DOCUMENTO_DAS_FORRAGEIRAS_DA_FAZENDA_EXEMPLO),
  };
}
