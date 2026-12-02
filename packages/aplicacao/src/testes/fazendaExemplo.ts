import type { CategoriaDoLote, OrigemDoPeso, UsuarioParaAutorizar } from '@central/dominio';
import {
  cabecasDeTeste,
  curvaDeGanhoDeTeste,
  fracaoDeTeste,
  fusoDeTeste,
  hectaresDeTeste,
  parametrosDaForrageiraDeTeste,
  parametrosDeManejoDeTeste,
  pesoMedioDeTeste,
  tabelaDeUaDeReferenciaDeTeste,
  tamanhoMaximoDeLoteDeTeste,
} from '@central/dominio/testes';
import type { FazendaDaLotacao } from '../pastagem/lotacaoConsultada.ts';
import type { PadroesVigentes, ParametrosDoPastoNaFazenda, PastoDaFazenda } from '../pastagem/portas.ts';
import type { LoteAtivo } from '../rebanho/portas.ts';
import type { PastagemEmMemoria } from './lotacaoEmMemoria.ts';

export const FAZENDA_EXEMPLO: FazendaDaLotacao = { id: 'fazenda-exemplo', fuso: fusoDeTeste('America/Cuiaba') };

export const RETIRO_DA_SEDE = 'retiro-sede';
export const RETIRO_DO_CORREGO = 'retiro-corrego';

const AREA_EFETIVA_DOS_PASTOS = {
  pasto01: 5.994,
  pasto02: 6.327,
  pasto03: 6.327,
  pasto04: 6.327,
  pasto05: 6.327,
  pasto06: 6.327,
  pasto07: 6.327,
  pasto08: 6.327,
  pasto09: 4.3035,
  pasto10: 4.3035,
  pasto11: 4.3035,
  pasto12: 4.3035,
  pasto13: 4.3035,
  pasto14: 4.3035,
  pasto15: 4.3035,
  pasto16: 4.3035,
  pasto17: 11.616,
  pasto18: 11.616,
  pasto19: 15.488,
  pasto20: 4.114,
  pasto21: 5.445,
  pasto22: 3.63,
  pasto23: 5.808,
  pasto24: 2.55,
  pasto25: 7.865,
  pasto26: 3.388,
  pasto27: 9.438,
  pasto28: 7.744,
  pasto29: 8.712,
  pasto30: 13.068,
  pasto31: 27.104,
  pasto32: 27.104,
  pasto33: 10.89,
  pasto34: 12.584,
  pasto35: 15.972,
  pasto36: 34.848,
};

const PRIMEIRO_PASTO_COM_AJUSTE_LOCAL = 17;
const PASTO_COM_AEE_DE_80 = 35;
const AEE_DE_80 = 0.8;
const DIGITOS_DO_NUMERO_DO_PASTO = 2;
const META_DE_PASTOS_DENTRO_DO_SUPORTE = 0.9;
const META_DE_LOTES_ADEQUADOS = 0.97;

export function idDoPasto(numero: number): string {
  return `pasto-${String(numero).padStart(DIGITOS_DO_NUMERO_DO_PASTO, '0')}`;
}

const PASTOS: ReadonlyArray<PastoDaFazenda> = Object.values(AREA_EFETIVA_DOS_PASTOS).map((area, indice) => {
  const numero = indice + 1;
  return {
    pastoId: idDoPasto(numero),
    nome: `Pasto ${String(numero).padStart(DIGITOS_DO_NUMERO_DO_PASTO, '0')}`,
    retiroId: numero < PRIMEIRO_PASTO_COM_AJUSTE_LOCAL ? RETIRO_DA_SEDE : RETIRO_DO_CORREGO,
    areaFormada: hectaresDeTeste(numero === PASTO_COM_AEE_DE_80 ? area / AEE_DE_80 : area),
  };
});

export const BRAQUIARAO = 'forrageira-braquiarao';

export const AJUSTE_DO_PASTO_EM_BAIXADA = {
  justificativa: 'Pastos do córrego em baixada úmida produzem menos que a tabela',
  valores: { producaoPotencial: 9500, diferimento: 4000 },
};

const PARAMETROS: ReadonlyArray<ParametrosDoPastoNaFazenda> = PASTOS.map((pasto, indice) => {
  const numero = indice + 1;
  const comum = {
    pastoId: pasto.pastoId,
    forrageiraId: BRAQUIARAO,
    fracaoDeAreaEfetiva: fracaoDeTeste(numero === PASTO_COM_AEE_DE_80 ? AEE_DE_80 : 1),
    fracaoDeProducaoEfetiva: fracaoDeTeste(1),
  };
  return numero < PRIMEIRO_PASTO_COM_AJUSTE_LOCAL ? comum : { ...comum, ajuste: AJUSTE_DO_PASTO_EM_BAIXADA };
});

export const PASTAGEM_DA_FAZENDA_EXEMPLO: PastagemEmMemoria = { pastos: PASTOS, parametros: PARAMETROS, vedacoes: [] };

export type LoteDeTeste = {
  readonly loteId: string;
  readonly pasto: number;
  readonly categoria: CategoriaDoLote;
  readonly cabecas: number;
  readonly quilos?: number;
  readonly origem?: OrigemDoPeso;
};

export function loteNoPasto({ loteId, pasto, categoria, cabecas, quilos, origem = 'pesagem' }: LoteDeTeste): LoteAtivo {
  return {
    loteId,
    nome: loteId,
    local: { tipo: 'pasto', pastoId: idDoPasto(pasto) },
    composicao: [
      quilos === undefined
        ? { categoria, cabecas: cabecasDeTeste(cabecas) }
        : { categoria, cabecas: cabecasDeTeste(cabecas), pesoMedio: pesoMedioDeTeste(quilos, origem) },
    ],
  };
}

