import type { UsuarioParaAutorizar } from '@central/dominio';
import {
  fracaoDeTeste,
  hectaresDeTeste,
  instanteDeTeste,
  parametrosDaForrageiraDeTeste,
  parametrosDeManejoDeTeste,
} from '@central/dominio/testes';
import { criarAjustarParametrosDoPasto } from '../pastagem/casos-de-uso/ajustarParametrosDoPasto.ts';
import { criarConferirAjusteDoPasto } from '../pastagem/casos-de-uso/conferirAjusteDoPasto.ts';
import { criarRegistrarVedacao } from '../pastagem/casos-de-uso/registrarVedacao.ts';
import { criarCorrigirCategoriaDoLote } from '../rebanho/casos-de-uso/corrigirCategoriaDoLote.ts';
import { criarCadastroDoNucleoEmMemoria, criarLeitorDoPadraoDoPastoEmMemoria } from './cadastroDoNucleoEmMemoria.ts';
import { criarRelogioEmMemoria } from './emMemoria.ts';

export const FAZENDA = 'fazenda-exemplo';
export const PASTO = 'pasto-17';
export const BRAQUIARAO = 'braquiarao';
export const MOMBACA = 'mombaca';
export const LOTE_IMPORTADO = 'lote-importado-sem-categoria';
export const LOTE_COM_CATEGORIA = 'lote-de-garrotes';
export const LOTE_JA_REVISADO = 'lote-ja-revisado';
export const AREA_FORMADA_EM_HA = 100;
export const AGORA = instanteDeTeste('2026-12-02T09:30:00-04:00');

export const RESPONSAVEL: UsuarioParaAutorizar = {
  id: 'consultor-responsavel',
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA }],
  equipeMaxima: ['consultor'],
};

export const GERENTE: UsuarioParaAutorizar = {
  id: 'gerente-da-fazenda',
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'gerente', retiros: [] }],
  equipeMaxima: [],
};

export const CONSULTOR_DE_OUTRA_FAZENDA: UsuarioParaAutorizar = {
  id: 'consultor-de-outra-fazenda',
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: 'outra-fazenda' }],
  equipeMaxima: ['consultor'],
};

const MANEJO_DA_FAZENDA = parametrosDeManejoDeTeste({
  ofertaDeForragemNasAguas: 0.05,
  ofertaDeForragemNaSeca: 0.05,
  consumoDoPesoVivo: 0.025,
  faixasDeLotacao: { limiteDoVerde: 1, limiteDoAmarelo: 1.1 },
  mesDeInicioDasAguas: 11,
  materiaSecaDaSilagem: 0.33,
  toneladasDeSilagemPorHectare: 40,
});

const FORRAGEIRAS = {
  [BRAQUIARAO]: parametrosDaForrageiraDeTeste({
    producaoPotencial: 11000,
    diferimento: 6500,
    densidadeEmKgMsPorCm: 90,
    diasDeSafra: 150,
    alturas: { entradaEmCm: 45, saidaEmCm: 25 },
  }),
  [MOMBACA]: parametrosDaForrageiraDeTeste({
    producaoPotencial: 18000,
    diferimento: 9000,
    densidadeEmKgMsPorCm: 60,
    diasDeSafra: 150,
    alturas: { entradaEmCm: 90, saidaEmCm: 45 },
  }),
};

export function montarCenarioDoCadastro() {
  const cadastro = criarCadastroDoNucleoEmMemoria({
    fazendaId: FAZENDA,
    pastos: [
      { id: PASTO, areaFormada: hectaresDeTeste(AREA_FORMADA_EM_HA), fracaoDeProducaoEfetiva: fracaoDeTeste(1) },
    ],
    lotes: [
      { id: LOTE_IMPORTADO, categoria: 'a_revisar', revisaoDaImportacao: 'pendente' },
      { id: LOTE_COM_CATEGORIA, categoria: 'garrote', revisaoDaImportacao: 'sem_revisao' },
      { id: LOTE_JA_REVISADO, categoria: 'a_revisar', revisaoDaImportacao: 'fechada' },
    ],
  });
  const padroes = criarLeitorDoPadraoDoPastoEmMemoria({
    fazendaId: FAZENDA,
    manejoDaFazenda: MANEJO_DA_FAZENDA,
    forrageiras: FORRAGEIRAS,
  });
  const relogio = criarRelogioEmMemoria(AGORA);
  return {
    cadastro,
    conferirAjusteDoPasto: criarConferirAjusteDoPasto({ cadastro, padroes }),
    ajustarParametrosDoPasto: criarAjustarParametrosDoPasto({ cadastro, padroes, relogio }),
    registrarVedacao: criarRegistrarVedacao({ cadastro, relogio }),
    corrigirCategoriaDoLote: criarCorrigirCategoriaDoLote({ cadastro, relogio }),
  };
}

export type CenarioDoCadastro = ReturnType<typeof montarCenarioDoCadastro>;
