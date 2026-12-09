import type { ConteudoDaLotacao, ConteudoDoPlanejamentoForrageiro, LoteAtivo } from '@central/aplicacao';
import {
  criarLeitorDeNutricaoEmMemoria,
  criarLeitorDePadroesVigentesEmMemoria,
  criarLeitorDoRebanhoAtualEmMemoria,
  criarRelogioEmMemoria,
  criarRepositorioDoPanEmMemoria,
} from '@central/aplicacao/testes/emMemoria.ts';
import {
  LOTES_DA_FAZENDA_EXEMPLO,
  PADROES_VIGENTES,
  PASTAGEM_DA_FAZENDA_EXEMPLO,
} from '@central/aplicacao/testes/fazendaExemplo.ts';
import {
  criarLeitorDePadroesEmMemoria,
  criarLeitorDePastagemEmMemoria,
  criarRepositorioDeDocumentosDoAnoEmMemoria,
  criarRepositorioDeDocumentosEmMemoria,
} from '@central/aplicacao/testes/lotacaoEmMemoria.ts';
import { sucesso, type DocumentoVersionado, type Resultado, type UsuarioParaAutorizar } from '@central/dominio';
import {
  cabecasDeTeste,
  fracaoDeTeste,
  fusoDeTeste,
  gramasPorCabecaDiaDeTeste,
  instanteDeTeste,
  pesoDoSacoDeTeste,
  reaisPorKgDeTeste,
} from '@central/dominio/testes';
import {
  ligarCasosDeUsoDosDocumentosDoNucleo,
  type DocumentoDaFazenda,
  type ServidorDosDocumentosDoNucleo,
  type VersaoVigenteDoDocumento,
} from '../documentosDoNucleo.ts';
import { criarManipulador, type DefinicaoDaFuncao } from '../manipulador.ts';
import { planosEmMemoria } from './planosDosDocumentosEmMemoria.ts';
import { registrarPublicador, vigenteEmMemoria, type Publicacao, type Publicadores } from './publicadoresEmMemoria.ts';
import { criarDependenciasEmMemoria, TOKEN_VALIDO } from './dependenciasEmMemoria.ts';

export type PerfilDeTeste = Omit<UsuarioParaAutorizar, 'id'>;

export const FAZENDA = '0190f3a2-7c4e-7a10-9b1d-0000000000fa';
export const FAZENDA_DE_OUTRA_CARTEIRA = '0190f3a2-7c4e-7a10-9b1d-0000000000fb';
export const FAZENDA_QUE_NAO_EXISTE = '0190f3a2-7c4e-7a10-9b1d-0000000000ff';
export const ANO = 2027;
export const AGORA = '2027-01-10T12:00:00-04:00';
export const HOJE_NA_FAZENDA = '2027-01-10';
export const MINERAL = '0190f3a2-7c4e-7a10-9b1d-0000000005a1';

export const CONSULTOR_RESPONSAVEL: PerfilDeTeste = {
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA }],
  equipeMaxima: ['consultor'],
};
export const CONSULTOR_SECUNDARIO: PerfilDeTeste = {
  vinculos: [{ papel: 'consultor_secundario', fazendaId: FAZENDA }],
  equipeMaxima: ['consultor'],
};
export const CONSULTOR_DE_OUTRA_FAZENDA: PerfilDeTeste = {
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA_DE_OUTRA_CARTEIRA }],
  equipeMaxima: ['consultor'],
};
export const GERENTE_DA_FAZENDA: PerfilDeTeste = {
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'gerente', retiros: [] }],
  equipeMaxima: [],
};
export const ADMIN_DA_FAZENDA: PerfilDeTeste = {
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'admin', retiros: [] }],
  equipeMaxima: [],
};
export const LEITURA_DA_FAZENDA: PerfilDeTeste = {
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'leitura', retiros: [] }],
  equipeMaxima: [],
};
export const DONO_DA_FAZENDA: PerfilDeTeste = {
  vinculos: [{ papel: 'dono_cliente', fazendaId: FAZENDA }],
  equipeMaxima: [],
};

export const RECOMENDACAO_DA_LOTACAO = {
  geral: 'Fazenda em atenção na seca: tirar 20 garrotes do Pasto 01 para o Pasto 02.',
  porPasto: [],
};

