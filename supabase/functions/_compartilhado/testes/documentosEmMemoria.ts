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
import { versaoVigente, type DocumentoVersionado, type UsuarioParaAutorizar } from '@central/dominio';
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
    suplementos: [{ id: MINERAL, consumoDeReferencia: gramasPorCabecaDiaDeTeste(100) }],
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
    suplementosEmUso: [],
  });
}

function versaoDe<C>(documento: DocumentoVersionado<C> | null | undefined): number | null {
  return documento === null || documento === undefined ? null : (versaoVigente(documento)?.numero ?? null);
}

function dependenciasEmMemoria(lerLotes: () => ReadonlyArray<LoteAtivo>) {
  return {
    pastagem: criarLeitorDePastagemEmMemoria({ [FAZENDA]: PASTAGEM_DA_FAZENDA_EXEMPLO }),
    padroes: criarLeitorDePadroesEmMemoria(PADROES_VIGENTES, {}),
    rebanho: { lerLotesAtivos: (fazendaId: string) => Promise.resolve(fazendaId === FAZENDA ? lerLotes() : []) },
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

function lerVersaoVigenteEmMemoria({ lotacoes, planejamentos, pans }: DependenciasEmMemoria) {
  return async ({ tipo, fazendaId, ano }: DocumentoDaFazenda): Promise<number | null> => {
    if (tipo === 'carga_suporte') return versaoDe(await lotacoes.buscar(fazendaId));
    if (tipo === 'planejamento_alimentar') return versaoDe(await planejamentos.buscar(fazendaId, ano ?? 0));
    const pan = await pans.ler(fazendaId, ano ?? 0);
    return pan.ok ? versaoDe(pan.valor) : null;
  };
}

export function montarServidorDosDocumentosEmMemoria(perfilInicial: PerfilDeTeste = CONSULTOR_RESPONSAVEL) {
  const autores: string[] = [];
  let perfil = perfilInicial;
  let lotes: ReadonlyArray<LoteAtivo> = LOTES_DA_FAZENDA_EXEMPLO;
  const dependencias = dependenciasEmMemoria(() => lotes);
  const servidor: ServidorDosDocumentosDoNucleo = {
    lerUsuarioParaAutorizar: (usuarioId) => Promise.resolve({ id: usuarioId, ...perfil }),
    lerFazenda: (fazendaId) =>
      Promise.resolve(
        fazendaId === FAZENDA_QUE_NAO_EXISTE ? undefined : { id: fazendaId, fuso: fusoDeTeste('America/Cuiaba') },
      ),
    lerVersaoVigente: lerVersaoVigenteEmMemoria(dependencias),
    casosDeUsoDoAutor: (autorId) => {
      autores.push(autorId);
      return ligarCasosDeUsoDosDocumentosDoNucleo(dependencias);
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
