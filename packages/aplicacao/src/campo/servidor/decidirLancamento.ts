import {
  agregadosDoLancamento,
  alocarTransferencia,
  aplicarLancamento,
  autorizar,
  efeitosDoLancamento,
  falha,
  hojeDoLancamento,
  sucesso,
  type AlocacaoDaTransferencia,
  type ErroDoCampo,
  type LancamentoDoCampo,
  type PacoteDoCampo,
  type RecusaNaFazenda,
  type Resultado,
  type SituacaoDoEvento,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { FalhaDaGravacaoDoLancamento, LancamentoParaDecidir, DecisaoDoLancamento } from './portas.ts';
import type { DependenciasDosLancamentos } from './registrarLancamento.ts';
import { tentarDeNovo } from './tentativas.ts';

export type ComandoDeDecidirLancamento = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly eventoId: string;
  readonly decisao: 'aprovado' | 'rejeitado';
  readonly motivo: string | null;
  readonly alocacao?: ReadonlyArray<AlocacaoDaTransferencia> | undefined;
};

export type ErroDeDecidirLancamento =
  | RecusaNaFazenda
  | FalhaDeConexao
  | FalhaDaGravacaoDoLancamento
  | ErroDoCampo
  | { readonly codigo: 'lancamento_nao_encontrado' }
  | { readonly codigo: 'lancamento_ja_decidido' }
  | { readonly codigo: 'motivo_da_rejeicao_obrigatorio' }
  | { readonly codigo: 'nao_pode_decidir_o_proprio_lancamento' }
  | { readonly codigo: 'alocacao_so_na_transferencia' };

function podeResolverRevisao(usuario: UsuarioParaAutorizar, fazendaId: string): boolean {
  return usuario.vinculos.some((vinculo) => {
    if (vinculo.fazendaId !== fazendaId) return false;
    if (vinculo.papel === 'usuario_fazenda') return vinculo.perfil === 'admin';
    return vinculo.papel === 'consultor_responsavel' || vinculo.papel === 'consultor_secundario';
  });
}

function autorizarDecisao(
  { usuario, fazendaId, decisao, motivo }: ComandoDeDecidirLancamento,
  { situacao, autorId }: LancamentoParaDecidir,
): Resultado<null, ErroDeDecidirLancamento> {
  if (situacao === 'em_revisao') {
    return podeResolverRevisao(usuario, fazendaId)
      ? sucesso(null)
      : falha({ codigo: 'acao_fora_do_perfil', acao: 'aprovar', fazendaId });
  }
  if (situacao !== 'aguardando_aprovacao') return falha({ codigo: 'lancamento_ja_decidido' });
  const autorizado = autorizar(usuario, { tipo: 'aprovar' }, { id: fazendaId });
  if (!autorizado.ok) return falha(autorizado.erro);
  if (decisao === 'rejeitado' && motivo === null) return falha({ codigo: 'motivo_da_rejeicao_obrigatorio' });
  return autorId === usuario.id ? falha({ codigo: 'nao_pode_decidir_o_proprio_lancamento' }) : sucesso(null);
}

type Consequencia = Pick<DecisaoDoLancamento, 'agregados' | 'efeitos' | 'sequencia'>;

function consequenciaDaDecisao(
  pacote: PacoteDoCampo,
  { decisao }: ComandoDeDecidirLancamento,
  { lancamento, hoje }: { readonly lancamento: LancamentoDoCampo; readonly hoje: string },
): Resultado<Consequencia, ErroDoCampo> {
  const agregados = agregadosDoLancamento(pacote, lancamento);
  if (decisao === 'rejeitado') return sucesso({ agregados, efeitos: null, sequencia: pacote.sequencia });
  const aplicado = aplicarLancamento(pacote, lancamento, hoje);
  if (!aplicado.ok) return aplicado;
  const efeitos = efeitosDoLancamento(pacote, aplicado.valor, lancamento);
  return sucesso({ agregados, efeitos, sequencia: pacote.sequencia });
}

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
  return sucesso({ ...lancamento, id: contexto.id, registradoEm: contexto.registradoEm, payload: alocado.valor });
}

