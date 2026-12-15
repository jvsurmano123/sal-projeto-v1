import {
  agregadosDoLancamento,
  alocarTransferencia,
  aplicarLancamentoEmDecisao,
  efeitosDoLancamento,
  falha,
  sucesso,
  type AlocacaoDaTransferencia,
  type LancamentoDoCampo,
  type PacoteDoCampo,
  type Resultado,
  type SituacaoDoEvento,
} from '@central/dominio';
import type { ComandoDeDecidirLancamento, ErroDeDecidirLancamento } from './contratoDaDecisao.ts';
import type { DependenciasDosLancamentos } from './registrarLancamento.ts';

function lancamentoRealocado({
  pacote,
  alocacao,
  lancamento,
  contexto,
}: {
  readonly pacote: PacoteDoCampo;
  readonly alocacao: ReadonlyArray<AlocacaoDaTransferencia>;
  readonly lancamento: LancamentoDoCampo;
  readonly contexto: { readonly id: string; readonly registradoEm: string };
}): Resultado<LancamentoDoCampo, ErroDeDecidirLancamento> {
  if (lancamento.tipo !== 'transferencia') return falha({ codigo: 'alocacao_so_na_transferencia' });
  const alocado = alocarTransferencia(pacote, lancamento.payload, alocacao);
  if (!alocado.ok) return alocado;
  return sucesso({
    ...lancamento,
    id: contexto.id,
    registradoEm: contexto.registradoEm,
    payload: alocado.valor,
    corrigeEventoId: lancamento.id,
  });
}

type PedidoDeGravacaoRealocada = {
  readonly lancamentos: DependenciasDosLancamentos['lancamentos'];
  readonly realocado: LancamentoDoCampo;
  readonly pacote: PacoteDoCampo;
  readonly usuarioId: string;
  readonly hoje: string;
  readonly eventoEmDecisaoId: string;
};

async function gravarRealocado({
  lancamentos,
  realocado,
  pacote,
  usuarioId,
  hoje,
  eventoEmDecisaoId,
}: PedidoDeGravacaoRealocada): Promise<Resultado<SituacaoDoEvento | 'refazer', ErroDeDecidirLancamento>> {
  const aplicado = aplicarLancamentoEmDecisao(pacote, realocado, { hoje, eventoEmDecisaoId });
  if (!aplicado.ok) return aplicado;
  const gravado = await lancamentos.gravar({
    lancamento: realocado,
    autorId: usuarioId,
    sessaoId: usuarioId,
    aparelhoId: 'central',
    segredoHash: '',
    decisao: 'aceito',
    motivoDaRevisao: null,
    agregados: agregadosDoLancamento(pacote, realocado),
    efeitos: efeitosDoLancamento(pacote, aplicado.valor, realocado),
    sequencia: pacote.sequencia,
  });
  if (!gravado.ok) return gravado;
  return gravado.valor === 'refazer' ? sucesso('refazer') : sucesso('aceito');
}

function rejeitarPedido({
  lancamentos,
  comando,
  sequencia,
  decididoEm,
}: {
  readonly lancamentos: DependenciasDosLancamentos['lancamentos'];
  readonly comando: ComandoDeDecidirLancamento;
  readonly sequencia: number;
  readonly decididoEm: string;
}) {
  return lancamentos.decidir({
    fazendaId: comando.fazendaId,
    eventoId: comando.eventoId,
    decisorId: comando.usuario.id,
    decisao: 'rejeitado',
    motivo: comando.motivo ?? 'Realocado no retiro de destino',
    agregados: [],
    efeitos: null,
    sequencia,
    decididoEm,
  });
}

function realocarParaAprovar({
  dependencias,
  comando,
  pacote,
  lancamento,
  decididoEm,
}: {
  readonly dependencias: DependenciasDosLancamentos;
  readonly comando: ComandoDeDecidirLancamento;
  readonly pacote: PacoteDoCampo;
  readonly lancamento: LancamentoDoCampo;
  readonly decididoEm: string;
}) {
  return lancamentoRealocado({
    pacote,
    alocacao: comando.alocacao ?? [],
    lancamento,
    contexto: { id: dependencias.ids.gerar(), registradoEm: decididoEm },
  });
}

type PedidoDeAprovacaoComAlocacao = {
  readonly dependencias: DependenciasDosLancamentos;
  readonly comando: ComandoDeDecidirLancamento;
  readonly pacote: PacoteDoCampo;
  readonly lancamento: LancamentoDoCampo;
  readonly hoje: string;
  readonly agora: number;
};

export async function aprovarComAlocacao({
  dependencias,
  comando,
  pacote,
  lancamento,
  hoje,
  agora,
}: PedidoDeAprovacaoComAlocacao): Promise<Resultado<SituacaoDoEvento | 'refazer', ErroDeDecidirLancamento>> {
  const { lancamentos } = dependencias;
  const decididoEm = new Date(agora).toISOString();
  const realocado = realocarParaAprovar({ dependencias, comando, pacote, lancamento, decididoEm });
  if (!realocado.ok) return realocado;
  const gravado = await gravarRealocado({
    lancamentos,
    realocado: realocado.valor,
    pacote,
    usuarioId: comando.usuario.id,
    hoje,
    eventoEmDecisaoId: comando.eventoId,
  });
  if (!gravado.ok || gravado.valor === 'refazer') return gravado;
  const rejeitado = await rejeitarPedido({ lancamentos, comando, sequencia: pacote.sequencia, decididoEm });
  return rejeitado.ok ? sucesso('aceito') : rejeitado;
}
