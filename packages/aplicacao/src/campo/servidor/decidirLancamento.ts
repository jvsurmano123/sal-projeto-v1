import {
  agregadosDoLancamento,
  aplicarLancamento,
  autorizar,
  conferirDecisaoDoLancamento,
  conferirRevisaoDoLancamento,
  efeitosDoLancamento,
  falha,
  hojeDoLancamento,
  paraInstante,
  sucesso,
  type ErroDoCampo,
  type Instante,
  type LancamentoDoCampo,
  type PacoteDoCampo,
  type Resultado,
  type SituacaoDoEvento,
} from '@central/dominio';
import { aprovarComAlocacao } from './aprovacaoComAlocacao.ts';
import type { ComandoDeDecidirLancamento, ErroDeDecidirLancamento } from './contratoDaDecisao.ts';
import type { LancamentoParaDecidir, DecisaoDoLancamento } from './portas.ts';
import type { DependenciasDosLancamentos } from './registrarLancamento.ts';
import { tentarDeNovo } from './tentativas.ts';

export type { ComandoDeDecidirLancamento, ErroDeDecidirLancamento } from './contratoDaDecisao.ts';

const CODIGOS_DE_NEGATIVA: ReadonlySet<string> = new Set([
  'nao_pode_decidir_o_proprio_lancamento',
  'transferencia_so_pelo_capataz_do_destino',
  'transferencia_para_retiro_sem_capataz',
  'transferencia_antes_dos_dois_dias',
  'transferencia_sem_retiro_de_destino',
  'compra_venda_abate_so_admin_ou_dono',
  'ajuste_de_estoque_so_gerente_ou_dono',
  'acao_desligada_para_o_usuario',
  'lancamento_sem_aprovacao',
  'revisao_so_por_admin_ou_consultor',
]);

function autorizarRevisao(
  { usuario, fazendaId }: ComandoDeDecidirLancamento,
  situacao: LancamentoParaDecidir['situacao'],
  autorId: string,
): Resultado<null, ErroDeDecidirLancamento> {
  if (situacao !== 'em_revisao') return falha({ codigo: 'lancamento_ja_decidido' });
  return conferirRevisaoDoLancamento({ usuario, fazendaId, autorId });
}

type PedidoDeAutorizacao = {
  readonly comando: ComandoDeDecidirLancamento;
  readonly alvo: LancamentoParaDecidir;
  readonly pacote: PacoteDoCampo;
  readonly agora: Instante;
};

function autorizarAprovacao({
  comando,
  alvo,
  pacote,
  agora,
}: PedidoDeAutorizacao): Resultado<null, ErroDeDecidirLancamento> {
  const { usuario, fazendaId, decisao, motivo } = comando;
  if (alvo.situacao !== 'aguardando_aprovacao') return falha({ codigo: 'lancamento_ja_decidido' });
  if (decisao === 'rejeitado' && motivo === null) return falha({ codigo: 'motivo_da_rejeicao_obrigatorio' });
  return conferirDecisaoDoLancamento({
    usuario,
    fazendaId,
    pacote,
    lancamento: alvo.lancamento,
    autorId: alvo.autorId,
    gravadoEm: paraInstante(Date.parse(alvo.gravadoEm)),
    agora,
  });
}

function jaRecebidoComAlocacao({ comando, alvo, pacote }: PedidoDeAutorizacao): boolean {
  if (comando.decisao === 'rejeitado') return false;
  return pacote.eventos.some(
    ({ corrigeEventoId, situacao }) => corrigeEventoId === alvo.lancamento.id && situacao === 'aceito',
  );
}

function autorizarDecisao(pedido: PedidoDeAutorizacao): Resultado<null, ErroDeDecidirLancamento> {
  const { comando, alvo } = pedido;
  if (jaRecebidoComAlocacao(pedido)) return falha({ codigo: 'lancamento_ja_recebido' });
  if (alvo.situacao === 'em_revisao') return autorizarRevisao(comando, alvo.situacao, alvo.autorId);
  return autorizarAprovacao(pedido);
}