export const RECOMENDACAO_DO_PLANEJAMENTO = 'Plantar 8 ha de milho para silagem e vender os bois até abril.';

function nutricaoDaFazenda() {
  return criarLeitorDeNutricaoEmMemoria({
    suplementos: [{ id: MINERAL, nome: 'Mineral', consumoDeReferencia: gramasPorCabecaDiaDeTeste(100) }],
    embalagens: [{ suplementoId: MINERAL, pesoDoSaco: pesoDoSacoDeTeste(25) }],
    formulas: [
      {
        suplementoId: MINERAL,
        ingredientes: [
          { insumoId: 'nucleo-mineral', inclusao: fracaoDeTeste(0.6) },
          { insumoId: 'sal-comum', inclusao: fracaoDeTeste(0.4) },
        ],
      },
    ],
    custos: [
      { insumoId: 'nucleo-mineral', custo: reaisPorKgDeTeste(4) },
      { insumoId: 'sal-comum', custo: reaisPorKgDeTeste(1) },
    ],
  });
}

function rebanhoAtualDaFazenda() {
  return criarLeitorDoRebanhoAtualEmMemoria({
    cabecas: [
      { categoria: 'garrote', cabecas: cabecasDeTeste(221) },
      { categoria: 'boi_terminacao', cabecas: cabecasDeTeste(87) },
    ],
    lotesAtivos: [],
  });
}

function dependenciasEmMemoria(lerLotes: () => ReadonlyArray<LoteAtivo>) {
  return {
    pastagem: criarLeitorDePastagemEmMemoria({ [FAZENDA]: PASTAGEM_DA_FAZENDA_EXEMPLO }),
    padroes: criarLeitorDePadroesEmMemoria(PADROES_VIGENTES, {}),
    rebanho: {
      lerLotesAtivos: (fazendaId: string) => Promise.resolve(sucesso(fazendaId === FAZENDA ? lerLotes() : [])),
    },
    relogio: criarRelogioEmMemoria(instanteDeTeste(AGORA)),
    lotacoes: criarRepositorioDeDocumentosEmMemoria<ConteudoDaLotacao>(),
    planejamentos: criarRepositorioDeDocumentosDoAnoEmMemoria<ConteudoDoPlanejamentoForrageiro>(),
    pans: criarRepositorioDoPanEmMemoria(),
    nutricao: nutricaoDaFazenda(),
    rebanhoAtual: rebanhoAtualDaFazenda(),
    padroesVigentes: criarLeitorDePadroesVigentesEmMemoria({ categorias: 1, forrageiras: 4, parametros_manejo: 2 }),
    ...planosEmMemoria(FAZENDA),
  };
}

type DependenciasEmMemoria = ReturnType<typeof dependenciasEmMemoria>;

function documentoDoAnoEmMemoria(
  { planejamentos, calendarios, planosDeTratos }: DependenciasEmMemoria,
  { tipo, fazendaId, ano }: DocumentoDaFazenda,
): Promise<DocumentoVersionado<unknown> | undefined> | undefined {
  if (tipo === 'planejamento_alimentar') return planejamentos.buscar(fazendaId, ano ?? 0);
  if (tipo === 'calendario_sanitario') return calendarios.buscar(fazendaId, ano ?? 0);
  if (tipo === 'tratos') return planosDeTratos.buscar(fazendaId, ano ?? 0);
  return undefined;
}

function lerVersaoVigenteEmMemoria(dependencias: DependenciasEmMemoria, publicadores: Publicadores) {
  const { lotacoes, pans } = dependencias;
  return async (documento: DocumentoDaFazenda): Promise<VersaoVigenteDoDocumento | null> => {
    const { tipo, fazendaId, ano } = documento;
    if (tipo === 'carga_suporte')
      return vigenteEmMemoria([tipo, fazendaId], await lotacoes.buscar(fazendaId), publicadores);
    const doAno = documentoDoAnoEmMemoria(dependencias, documento);
    if (doAno !== undefined) return vigenteEmMemoria([tipo, fazendaId], await doAno, publicadores);
    const pan = await pans.ler(fazendaId, ano ?? 0);
    return pan.ok ? vigenteEmMemoria([tipo, fazendaId], pan.valor, publicadores) : null;
  };
}

