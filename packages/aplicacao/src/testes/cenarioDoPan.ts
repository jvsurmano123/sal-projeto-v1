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
import {
  criarEditarCabecasPlanejadas,
  type ComandoDeEditarCabecasPlanejadas,
} from '../nutricao/casos-de-uso/editarCabecasPlanejadas.ts';
import { criarEditarCelulaDoPan, type ComandoDeEditarCelulaDoPan } from '../nutricao/casos-de-uso/editarCelulaDoPan.ts';
import { criarPreencherComUsoAtual } from '../nutricao/casos-de-uso/preencherComUsoAtual.ts';
import { criarPreviaDoUsoAtual } from '../nutricao/casos-de-uso/previaDoUsoAtual.ts';
import { criarPublicarPan } from '../nutricao/casos-de-uso/publicarPan.ts';
import { criarResumoDoPan } from '../nutricao/casos-de-uso/resumoDoPan.ts';
import {
  criarLeitorDeNutricaoEmMemoria,
  criarLeitorDePadroesVigentesEmMemoria,
  criarLeitorDoRebanhoAtualEmMemoria,
  criarRelogioEmMemoria,
  criarRepositorioDoPanEmMemoria,
  type RepositorioDoPanEmMemoria,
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

const CATEGORIAS_DO_EXEMPLO = ['garrote', 'vaca_com_cria', 'bezerro_mamando'] as const;

export const EXEMPLO_DA_SPEC = {
  suplementos: [
    { id: 'mineral-m', nome: 'Mineral M', consumoDeReferencia: 100, pesoDoSaco: 25 },
    { id: 'proteinado-p', nome: 'Proteinado P', consumoDeReferencia: 1000, pesoDoSaco: 30 },
  ],
  formulas: [
    { suplementoId: 'mineral-m', ingredientes: { 'nucleo-mineral': 0.6, 'sal-comum': 0.4 } },
    { suplementoId: 'proteinado-p', ingredientes: { 'nucleo-proteico': 0.4, 'milho-moido': 0.6 } },
  ],
  custos: { 'nucleo-mineral': 4, 'sal-comum': 1, 'nucleo-proteico': 5, 'milho-moido': 1.5 },
  rebanho: { garrote: 250, vaca_com_cria: 180, bezerro_mamando: 150 },
  versaoDasCategorias: 3,
  agora: '2027-01-10T12:00:00-04:00',
} as const;

export function nutricaoDoExemplo() {
  return criarLeitorDeNutricaoEmMemoria({
    suplementos: [
      ...EXEMPLO_DA_SPEC.suplementos.map(({ id, nome, consumoDeReferencia }) => ({
        id,
        nome,
        consumoDeReferencia: gramasPorCabecaDiaDeTeste(consumoDeReferencia),
      })),
      { id: 'importado', nome: 'Importado', consumoDeReferencia: null },
    ],
    embalagens: EXEMPLO_DA_SPEC.suplementos.map(({ id, pesoDoSaco }) => ({
      suplementoId: id,
      pesoDoSaco: pesoDoSacoDeTeste(pesoDoSaco),
    })),
    formulas: EXEMPLO_DA_SPEC.formulas.map(({ suplementoId, ingredientes }) => ({
      suplementoId,
      ingredientes: Object.entries(ingredientes).map(([insumoId, inclusao]) => ({
        insumoId,
        inclusao: fracaoDeTeste(inclusao),
      })),
    })),
    custos: Object.entries(EXEMPLO_DA_SPEC.custos).map(([insumoId, custo]) => ({
      insumoId,
      custo: reaisPorKgDeTeste(custo),
    })),
  });
}

export function rebanhoDoExemplo() {
  return criarLeitorDoRebanhoAtualEmMemoria({
    cabecas: CATEGORIAS_DO_EXEMPLO.map((categoria) => ({
      categoria,
      cabecas: cabecasDeTeste(EXEMPLO_DA_SPEC.rebanho[categoria]),
    })),
    lotesAtivos: [
      { categoria: 'garrote', cabecas: 150, suplementoId: 'mineral-m' },
      { categoria: 'garrote', cabecas: 100, suplementoId: 'mineral-m' },
      { categoria: 'vaca_com_cria', cabecas: 180, suplementoId: 'mineral-m' },
      { categoria: 'bezerro_mamando', cabecas: 150, suplementoId: null },
    ],
  });
}

type SemRevisao<C> = Omit<C, 'revisao'> & { readonly revisao?: number };

function editarCelulaNaRevisaoAtual(
  pans: RepositorioDoPanEmMemoria,
  editar: ReturnType<typeof criarEditarCelulaDoPan>,
) {
  return (comando: SemRevisao<ComandoDeEditarCelulaDoPan>) =>
    editar({ ...comando, revisao: comando.revisao ?? pans.revisao(comando.fazendaId, comando.ano) });
}

function editarCabecasNaRevisaoAtual(
  pans: RepositorioDoPanEmMemoria,
  editar: ReturnType<typeof criarEditarCabecasPlanejadas>,
) {
  return (comando: SemRevisao<ComandoDeEditarCabecasPlanejadas>) =>
    editar({ ...comando, revisao: comando.revisao ?? pans.revisao(comando.fazendaId, comando.ano) });
}

export function montarCenarioDoPan({ preencherComUsoAtualLigado = false }: OpcoesDoCenario = {}) {
  const pans = criarRepositorioDoPanEmMemoria();
  const nutricao = nutricaoDoExemplo();
  const rebanho = rebanhoDoExemplo();
  const padroes = criarLeitorDePadroesVigentesEmMemoria({
    categorias: EXEMPLO_DA_SPEC.versaoDasCategorias,
    forrageiras: 1,
    parametros_manejo: 1,
  });
  const relogio = criarRelogioEmMemoria(instanteDeTeste(EXEMPLO_DA_SPEC.agora));
  return {
    repositorio: pans,
    nutricao,
    rebanho,
    padroes,
    criarRascunhoDoPan: criarCriarRascunhoDoPan({ pans, rebanho }),
    preencherComUsoAtual: criarPreencherComUsoAtual({ pans, rebanho, nutricao, preencherComUsoAtualLigado }),
    editarCelulaDoPan: editarCelulaNaRevisaoAtual(pans, criarEditarCelulaDoPan({ pans, nutricao })),
    editarCabecasPlanejadas: editarCabecasNaRevisaoAtual(pans, criarEditarCabecasPlanejadas({ pans })),
    resumoDoPan: criarResumoDoPan({ pans, nutricao }),
    previaDoUsoAtual: criarPreviaDoUsoAtual({ rebanho, nutricao }),
    publicarPan: criarPublicarPan({ pans, nutricao, padroes, relogio }),
  };
}

export type CenarioDoPan = ReturnType<typeof montarCenarioDoPan>;

const MESES_DO_ANO = 12;

const PLANO_DO_EXEMPLO = {
  garrote: { consumo: 100, ultimoMes: 2 },
  vaca_com_cria: { consumo: 80, ultimoMes: 2 },
  bezerro_mamando: { consumo: 0, ultimoMes: 0 },
} as const;

function celulaDoExemplo(categoria: (typeof CATEGORIAS_DO_EXEMPLO)[number], mes: number) {
  const { consumo, ultimoMes } = PLANO_DO_EXEMPLO[categoria];
  return mes > ultimoMes
    ? ({ tipo: 'sem_suplementacao' } as const)
    : ({ tipo: 'suplemento', suplementoId: 'mineral-m', consumo } as const);
}

export async function prepararPanDoExemplo(cenario: CenarioDoPan): Promise<void> {
  await cenario.criarRascunhoDoPan(PEDIDO);
  for (const categoria of CATEGORIAS_DO_EXEMPLO) {
    for (let mes = 1; mes <= MESES_DO_ANO; mes += 1) {
      await cenario.editarCelulaDoPan({ ...PEDIDO, categoria, mes, celula: celulaDoExemplo(categoria, mes) });
    }
  }
}
