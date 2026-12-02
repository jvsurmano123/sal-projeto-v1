import type { UsuarioParaAutorizar } from '@central/dominio';
import {
  cabecasDeTeste,
  fracaoDeTeste,
  fusoDeTeste,
  gramasPorCabecaDiaDeTeste,
  instanteDeTeste,
  pesoDoSacoDeTeste,
  reaisPorKgDeTeste,
} from '@central/dominio/testes';
import { criarCriarRascunhoDoPan } from '../nutricao/casos-de-uso/criarRascunhoDoPan.ts';
import { criarEditarCabecasPlanejadas } from '../nutricao/casos-de-uso/editarCabecasPlanejadas.ts';
import { criarEditarCelulaDoPan } from '../nutricao/casos-de-uso/editarCelulaDoPan.ts';
import { criarPreencherComUsoAtual } from '../nutricao/casos-de-uso/preencherComUsoAtual.ts';
import { criarPublicarPan } from '../nutricao/casos-de-uso/publicarPan.ts';
import { criarResumoDoPan } from '../nutricao/casos-de-uso/resumoDoPan.ts';
import {
  criarLeitorDeNutricaoEmMemoria,
  criarLeitorDePadroesVigentesEmMemoria,
  criarLeitorDoRebanhoAtualEmMemoria,
  criarRelogioEmMemoria,
  criarRepositorioDoPanEmMemoria,
} from './emMemoria.ts';

export const FAZENDA = 'fazenda-teste';
export const ANO = 2027;
export const FUSO = fusoDeTeste('America/Cuiaba');

export const RESPONSAVEL: UsuarioParaAutorizar = {
  id: 'consultor-responsavel',
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA }],
  equipeMaxima: ['consultor'],
};

export const SECUNDARIO: UsuarioParaAutorizar = {
  id: 'consultor-secundario',
  vinculos: [{ papel: 'consultor_secundario', fazendaId: FAZENDA }],
  equipeMaxima: ['consultor'],
};

export const VAQUEIRO: UsuarioParaAutorizar = {
  id: 'vaqueiro',
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'vaqueiro', retiros: [] }],
  equipeMaxima: [],
};

export const PEDIDO = { usuario: RESPONSAVEL, fazendaId: FAZENDA, ano: ANO } as const;

export type OpcoesDoCenario = { readonly preencherComUsoAtualLigado?: boolean };

export function montarCenarioDoPan({ preencherComUsoAtualLigado = false }: OpcoesDoCenario = {}) {
  const repositorio = criarRepositorioDoPanEmMemoria();
  const nutricao = criarLeitorDeNutricaoEmMemoria({
    suplementos: [
      { id: 'mineral-m', consumoDeReferencia: gramasPorCabecaDiaDeTeste(100) },
      { id: 'proteinado-p', consumoDeReferencia: gramasPorCabecaDiaDeTeste(1000) },
      { id: 'importado', consumoDeReferencia: null },
    ],
    embalagens: [
      { suplementoId: 'mineral-m', pesoDoSaco: pesoDoSacoDeTeste(25) },
      { suplementoId: 'proteinado-p', pesoDoSaco: pesoDoSacoDeTeste(30) },
    ],
    formulas: [
      {
        suplementoId: 'mineral-m',
        ingredientes: [
          { insumoId: 'nucleo-mineral', inclusao: fracaoDeTeste(0.6) },
          { insumoId: 'sal-comum', inclusao: fracaoDeTeste(0.4) },
        ],
      },
      {
        suplementoId: 'proteinado-p',
        ingredientes: [
          { insumoId: 'nucleo-proteico', inclusao: fracaoDeTeste(0.4) },
          { insumoId: 'milho-moido', inclusao: fracaoDeTeste(0.6) },
        ],
      },
    ],
    custos: [
      { insumoId: 'nucleo-mineral', custo: reaisPorKgDeTeste(4) },
      { insumoId: 'sal-comum', custo: reaisPorKgDeTeste(1) },
      { insumoId: 'nucleo-proteico', custo: reaisPorKgDeTeste(5) },
      { insumoId: 'milho-moido', custo: reaisPorKgDeTeste(1.5) },
    ],
  });
  const rebanho = criarLeitorDoRebanhoAtualEmMemoria({
    cabecas: [
      { categoria: 'garrote', cabecas: cabecasDeTeste(250) },
      { categoria: 'vaca_com_cria', cabecas: cabecasDeTeste(180) },
      { categoria: 'bezerro_mamando', cabecas: cabecasDeTeste(150) },
    ],
    suplementosEmUso: [
      { categoria: 'garrote', suplementoId: 'mineral-m' },
      { categoria: 'vaca_com_cria', suplementoId: 'mineral-m' },
    ],
  });
  const padroes = criarLeitorDePadroesVigentesEmMemoria({ categorias: 3 });
  const relogio = criarRelogioEmMemoria(instanteDeTeste('2027-01-10T12:00:00-04:00'));

  return {
    repositorio,
    nutricao,
    rebanho,
    padroes,
    relogio,
    criarRascunhoDoPan: criarCriarRascunhoDoPan({ pans: repositorio, rebanho }),
    preencherComUsoAtual: criarPreencherComUsoAtual({
      pans: repositorio,
      rebanho,
      nutricao,
      preencherComUsoAtualLigado,
    }),
    editarCelulaDoPan: criarEditarCelulaDoPan({ pans: repositorio, nutricao }),
    editarCabecasPlanejadas: criarEditarCabecasPlanejadas({ pans: repositorio }),
    resumoDoPan: criarResumoDoPan({ pans: repositorio, nutricao }),
    publicarPan: criarPublicarPan({ pans: repositorio, nutricao, padroes, relogio }),
  };
}

export type CenarioDoPan = ReturnType<typeof montarCenarioDoPan>;

const CATEGORIAS_DO_EXEMPLO = ['garrote', 'vaca_com_cria', 'bezerro_mamando'] as const;

const CONSUMO_DO_EXEMPLO_EM_JANEIRO_E_FEVEREIRO = { garrote: 100, vaca_com_cria: 80 } as const;

export async function prepararPanDoExemplo(cenario: CenarioDoPan): Promise<void> {
  await cenario.criarRascunhoDoPan(PEDIDO);
  for (const categoria of CATEGORIAS_DO_EXEMPLO) {
    for (let mes = 1; mes <= 12; mes += 1) {
      const consumo =
        categoria === 'bezerro_mamando' || mes > 2 ? undefined : CONSUMO_DO_EXEMPLO_EM_JANEIRO_E_FEVEREIRO[categoria];
      await cenario.editarCelulaDoPan({
        ...PEDIDO,
        categoria,
        mes,
        celula:
          consumo === undefined
            ? { tipo: 'sem_suplementacao' }
            : { tipo: 'suplemento', suplementoId: 'mineral-m', consumo },
      });
    }
  }
}
