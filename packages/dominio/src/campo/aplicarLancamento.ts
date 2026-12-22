import { criarDiaDaFazenda } from '../compartilhado/datas.ts';
import { agregadosDoLancamento } from './agregadosDoLancamento.ts';
import { sucesso } from '../compartilhado/resultado.ts';
import { aplicarAcaoReaberta, aplicarAcaoValidada } from './aplicarDecisaoDaAcao.ts';
import { aplicarDistribuicao } from './aplicarDistribuicao.ts';
import { aplicarAjuste, aplicarBaixa, aplicarBatida, aplicarEntrada } from './aplicarEstoque.ts';
import {
  aplicarAbate,
  aplicarCompra,
  aplicarMorte,
  aplicarMudancaDeCategoria,
  aplicarNascimento,
  aplicarPesagem,
  aplicarVenda,
} from './aplicarRebanho.ts';
import {
  aplicarAcaoFeita,
  aplicarAvaliacao,
  aplicarChuva,
  aplicarAcaoGerada,
  aplicarComentario,
  aplicarSanitario,
  aplicarTrato,
  aplicarVedacao,
} from './aplicarRotina.ts';
import { aplicarTransferencia } from './aplicarTransferencia.ts';
import { transferenciasPendentes } from './transferenciaPendente.ts';
import { eventoJaNoPacote, substituirOAnterior } from './correcaoNoCampo.ts';
import { recusar, type AplicacaoNoPacote, type ContextoDoFato } from './apoio.ts';
import type { FatoDoTipo, LancamentoDoCampo, PayloadsDoCampo, TipoDeLancamento } from './lancamento.ts';
import type { PacoteDoCampo, SituacaoDoEvento } from './pacoteDoCampo.ts';

type Regras = {
  readonly [T in TipoDeLancamento]: (
    pacote: PacoteDoCampo,
    payload: PayloadsDoCampo[T],
    contexto: ContextoDoFato,
  ) => AplicacaoNoPacote;
};

const REGRAS: Regras = {
  distribuicao: aplicarDistribuicao,
  batida: aplicarBatida,
  estoque_entrada: aplicarEntrada,
  estoque_baixa: aplicarBaixa,
  estoque_ajuste: aplicarAjuste,
  nascimento: aplicarNascimento,
  morte: aplicarMorte,
  pesagem: aplicarPesagem,
  desmama: aplicarMudancaDeCategoria,
  mudanca_categoria: (pacote, payload, contexto) =>
    aplicarMudancaDeCategoria(pacote, { ...payload, loteDestinoId: null }, contexto),
  transferencia: aplicarTransferencia,
  compra: aplicarCompra,
  venda: aplicarVenda,
  abate: aplicarAbate,
  avaliacao_pasto: aplicarAvaliacao,
  chuva: aplicarChuva,
  vedacao: aplicarVedacao,
  aplicacao_sanitaria: aplicarSanitario,
  trato_executado: aplicarTrato,
  acao_feita: aplicarAcaoFeita,
  acao_comentada: aplicarComentario,
  visita_aberta: (pacote) => sucesso(pacote),
  roteiro_item: (pacote) => sucesso(pacote),
  observacao: (pacote) => sucesso(pacote),
  odometro_inicial: (pacote) => sucesso(pacote),
  odometro_final: (pacote) => sucesso(pacote),
  visita_encerrada: (pacote) => sucesso(pacote),
  acao_gerada: aplicarAcaoGerada,
  acao_validada: aplicarAcaoValidada,
  acao_reaberta: aplicarAcaoReaberta,
};

const PREFIXO_DO_AGREGADO_DO_LOTE = 'lote:';

function loteACaminho(
  pacote: PacoteDoCampo,
  lancamento: LancamentoDoCampo,
  eventoEmDecisaoId: string | undefined,
): string | undefined {
  const aCaminho = new Set(
    transferenciasPendentes(pacote)
      .filter(({ eventoId }) => eventoId !== lancamento.id && eventoId !== eventoEmDecisaoId)
      .map(({ loteId }) => loteId),
  );
  return agregadosDoLancamento(pacote, lancamento)
    .filter((agregado) => agregado.startsWith(PREFIXO_DO_AGREGADO_DO_LOTE))
    .map((agregado) => agregado.slice(PREFIXO_DO_AGREGADO_DO_LOTE.length))
    .find((loteId) => aCaminho.has(loteId));
}

function aplicarFato<T extends TipoDeLancamento>(
  pacote: PacoteDoCampo,
  fato: FatoDoTipo<T>,
  contexto: ContextoDoFato,
): AplicacaoNoPacote {
  return REGRAS[fato.tipo](pacote, fato.payload, contexto);
}

type ContextoDaAplicacao = { readonly hoje: string; readonly eventoEmDecisaoId?: string };

function aplicarComContexto(
  pacote: PacoteDoCampo,
  lancamento: LancamentoDoCampo,
  contexto: ContextoDaAplicacao,
): AplicacaoNoPacote {
  const { hoje, eventoEmDecisaoId } = contexto;
  if (!criarDiaDaFazenda(lancamento.diaFato).ok) return recusar('dia_invalido', 'diaFato');
  if (lancamento.tipo !== 'vedacao' && lancamento.diaFato > hoje) return recusar('dia_no_futuro', 'diaFato');
  const bloqueado = loteACaminho(pacote, lancamento, eventoEmDecisaoId);
  if (bloqueado !== undefined) return recusar('lote_a_caminho', 'loteId');
  return aplicarFato(pacote, lancamento, { id: lancamento.id, dia: lancamento.diaFato, hoje });
}

export function aplicarLancamento(
  pacote: PacoteDoCampo,
  lancamento: LancamentoDoCampo,
  hoje: string,
): AplicacaoNoPacote {
  return aplicarComContexto(pacote, lancamento, { hoje });
}

export function aplicarLancamentoEmDecisao(
  pacote: PacoteDoCampo,
  lancamento: LancamentoDoCampo,
  contexto: { readonly hoje: string; readonly eventoEmDecisaoId: string },
): AplicacaoNoPacote {
  return aplicarComContexto(pacote, lancamento, contexto);
}

export function anotarNoHistorico(
  pacote: PacoteDoCampo,
  lancamento: LancamentoDoCampo,
  registro: { readonly autorId: string; readonly situacao: SituacaoDoEvento },
): PacoteDoCampo {
  if (eventoJaNoPacote(pacote, lancamento.id)) return pacote;
  const substituido = registro.situacao === 'aceito' ? substituirOAnterior(pacote, lancamento) : undefined;
  if (substituido !== undefined) return substituido;
  const evento = {
    id: lancamento.id,
    tipo: lancamento.tipo,
    diaFato: lancamento.diaFato,
    registradoEm: lancamento.registradoEm,
    autorId: registro.autorId,
    situacao: registro.situacao,
    payload: { ...lancamento.payload },
    ...(lancamento.corrigeEventoId === undefined ? {} : { corrigeEventoId: lancamento.corrigeEventoId }),
  };
  return { ...pacote, eventos: [...pacote.eventos, evento] };
}

export function aplicarEAnotar(
  pacote: PacoteDoCampo,
  lancamento: LancamentoDoCampo,
  registro: { readonly autorId: string; readonly hoje: string },
): AplicacaoNoPacote {
  const aplicado = aplicarLancamento(pacote, lancamento, registro.hoje);
  if (!aplicado.ok) return aplicado;
  return sucesso(anotarNoHistorico(aplicado.valor, lancamento, { autorId: registro.autorId, situacao: 'aceito' }));
}
