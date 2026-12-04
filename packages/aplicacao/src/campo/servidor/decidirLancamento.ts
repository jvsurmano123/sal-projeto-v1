import {
  agregadosDoLancamento,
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
import { ehCompraVendaOuAbate, ehGerenteDaFazenda, podeResolverRevisao } from './regrasDaDecisao.ts';
import { aprovarComAlocacao } from './aprovacaoComAlocacao.ts';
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

function autorizarRevisao(
  { usuario, fazendaId }: ComandoDeDecidirLancamento,
  situacao: LancamentoParaDecidir['situacao'],
): Resultado<null, ErroDeDecidirLancamento> {
  if (situacao !== 'em_revisao') return falha({ codigo: 'lancamento_ja_decidido' });
  return podeResolverRevisao(usuario, fazendaId)
    ? sucesso(null)
    : falha({ codigo: 'acao_fora_do_perfil', acao: 'aprovar', fazendaId });
}

function autorizarAprovacao(
  { usuario, fazendaId, decisao, motivo }: ComandoDeDecidirLancamento,
  { autorId, situacao }: LancamentoParaDecidir,
): Resultado<null, ErroDeDecidirLancamento> {
  if (situacao !== 'aguardando_aprovacao') return falha({ codigo: 'lancamento_ja_decidido' });
  const autorizado = autorizar(usuario, { tipo: 'aprovar' }, { id: fazendaId });
  if (!autorizado.ok) return falha(autorizado.erro);
  if (decisao === 'rejeitado' && motivo === null) return falha({ codigo: 'motivo_da_rejeicao_obrigatorio' });
  return autorId === usuario.id ? falha({ codigo: 'nao_pode_decidir_o_proprio_lancamento' }) : sucesso(null);
}

function autorizarDecisao(
  comando: ComandoDeDecidirLancamento,
  alvo: LancamentoParaDecidir,
): Resultado<null, ErroDeDecidirLancamento> {
  if (
    comando.decisao === 'aprovado' &&
    ehCompraVendaOuAbate(alvo.lancamento.tipo) &&
    ehGerenteDaFazenda(comando.usuario, comando.fazendaId)
  ) {
    return falha({ codigo: 'acao_fora_do_perfil', acao: 'aprovar', fazendaId: comando.fazendaId });
  }
  if (alvo.situacao === 'em_revisao') return autorizarRevisao(comando, alvo.situacao);
  return autorizarAprovacao(comando, alvo);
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