export const LOTES_DA_FAZENDA_EXEMPLO: ReadonlyArray<LoteAtivo> = [
  loteNoPasto({ loteId: 'lote-garrotes-a', pasto: 1, categoria: 'garrote', cabecas: 126, quilos: 325.7260273972603 }),
  loteNoPasto({ loteId: 'lote-garrotes-b', pasto: 1, categoria: 'garrote', cabecas: 20, quilos: 325.7260273972603 }),
  loteNoPasto({
    loteId: 'lote-bezerros',
    pasto: 11,
    categoria: 'bezerro_desmamado',
    cabecas: 111,
    quilos: 273.587786259542,
  }),
  loteNoPasto({
    loteId: 'lote-bezerras',
    pasto: 11,
    categoria: 'bezerra_desmamada',
    cabecas: 20,
    quilos: 273.587786259542,
  }),
  loteNoPasto({ loteId: 'lote-novilhas', pasto: 24, categoria: 'novilha', cabecas: 8, quilos: 296 }),
  loteNoPasto({ loteId: 'lote-garrotes-c', pasto: 25, categoria: 'garrote', cabecas: 75, quilos: 330 }),
  loteNoPasto({ loteId: 'lote-bois', pasto: 35, categoria: 'boi_terminacao', cabecas: 87, quilos: 400 }),
];

const DISTRIBUICAO_DO_GANHO_DA_SPEC_0005 = [0.16, 0.18, 0.15, 0.09, 0.06, 0.05, 0.02, 0.01, 0, 0.04, 0.09, 0.15];

function curvaDaSpec0005(grupo: string, pesoDeSaidaEmQuilos: number) {
  return {
    grupo,
    curva: curvaDeGanhoDeTeste({
      ganhoAnualPorCabeca: 5.5,
      pesoDeSaidaEmQuilos,
      distribuicaoMensal: DISTRIBUICAO_DO_GANHO_DA_SPEC_0005,
    }),
  };
}

export const PADROES_VIGENTES: PadroesVigentes = {
  forrageiras: {
    versao: 4,
    parametros: new Map([
      [
        BRAQUIARAO,
        parametrosDaForrageiraDeTeste({
          producaoPotencial: 11000,
          diferimento: 6500,
          densidadeEmKgMsPorCm: 90,
          diasDeSafra: 150,
          alturas: { entradaEmCm: 45, saidaEmCm: 25 },
        }),
      ],
    ]),
  },
  parametrosDeManejo: {
    versao: 2,
    manejo: parametrosDeManejoDeTeste({
      ofertaDeForragemNasAguas: 0.05,
      ofertaDeForragemNaSeca: 0.05,
      consumoDoPesoVivo: 0.025,
      faixasDeLotacao: { limiteDoVerde: 1, limiteDoAmarelo: 1.1 },
      mesDeInicioDasAguas: 11,
      materiaSecaDaSilagem: 0.33,
      toneladasDeSilagemPorHectare: 40,
    }),
    tamanhoMaximoDeLote: tamanhoMaximoDeLoteDeTeste({
      bezerros: 240,
      garrotes: 120,
      engorda: 80,
      bezerras: 360,
      novilhas_vacas: 180,
    }),
    metas: {
      pastosDentroDoSuporte: fracaoDeTeste(META_DE_PASTOS_DENTRO_DO_SUPORTE),
      lotesAdequados: fracaoDeTeste(META_DE_LOTES_ADEQUADOS),
    },
    curvasDeGanho: [curvaDaSpec0005('Boi', 525), curvaDaSpec0005('Garrote', 300), curvaDaSpec0005('Bezerro', 420)],
  },
  categorias: {
    versao: 1,
    uaDeReferencia: tabelaDeUaDeReferenciaDeTeste({
      bezerro_mamando: 0.25,
      bezerra_mamando: 0.25,
      bezerro_desmamado: 0.45,
      bezerra_desmamada: 0.45,
      garrote: 0.7,
      tourinho: 0.75,
      novilha: 0.65,
      boi_magro: 0.95,
      novilha_erada: 0.8,
      boi_terminacao: 1.15,
      vaca_solteira: 1,
      vaca_prenhe: 1.05,
      vaca_com_cria: 1,
      primipara: 0.95,
      vaca_descarte: 1,
      touro: 1.6,
      touro_descarte: 1.6,
      rufiao: 1.1,
    }),
  },
};

export const CONSULTOR_RESPONSAVEL: UsuarioParaAutorizar = {
  id: 'usuario-consultor-responsavel',
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA_EXEMPLO.id }],
  equipeMaxima: ['consultor'],
};

export const CONSULTOR_SECUNDARIO: UsuarioParaAutorizar = {
  id: 'usuario-consultor-secundario',
  vinculos: [{ papel: 'consultor_secundario', fazendaId: FAZENDA_EXEMPLO.id }],
  equipeMaxima: ['consultor'],
};

export const VAQUEIRO: UsuarioParaAutorizar = {
  id: 'usuario-vaqueiro',
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA_EXEMPLO.id, perfil: 'vaqueiro', retiros: [] }],
  equipeMaxima: [],
};

export const CONSULTOR_DE_OUTRA_FAZENDA: UsuarioParaAutorizar = {
  id: 'usuario-consultor-de-outra-fazenda',
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: 'fazenda-vizinha' }],
  equipeMaxima: ['consultor'],
};
