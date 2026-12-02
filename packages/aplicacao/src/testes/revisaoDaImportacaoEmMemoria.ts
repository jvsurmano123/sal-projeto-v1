import type { Fuso, ParametrosDaForrageira, ParametrosDeManejo } from '@central/dominio';
import { fracaoDeTeste, hectaresDeTeste } from '@central/dominio/testes';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type {
  ForrageiraDoCatalogo,
  ConclusaoDaRevisao,
  LeitorDaRevisaoDaImportacao,
  LoteDaImportacao,
  PastoDaImportacao,
  PedidoDeConclusaoDaRevisao,
  RegistroDaConclusaoDaRevisao,
  RelatorioDaImportacao,
  RevisaoRegistrada,
} from '../migracao/portas.ts';
import type {
  CategoriaRevisada,
  LeitorDoPadraoDoPasto,
  ParametrosDoPastoAjustados,
  RepositorioDeCadastroDoNucleo,
} from '../pastagem/portasDoCadastro.ts';
import {
  criarCadastroDoNucleoEmMemoria,
  criarLeitorDoPadraoDoPastoEmMemoria,
  type CadastroDoNucleoEmMemoria,
} from './cadastroDoNucleoEmMemoria.ts';
import { criarFalhaProgramada, responder } from './emMemoria.ts';

export type ForrageiraDoCatalogoEmMemoria = ForrageiraDoCatalogo & { readonly parametros: ParametrosDaForrageira };

export type DadosDaImportacaoEmMemoria = {
  readonly fazendaId: string;
  readonly fusoDaFazenda: Fuso;
  readonly totalDeLotes: number;
  readonly totalDePastos: number;
  readonly lotes: ReadonlyArray<LoteDaImportacao>;
  readonly pastos: ReadonlyArray<PastoDaImportacao>;
  readonly forrageiras: ReadonlyArray<ForrageiraDoCatalogoEmMemoria>;
  readonly manejoDaFazenda: ParametrosDeManejo;
  readonly nomesDosUsuarios: Readonly<Record<string, string>>;
  readonly nomeDeQuemNaoEstaNaLista: string;
};

export type RevisaoDaImportacaoEmMemoria = {
  readonly revisao: LeitorDaRevisaoDaImportacao;
  readonly conclusao: RegistroDaConclusaoDaRevisao;
  readonly cadastro: RepositorioDeCadastroDoNucleo;
  readonly padroes: LeitorDoPadraoDoPasto;
  readonly falharAoAcessar: (falha: FalhaDeConexao) => void;
};

type Registros = {
  readonly lotes: Map<string, LoteDaImportacao>;
  readonly pastos: Map<string, PastoDaImportacao>;
  readonly nomeDe: (usuarioId: string) => string;
  readonly conclusoes: Map<string, RevisaoRegistrada & { readonly revisorId: string }>;
};

function lotesDoCadastro(lotes: ReadonlyArray<LoteDaImportacao>) {
  return lotes
    .filter((lote) => lote.motivo === 'categoria')
    .map((lote) => ({
      id: lote.loteId,
      categoria: lote.revisao?.categoria ?? ('a_revisar' as const),
      revisaoDaImportacao: lote.revisao === undefined ? ('pendente' as const) : ('fechada' as const),
    }));
}

function pastosDoCadastro(pastos: ReadonlyArray<PastoDaImportacao>) {
  return pastos.map((pasto) => ({
    id: pasto.pastoId,
    areaFormada: hectaresDeTeste(pasto.noAppAtual.areaFormadaEmHa),
    fracaoDeProducaoEfetiva: fracaoDeTeste(1),
  }));
}

function anotarCategoria(base: CadastroDoNucleoEmMemoria, registros: Registros) {
  return async (revisada: CategoriaRevisada) => {
    const guardada = await base.guardarCategoriaRevisada(revisada);
    const lote = registros.lotes.get(revisada.loteId);
    if (guardada.ok && lote !== undefined) {
      const { categoria, revisorId, revisadaEm } = revisada;
      const revisao = { categoria, revisorNome: registros.nomeDe(revisorId), revisadaEm };
      registros.lotes.set(lote.loteId, { ...lote, revisao });
    }
    return guardada;
  };
}

function anotarForrageira(base: CadastroDoNucleoEmMemoria, registros: Registros) {
  return async (parametros: ParametrosDoPastoAjustados) => {
    const guardados = await base.guardarParametrosDoPasto(parametros);
    const pasto = registros.pastos.get(parametros.pastoId);
    if (guardados.ok && pasto !== undefined) {
      const { forrageiraId, autorId, ajustadoEm } = parametros;
      const revisao = { forrageiraId, revisorNome: registros.nomeDe(autorId), revisadaEm: ajustadoEm };
      registros.pastos.set(pasto.pastoId, { ...pasto, revisao });
    }
    return guardados;
  };
}