async function auditarNegativa(
  dependencias: DependenciasDosLancamentos,
  comando: ComandoDeDecidirLancamento,
  erro: ErroDeDecidirLancamento,
): Promise<void> {
  if (!CODIGOS_DE_NEGATIVA.has(erro.codigo)) return;
  await dependencias.lancamentos.registrarNegativa({
    fazendaId: comando.fazendaId,
    eventoId: comando.eventoId,
    decisorId: comando.usuario.id,
    codigo: erro.codigo,
  });
}

const TIPOS_SEM_AJUSTE: ReadonlySet<string> = new Set([
  'transferencia',
  'visita_aberta',
  'roteiro_item',
  'observacao',
  'odometro_inicial',
  'odometro_final',
  'visita_encerrada',
  'acao_validada',
  'acao_reaberta',
]);

function mesmoEnvelope(ajustado: LancamentoDoCampo, original: LancamentoDoCampo): boolean {
  return ajustado.id === original.id && ajustado.tipo === original.tipo && ajustado.diaFato === original.diaFato;
}

function lancamentoDaDecisao(
  comando: ComandoDeDecidirLancamento,
  lancamento: LancamentoDoCampo,
): Resultado<LancamentoDoCampo, ErroDeDecidirLancamento> {
  if (comando.decisao !== 'ajustado') return sucesso(lancamento);
  if (TIPOS_SEM_AJUSTE.has(lancamento.tipo)) return falha({ codigo: 'ajuste_fora_do_tipo' });
  const ajustado = comando.ajustar?.(lancamento) ?? null;
  return ajustado !== null && mesmoEnvelope(ajustado, lancamento)
    ? sucesso(ajustado)
    : falha({ codigo: 'ajuste_invalido' });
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
  readonly agora: Instante;
};

async function lerPedido(
  dependencias: DependenciasDosLancamentos,
  comando: ComandoDeDecidirLancamento,
): Promise<Resultado<PedidoLido, ErroDeDecidirLancamento>> {
  const lido = await dependencias.lancamentos.lerParaDecidir(comando.fazendaId, comando.eventoId);
  if (!lido.ok) return lido;
  if (lido.valor === null) return falha({ codigo: 'lancamento_nao_encontrado' });
  const pacote = await dependencias.lancamentos.lerPacote(comando.fazendaId);
  if (!pacote.ok) return pacote;
  if (pacote.valor === null) return falha({ codigo: 'lancamento_nao_encontrado' });
  const agora = dependencias.relogio.agora();
  const autorizado = autorizarDecisao({ comando, alvo: lido.valor, pacote: pacote.valor, agora });
  if (!autorizado.ok) {
    await auditarNegativa(dependencias, comando, autorizado.erro);
    return autorizado;
  }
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
  const decidido = lancamentoDaDecisao(comando, lancamento);
  if (!decidido.ok) return decidido;
  const consequencia = consequenciaDaDecisao(pacote, comando, { lancamento: decidido.valor, hoje });
  if (!consequencia.ok) return consequencia;
  return dependencias.lancamentos.decidir({
    fazendaId: comando.fazendaId,
    eventoId: comando.eventoId,
    decisorId: comando.usuario.id,
    decisao: comando.decisao,
    motivo: comando.motivo,
    decididoEm: new Date(agora).toISOString(),
    ...(comando.decisao === 'ajustado'
      ? { payloadAjustado: decidido.valor.payload, correcaoId: dependencias.ids.gerar() }
      : {}),
    ...consequencia.valor,
  });
}

export function criarDecidirLancamento(dependencias: DependenciasDosLancamentos) {
  return async (comando: ComandoDeDecidirLancamento): Promise<Resultado<SituacaoDoEvento, ErroDeDecidirLancamento>> => {
    const ve = autorizar(comando.usuario, { tipo: 'ver_a_fazenda' }, { id: comando.fazendaId });
    if (!ve.ok) return falha(ve.erro);
    if (comando.decisao === 'ajustado' && (comando.motivo ?? '').trim() === '') {
      return falha({ codigo: 'motivo_do_ajuste_obrigatorio' });
    }

    return tentarDeNovo(() => tentar(dependencias, comando));
  };
}
