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
import {
  sucesso,
  versaoVigente,
  type DocumentoVersionado,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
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
  };
}

type DependenciasEmMemoria = ReturnType<typeof dependenciasEmMemoria>;

type Publicadores = Map<string, string>;

function chaveDaPublicacao(tipo: string, fazendaId: string, numero: number) {
  return `${tipo}|${fazendaId}|${String(numero)}`;
}

function vigenteEmMemoria<C>(
  [tipo, fazendaId]: readonly [string, string],
  documento: DocumentoVersionado<C> | null | undefined,
  publicadores: Publicadores,
): VersaoVigenteDoDocumento | null {
  const vigente = documento === null || documento === undefined ? undefined : versaoVigente(documento);
  if (vigente === undefined) return null;
  const publicadoPor = publicadores.get(chaveDaPublicacao(tipo, fazendaId, vigente.numero)) ?? null;
  const temRascunho = documento?.rascunho !== null && documento?.rascunho !== undefined;
  return { numero: vigente.numero, vigenteDesde: vigente.vigenteDesde, publicadoPor, temRascunho };
}

function lerVersaoVigenteEmMemoria(
  { lotacoes, planejamentos, pans }: DependenciasEmMemoria,
  publicadores: Publicadores,
) {
  return async ({ tipo, fazendaId, ano }: DocumentoDaFazenda): Promise<VersaoVigenteDoDocumento | null> => {
    if (tipo === 'carga_suporte')
      return vigenteEmMemoria([tipo, fazendaId], await lotacoes.buscar(fazendaId), publicadores);
    if (tipo === 'planejamento_alimentar') {
      return vigenteEmMemoria([tipo, fazendaId], await planejamentos.buscar(fazendaId, ano ?? 0), publicadores);
    }
    const pan = await pans.ler(fazendaId, ano ?? 0);
    return pan.ok ? vigenteEmMemoria([tipo, fazendaId], pan.valor, publicadores) : null;
  };
}

type Publicacao<A, R> = {
  readonly tipo: string;
  readonly publicar: (comando: A) => Promise<R>;
  readonly fazendaDe: (comando: A) => string;
};

function registrarPublicador<A, R extends Resultado<DocumentoVersionado<unknown>, unknown>>(
  { tipo, publicar, fazendaDe }: Publicacao<A, R>,
  autorId: string,
  publicadores: Publicadores,
) {
  return async (comando: A): Promise<R> => {
    const publicado = await publicar(comando);
    const numero = publicado.ok ? versaoVigente(publicado.valor)?.numero : undefined;
    if (numero !== undefined) publicadores.set(chaveDaPublicacao(tipo, fazendaDe(comando), numero), autorId);
    return publicado;
  };
}

function casosDeUsoEmMemoria(dependencias: DependenciasEmMemoria, autorId: string, publicadores: Publicadores) {
  const casos = ligarCasosDeUsoDosDocumentosDoNucleo(dependencias);
  const pelaFazenda = (comando: { readonly fazenda: { readonly id: string } }) => comando.fazenda.id;
  return {
    ...casos,
    publicarLotacao: registrarPublicador(
      { tipo: 'carga_suporte', publicar: casos.publicarLotacao, fazendaDe: pelaFazenda },
      autorId,
      publicadores,
    ),
    publicarPlanejamentoForrageiro: registrarPublicador(
      { tipo: 'planejamento_alimentar', publicar: casos.publicarPlanejamentoForrageiro, fazendaDe: pelaFazenda },
      autorId,
      publicadores,
    ),
    publicarPan: registrarPublicador(
      { tipo: 'pan', publicar: casos.publicarPan, fazendaDe: ({ fazendaId }) => fazendaId },
      autorId,
      publicadores,
    ),
  };
}

export function montarServidorDosDocumentosEmMemoria(perfilInicial: PerfilDeTeste = CONSULTOR_RESPONSAVEL) {
  const autores: string[] = [];
  let perfil = perfilInicial;
  let lotes: ReadonlyArray<LoteAtivo> = LOTES_DA_FAZENDA_EXEMPLO;
  const dependencias = dependenciasEmMemoria(() => lotes);
  const publicadores: Publicadores = new Map();
  const servidor: ServidorDosDocumentosDoNucleo = {
    lerUsuarioParaAutorizar: (usuarioId) => Promise.resolve({ id: usuarioId, ...perfil }),
    lerFazenda: (fazendaId) =>
      Promise.resolve(
        fazendaId === FAZENDA_QUE_NAO_EXISTE ? undefined : { id: fazendaId, fuso: fusoDeTeste('America/Cuiaba') },
      ),
    lerVersaoVigente: lerVersaoVigenteEmMemoria(dependencias, publicadores),
    casosDeUsoDoAutor: (autorId) => {
      autores.push(autorId);
      return casosDeUsoEmMemoria(dependencias, autorId, publicadores);
    },
  };
  const { lotacoes, planejamentos, pans } = dependencias;
  const trocarPerfil = (novo: PerfilDeTeste) => {
    perfil = novo;
  };
  const trocarLotes = (novos: ReadonlyArray<LoteAtivo>) => {
    lotes = novos;
  };
  return { servidor, dependencias, lotacoes, planejamentos, pans, autores, trocarPerfil, trocarLotes };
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