async function gravarRealocado({
  lancamentos,
  realocado,
  pacote,
  usuarioId,
  hoje,
}: {
  readonly lancamentos: DependenciasDosLancamentos['lancamentos'];
  readonly realocado: LancamentoDoCampo;
  readonly pacote: PacoteDoCampo;
  readonly usuarioId: string;
  readonly hoje: string;
}): Promise<Resultado<SituacaoDoEvento | 'refazer', ErroDeDecidirLancamento>> {
  const aplicado = aplicarLancamento(pacote, realocado, hoje);
  if (!aplicado.ok) return aplicado;
  const gravado = await lancamentos.gravar({
    lancamento: realocado,
    autorId: usuarioId,
    aparelhoId: 'central',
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

async function aprovarComAlocacao({
  dependencias,
  comando,
  pacote,
  lancamento,
  hoje,
  agora,
}: {
  readonly dependencias: DependenciasDosLancamentos;
  readonly comando: ComandoDeDecidirLancamento;
  readonly pacote: PacoteDoCampo;
  readonly lancamento: LancamentoDoCampo;
  readonly hoje: string;
  readonly agora: number;
}): Promise<Resultado<SituacaoDoEvento | 'refazer', ErroDeDecidirLancamento>> {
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
  });
  if (!gravado.ok || gravado.valor === 'refazer') return gravado;
  const rejeitado = await rejeitarPedido({ lancamentos, comando, sequencia: pacote.sequencia, decididoEm });
  return rejeitado.ok ? sucesso('aceito') : rejeitado;
}

type PedidoLido = {
  readonly pacote: PacoteDoCampo;
  readonly lancamento: LancamentoDoCampo;
  readonly hoje: string;
  readonly agora: number;
};

async function lerPedido(
  dependencias: DependenciasDosLancamentos,
  comando: ComandoDeDecidirLancamento,
): Promise<Resultado<PedidoLido, ErroDeDecidirLancamento>> {
  const lido = await dependencias.lancamentos.lerParaDecidir(comando.fazendaId, comando.eventoId);
  if (!lido.ok) return lido;
  if (lido.valor === null) return falha({ codigo: 'lancamento_nao_encontrado' });
  const autorizado = autorizarDecisao(comando, lido.valor);
  if (!autorizado.ok) return autorizado;
  const pacote = await dependencias.lancamentos.lerPacote(comando.fazendaId);
  if (!pacote.ok) return pacote;
  if (pacote.valor === null) return falha({ codigo: 'lancamento_nao_encontrado' });
  const agora = dependencias.relogio.agora();
  const { lancamento } = lido.valor;
  return sucesso({
    pacote: pacote.valor,
    lancamento,
    agora,
    hoje: hojeDoLancamento(lancamento.registradoEm, agora, pacote.valor.fuso),
  });
}

async function tentar(
  dependencias: DependenciasDosLancamentos,
  comando: ComandoDeDecidirLancamento,
): Promise<Resultado<SituacaoDoEvento | 'refazer', ErroDeDecidirLancamento>> {
  const lido = await lerPedido(dependencias, comando);
  if (!lido.ok) return lido;
  const { pacote, lancamento, hoje, agora } = lido.valor;
  const alocacao = comando.alocacao;
  if (comando.decisao === 'aprovado' && alocacao !== undefined && alocacao.length > 0) {
    return aprovarComAlocacao({ dependencias, comando, pacote, lancamento, hoje, agora });
  }
  const consequencia = consequenciaDaDecisao(pacote, comando, { lancamento, hoje });
  if (!consequencia.ok) return consequencia;
  return dependencias.lancamentos.decidir({
    fazendaId: comando.fazendaId,
    eventoId: comando.eventoId,
    decisorId: comando.usuario.id,
    decisao: comando.decisao,
    motivo: comando.motivo,
    decididoEm: new Date(agora).toISOString(),
    ...consequencia.valor,
  });
}

export function criarDecidirLancamento(dependencias: DependenciasDosLancamentos) {
  return async (comando: ComandoDeDecidirLancamento): Promise<Resultado<SituacaoDoEvento, ErroDeDecidirLancamento>> => {
    const ve = autorizar(comando.usuario, { tipo: 'ver_a_fazenda' }, { id: comando.fazendaId });
    if (!ve.ok) return falha(ve.erro);
    return tentarDeNovo(() => tentar(dependencias, comando));
  };
}