function casosDeUsoEmMemoria(dependencias: DependenciasEmMemoria, autorId: string, publicadores: Publicadores) {
  const casos = ligarCasosDeUsoDosDocumentosDoNucleo(dependencias);
  const registrar = <A, R extends Resultado<DocumentoVersionado<unknown>, unknown>>(publicacao: Publicacao<A, R>) =>
    registrarPublicador(publicacao, autorId, publicadores);
  const pelaFazenda = (comando: { readonly fazenda: { readonly id: string } }) => comando.fazenda.id;
  const pelaFazendaId = (comando: { readonly fazendaId: string }) => comando.fazendaId;
  return {
    ...casos,
    publicarLotacao: registrar({ tipo: 'carga_suporte', publicar: casos.publicarLotacao, fazendaDe: pelaFazenda }),
    publicarPlanejamentoForrageiro: registrar({
      tipo: 'planejamento_alimentar',
      publicar: casos.publicarPlanejamentoForrageiro,
      fazendaDe: pelaFazenda,
    }),
    publicarPan: registrar({ tipo: 'pan', publicar: casos.publicarPan, fazendaDe: pelaFazendaId }),
    publicarCalendarioSanitario: registrar({
      tipo: 'calendario_sanitario',
      publicar: casos.publicarCalendarioSanitario,
      fazendaDe: pelaFazendaId,
    }),
    publicarTratos: registrar({ tipo: 'tratos', publicar: casos.publicarTratos, fazendaDe: pelaFazendaId }),
  };
}

type EstadoDoServidor = {
  perfil: PerfilDeTeste;
  lotes: ReadonlyArray<LoteAtivo>;
  readonly autores: string[];
  readonly recalculados: string[];
  readonly publicadores: Publicadores;
};

function servidorEmMemoria(
  dependencias: DependenciasEmMemoria,
  estado: EstadoDoServidor,
): ServidorDosDocumentosDoNucleo {
  return {
    lerUsuarioParaAutorizar: (usuarioId) => Promise.resolve({ id: usuarioId, ...estado.perfil }),
    lerFazenda: (fazendaId) =>
      Promise.resolve(
        fazendaId === FAZENDA_QUE_NAO_EXISTE ? undefined : { id: fazendaId, fuso: fusoDeTeste('America/Cuiaba') },
      ),
    lerVersaoVigente: lerVersaoVigenteEmMemoria(dependencias, estado.publicadores),
    recalcularDerivados: (fazendaId) => {
      estado.recalculados.push(fazendaId);
      return Promise.resolve(sucesso({ fazendaId, alertasAbertos: 0, alertasFechados: 0, fatosRegistrados: 0 }));
    },
    casosDeUsoDoAutor: (autorId) => {
      estado.autores.push(autorId);
      return casosDeUsoEmMemoria(dependencias, autorId, estado.publicadores);
    },
  };
}

export function montarServidorDosDocumentosEmMemoria(perfilInicial: PerfilDeTeste = CONSULTOR_RESPONSAVEL) {
  const estado: EstadoDoServidor = {
    perfil: perfilInicial,
    lotes: LOTES_DA_FAZENDA_EXEMPLO,
    autores: [],
    recalculados: [],
    publicadores: new Map(),
  };
  const dependencias = dependenciasEmMemoria(() => estado.lotes);
  return {
    ...dependencias,
    servidor: servidorEmMemoria(dependencias, estado),
    dependencias,
    autores: estado.autores,
    recalculados: estado.recalculados,
    trocarPerfil: (novo: PerfilDeTeste) => {
      estado.perfil = novo;
    },
    trocarLotes: (novos: ReadonlyArray<LoteAtivo>) => {
      estado.lotes = novos;
    },
  };
}

export async function chamarFuncao<Entrada, Saida>(
  definicao: DefinicaoDaFuncao<Entrada, Saida>,
  corpo: unknown,
  token: string = TOKEN_VALIDO,
) {
  const dependencias = criarDependenciasEmMemoria();
  const requisicao = new Request(`http://local/${definicao.nome}`, {
    method: 'POST',
    headers: token ? { authorization: `Bearer ${token}` } : {},
    body: JSON.stringify(corpo),
  });
  const resposta = await criarManipulador(definicao, dependencias)(requisicao);
  const json: unknown = await resposta.json();
  return { status: resposta.status, corpo: json, linhas: dependencias.linhas };
}
