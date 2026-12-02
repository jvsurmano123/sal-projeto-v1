import type { CategoriaDoLote, OrigemDoPeso, UsuarioParaAutorizar } from '@central/dominio';
import {
  cabecasDeTeste,
  fracaoDeTeste,
  fusoDeTeste,
  hectaresDeTeste,
  parametrosDaForrageiraDeTeste,
  parametrosDeManejoDeTeste,
  pesoMedioDeTeste,
  tabelaDeUaDeReferenciaDeTeste,
  tamanhoMaximoDeLoteDeTeste,
} from '@central/dominio/testes';
import type { FazendaDaLotacao } from '../pastagem/lotacaoConsultada';
import type { PadroesVigentes, ParametrosDoPastoNaFazenda, PastoDaFazenda } from '../pastagem/portas';
import type { LoteAtivo } from '../rebanho/portas';
import type { PastagemEmMemoria } from './emMemoria';

export const FAZENDA_EXEMPLO: FazendaDaLotacao = { id: 'fazenda-exemplo', fuso: fusoDeTeste('America/Cuiaba') };

export const RETIRO_DA_SEDE = 'retiro-sede';
export const RETIRO_DO_CORREGO = 'retiro-corrego';

const AREA_EFETIVA_DOS_PASTOS = [
  5.994, 6.327, 6.327, 6.327, 6.327, 6.327, 6.327, 6.327, 4.3035, 4.3035, 4.3035, 4.3035, 4.3035, 4.3035, 4.3035,
  4.3035, 11.616, 11.616, 15.488, 4.114, 5.445, 3.63, 5.808, 2.55, 7.865, 3.388, 9.438, 7.744, 8.712, 13.068, 27.104,
  27.104, 10.89, 12.584, 15.972, 34.848,
];

const PRIMEIRO_PASTO_COM_AJUSTE_LOCAL = 17;
const PASTO_COM_AEE_DE_80 = 35;
const AEE_DE_80 = 0.8;

export function idDoPasto(numero: number): string {
  return `pasto-${String(numero).padStart(2, '0')}`;
}

const PASTOS: ReadonlyArray<PastoDaFazenda> = AREA_EFETIVA_DOS_PASTOS.map((area, indice) => {
  const numero = indice + 1;
  return {
    pastoId: idDoPasto(numero),
    nome: `Pasto ${String(numero).padStart(2, '0')}`,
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

export function loteNoPasto(
  loteId: string,
  numeroDoPasto: number,
  linha: {
    readonly categoria: CategoriaDoLote;
    readonly cabecas: number;
    readonly quilos?: number;
    readonly origem?: OrigemDoPeso;
  },
): LoteAtivo {
  const { categoria, cabecas, quilos, origem = 'pesagem' } = linha;
  return {
    loteId,
    nome: loteId,
    local: { tipo: 'pasto', pastoId: idDoPasto(numeroDoPasto) },
    composicao: [
      quilos === undefined
        ? { categoria, cabecas: cabecasDeTeste(cabecas) }
        : { categoria, cabecas: cabecasDeTeste(cabecas), pesoMedio: pesoMedioDeTeste(quilos, origem) },
    ],
  };
}

export const LOTES_DA_FAZENDA_EXEMPLO: ReadonlyArray<LoteAtivo> = [
  loteNoPasto('lote-garrotes-a', 1, { categoria: 'garrote', cabecas: 126, quilos: 325.7260273972603 }),
  loteNoPasto('lote-garrotes-b', 1, { categoria: 'garrote', cabecas: 20, quilos: 325.7260273972603 }),
  loteNoPasto('lote-bezerros', 11, { categoria: 'bezerro_desmamado', cabecas: 111, quilos: 273.587786259542 }),
  loteNoPasto('lote-bezerras', 11, { categoria: 'bezerra_desmamada', cabecas: 20, quilos: 273.587786259542 }),
  loteNoPasto('lote-novilhas', 24, { categoria: 'novilha', cabecas: 8, quilos: 296 }),
  loteNoPasto('lote-garrotes-c', 25, { categoria: 'garrote', cabecas: 75, quilos: 330 }),
  loteNoPasto('lote-bois', 35, { categoria: 'boi_terminacao', cabecas: 87, quilos: 400 }),
];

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
    metas: { pastosDentroDoSuporte: fracaoDeTeste(0.9), lotesAdequados: fracaoDeTeste(0.97) },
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