function relatorioDe(importacao: DadosDaImportacaoEmMemoria, registros: Registros): RelatorioDaImportacao {
  return {
    fusoDaFazenda: importacao.fusoDaFazenda,
    totalDeLotes: importacao.totalDeLotes,
    totalDePastos: importacao.totalDePastos,
    lotes: [...registros.lotes.values()],
    pastos: [...registros.pastos.values()],
    forrageiras: importacao.forrageiras.map(({ id, nome, nomeCientifico }) => ({ id, nome, nomeCientifico })),
    conclusao: registros.conclusoes.get(importacao.fazendaId),
  };
}

function cadastroBase(importacao: DadosDaImportacaoEmMemoria) {
  return criarCadastroDoNucleoEmMemoria({
    fazendaId: importacao.fazendaId,
    pastos: pastosDoCadastro(importacao.pastos),
    lotes: lotesDoCadastro(importacao.lotes),
  });
}

function padroesDe(importacao: DadosDaImportacaoEmMemoria) {
  return criarLeitorDoPadraoDoPastoEmMemoria({
    fazendaId: importacao.fazendaId,
    manejoDaFazenda: importacao.manejoDaFazenda,
    forrageiras: Object.fromEntries(importacao.forrageiras.map((forrageira) => [forrageira.id, forrageira.parametros])),
  });
}

function faltamNaRevisao(registros: Registros): number {
  const lotes = [...registros.lotes.values()].filter(
    (lote) => lote.motivo === 'categoria' && lote.revisao === undefined,
  );
  const pastos = [...registros.pastos.values()].filter((pasto) => pasto.revisao === undefined);
  return lotes.length + pastos.length;
}

function concluirNaMemoria(registros: Registros, pedido: PedidoDeConclusaoDaRevisao): ConclusaoDaRevisao {
  const registrada = registros.conclusoes.get(pedido.fazendaId);
  if (registrada !== undefined) {
    return { tipo: 'concluida', revisorId: registrada.revisorId, concluidaEm: registrada.revisadaEm };
  }
  const faltam = faltamNaRevisao(registros);
  if (faltam > 0) return { tipo: 'com_pendencias', faltam };
  registros.conclusoes.set(pedido.fazendaId, {
    revisorId: pedido.revisorId,
    revisorNome: registros.nomeDe(pedido.revisorId),
    revisadaEm: pedido.concluidaEm,
  });
  return { tipo: 'concluida', revisorId: pedido.revisorId, concluidaEm: pedido.concluidaEm };
}

function portasDaRevisao(
  importacao: DadosDaImportacaoEmMemoria,
  registros: Registros,
  falhaProgramada: ReturnType<typeof criarFalhaProgramada>,
): Pick<RevisaoDaImportacaoEmMemoria, 'revisao' | 'conclusao'> {
  const daImportacao = (fazendaId: string) => fazendaId === importacao.fazendaId;
  return {
    revisao: {
      lerRevisaoDaImportacao: (fazendaId) =>
        responder(falhaProgramada, () => (daImportacao(fazendaId) ? relatorioDe(importacao, registros) : null)),
    },
    conclusao: {
      concluirRevisao: (pedido) =>
        responder(falhaProgramada, () =>
          daImportacao(pedido.fazendaId) ? concluirNaMemoria(registros, pedido) : { tipo: 'sem_importacao' },
        ),
    },
  };
}

export function criarRevisaoDaImportacaoEmMemoria(
  importacao: DadosDaImportacaoEmMemoria,
): RevisaoDaImportacaoEmMemoria {
  const falhaProgramada = criarFalhaProgramada();
  const registros: Registros = {
    lotes: new Map(importacao.lotes.map((lote) => [lote.loteId, lote])),
    pastos: new Map(importacao.pastos.map((pasto) => [pasto.pastoId, pasto])),
    nomeDe: (usuarioId) => importacao.nomesDosUsuarios[usuarioId] ?? importacao.nomeDeQuemNaoEstaNaLista,
    conclusoes: new Map(),
  };
  const base = cadastroBase(importacao);
  return {
    ...portasDaRevisao(importacao, registros, falhaProgramada),
    cadastro: {
      ...base,
      guardarCategoriaRevisada: anotarCategoria(base, registros),
      guardarParametrosDoPasto: anotarForrageira(base, registros),
    },
    padroes: padroesDe(importacao),
    falharAoAcessar: (falha) => {
      falhaProgramada.falharAoLer(falha);
      base.falharAoAcessar(falha);
    },
  };
}
