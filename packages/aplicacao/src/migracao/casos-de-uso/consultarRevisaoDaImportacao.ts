import {
  autorizar,
  paraDiaDaFazenda,
  sucesso,
  type CategoriaAnimal,
  type DiaDaFazenda,
  type Fuso,
  type RecusaNaFazenda,
  type Resultado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type {
  ForrageiraDoCatalogo,
  LeitorDaRevisaoDaImportacao,
  LoteDaImportacao,
  LoteNoAppAtual,
  PastoDaImportacao,
  PastoNoAppAtual,
  RelatorioDaImportacao,
  RevisaoRegistrada,
} from '../portas.ts';

export type PedidoDaRevisaoDaImportacao = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
};

export type RevisadoPor = { readonly revisorNome: string; readonly revisadoNoDia: DiaDaFazenda };

export type SituacaoNaRevisao<T> = { readonly tipo: 'a_revisar' } | ({ readonly tipo: 'revisado' } & RevisadoPor & T);

export type LoteNaRevisao = {
  readonly loteId: string;
  readonly noAppAtual: LoteNoAppAtual;
  readonly situacao: SituacaoNaRevisao<{ readonly categoria: CategoriaAnimal }>;
};

export type PastoNaRevisao = {
  readonly pastoId: string;
  readonly noAppAtual: PastoNoAppAtual;
  readonly forrageiraSugeridaId: string | undefined;
  readonly situacao: SituacaoNaRevisao<{ readonly forrageiraId: string }>;
};

export type LoteSemPasto = { readonly loteId: string; readonly noAppAtual: LoteNoAppAtual };

export type ProgressoDaRevisao = { readonly revisados: number; readonly total: number; readonly aRevisar: number };

export type RevisaoDaImportacao =
  | { readonly situacao: 'sem_importacao' }
  | {
      readonly situacao: 'em_revisao' | 'pronta_para_concluir' | 'concluida';
      readonly faltam: number;
      readonly conclusao: RevisadoPor | undefined;
      readonly lotes: ProgressoDaRevisao & { readonly lista: ReadonlyArray<LoteNaRevisao> };
      readonly pastos: ProgressoDaRevisao & { readonly lista: ReadonlyArray<PastoNaRevisao> };
      readonly lotesSemPasto: ReadonlyArray<LoteSemPasto>;
      readonly forrageiras: ReadonlyArray<ForrageiraDoCatalogo>;
    };

export type ErroDaRevisaoDaImportacao = RecusaNaFazenda | FalhaDeConexao;

export type DependenciasDeConsultarRevisaoDaImportacao = {
  readonly revisao: LeitorDaRevisaoDaImportacao;
};

function situacaoDe<T>(
  revisao: (RevisaoRegistrada & T) | undefined,
  fuso: Fuso,
): SituacaoNaRevisao<Omit<T, keyof RevisaoRegistrada>> {
  if (revisao === undefined) return { tipo: 'a_revisar' };
  const { revisorNome, revisadaEm, ...escolha } = revisao;
  return { tipo: 'revisado', revisorNome, revisadoNoDia: paraDiaDaFazenda(revisadaEm, fuso), ...escolha };
}

function loteNaRevisao(lote: LoteDaImportacao, fuso: Fuso): LoteNaRevisao {
  return { loteId: lote.loteId, noAppAtual: lote.noAppAtual, situacao: situacaoDe(lote.revisao, fuso) };
}

function pastoNaRevisao(pasto: PastoDaImportacao, fuso: Fuso): PastoNaRevisao {
  return {
    pastoId: pasto.pastoId,
    noAppAtual: pasto.noAppAtual,
    forrageiraSugeridaId: pasto.forrageiraSugeridaId,
    situacao: situacaoDe(pasto.revisao, fuso),
  };
}

function progresso<T extends { readonly situacao: { readonly tipo: string } }>(lista: ReadonlyArray<T>, total: number) {
  const aRevisar = lista.filter((item) => item.situacao.tipo === 'a_revisar').length;
  return { lista, total, aRevisar, revisados: Math.max(total - aRevisar, 0) };
}

function situacaoDaRevisao(faltam: number, conclusao: RevisaoRegistrada | undefined) {
  if (conclusao !== undefined) return 'concluida';
  return faltam === 0 ? 'pronta_para_concluir' : 'em_revisao';
}

function revisaoDoRelatorio(relatorio: RelatorioDaImportacao): RevisaoDaImportacao {
  const fuso = relatorio.fusoDaFazenda;
  const lotes = progresso(
    relatorio.lotes.filter((lote) => lote.motivo === 'categoria').map((lote) => loteNaRevisao(lote, fuso)),
    relatorio.totalDeLotes,
  );
  const pastos = progresso(
    relatorio.pastos.map((pasto) => pastoNaRevisao(pasto, fuso)),
    relatorio.totalDePastos,
  );
  const faltam = lotes.aRevisar + pastos.aRevisar;
  const { conclusao } = relatorio;
  return {
    situacao: situacaoDaRevisao(faltam, conclusao),
    faltam,
    conclusao:
      conclusao === undefined
        ? undefined
        : { revisorNome: conclusao.revisorNome, revisadoNoDia: paraDiaDaFazenda(conclusao.revisadaEm, fuso) },
    lotes,
    pastos,
    lotesSemPasto: relatorio.lotes
      .filter((lote) => lote.motivo === 'sem_local' && lote.revisao === undefined)
      .map(({ loteId, noAppAtual }) => ({ loteId, noAppAtual })),
    forrageiras: relatorio.forrageiras,
  };
}

export function criarConsultarRevisaoDaImportacao(dependencias: DependenciasDeConsultarRevisaoDaImportacao) {
  return async function consultarRevisaoDaImportacao({
    usuario,
    fazendaId,
  }: PedidoDaRevisaoDaImportacao): Promise<Resultado<RevisaoDaImportacao, ErroDaRevisaoDaImportacao>> {
    const autorizado = autorizar(usuario, { tipo: 'corrigir_categoria_do_lote' }, { id: fazendaId });
    if (!autorizado.ok) return autorizado;
    const lido = await dependencias.revisao.lerRevisaoDaImportacao(fazendaId);
    if (!lido.ok) return lido;
    return sucesso(lido.valor === null ? { situacao: 'sem_importacao' } : revisaoDoRelatorio(lido.valor));
  };
}
