import { sucesso } from '../compartilhado/resultado.ts';
import { acharLote, baixarInsumo, ehCabecas, recusar, type AplicacaoNoPacote, type ContextoDoFato } from './apoio.ts';
import { faltaNoSanitario, areaJaFeitaDoTrato } from './consultasDaRotina.ts';
import type { PayloadsDoCampo } from './lancamento.ts';
import type { PacoteDoCampo } from './pacoteDoCampo.ts';
import { aplicarVedadoHoje } from './vedadoHoje.ts';

const INFESTACAO_MAXIMA = 5;
const CHUVA_MAXIMA_NO_DIA = 1000;
const CENTO = 100;
const GRAMAS_POR_QUILO = 1000;

function ficaEntre(valor: number, maximo: number): boolean {
  return valor >= 0 && valor <= maximo;
}

type ErroDaAvaliacao = ReturnType<typeof recusar>;

function erroDaArea(valor: number | null | undefined, campo: string): ErroDaAvaliacao | undefined {
  return valor !== null && valor !== undefined && !ficaEntre(valor, CENTO)
    ? recusar('quantidade_invalida', campo, CENTO)
    : undefined;
}

function erroDaAvaliacao(payload: PayloadsDoCampo['avaliacao_pasto']): ErroDaAvaliacao | undefined {
  const { infestacao, alturaCm, areaInvasorasPct, soloExpostoPct } = payload;
  if (!Number.isInteger(infestacao) || !ficaEntre(infestacao, INFESTACAO_MAXIMA))
    return recusar('infestacao_invalida', 'infestacao', INFESTACAO_MAXIMA);
  if (alturaCm !== null && alturaCm < 0) return recusar('altura_invalida', 'alturaCm');
  return erroDaArea(areaInvasorasPct, 'areaInvasorasPct') ?? erroDaArea(soloExpostoPct, 'soloExpostoPct');
}

export function aplicarAvaliacao(
  pacote: PacoteDoCampo,
  payload: PayloadsDoCampo['avaliacao_pasto'],
): AplicacaoNoPacote {
  if (!pacote.pastos.some(({ id }) => id === payload.pastoId)) return recusar('pasto_nao_encontrado', 'pastoId');
  const erro = erroDaAvaliacao(payload);
  return erro === undefined ? sucesso(pacote) : erro;
}

export function aplicarChuva(pacote: PacoteDoCampo, payload: PayloadsDoCampo['chuva']): AplicacaoNoPacote {
  if (!pacote.retiros.some(({ id }) => id === payload.retiroId)) return recusar('retiro_nao_encontrado', 'retiroId');
  if (payload.leituras.length === 0) return recusar('sem_itens', 'leituras');
  for (const { pluviometroId, milimetros } of payload.leituras) {
    const daFazenda = pacote.pluviometros.some(
      ({ id, retiroId }) => id === pluviometroId && retiroId === payload.retiroId,
    );
    if (!daFazenda) return recusar('pluviometro_nao_encontrado', 'pluviometroId');
    if (!ficaEntre(milimetros, CHUVA_MAXIMA_NO_DIA))
      return recusar('milimetros_invalidos', 'milimetros', CHUVA_MAXIMA_NO_DIA);
  }
  return sucesso(pacote);
}

export function aplicarVedacao(
  pacote: PacoteDoCampo,
  payload: PayloadsDoCampo['vedacao'],
  contexto: ContextoDoFato,
): AplicacaoNoPacote {
  if (!pacote.pastos.some(({ id }) => id === payload.pastoId)) return recusar('pasto_nao_encontrado', 'pastoId');
  if (payload.realizado === true) return aplicarVedadoHoje(pacote, payload, contexto);
  if (payload.motivo === 'outro' && (payload.motivoOutro ?? '').trim() === '')
    return recusar('motivo_obrigatorio', 'motivoOutro');
  if (payload.fim < payload.inicio) return recusar('fim_antes_do_inicio', 'fim');
  const sobreposta = pacote.vedacoes.some(
    (vedacao) => vedacao.pastoId === payload.pastoId && vedacao.inicio <= payload.fim && vedacao.fim >= payload.inicio,
  );
  if (sobreposta) return recusar('vedacao_sobreposta', 'inicio');
  return sucesso({ ...pacote, vedacoes: [...pacote.vedacoes, payload] });
}

export function aplicarSanitario(
  pacote: PacoteDoCampo,
  payload: PayloadsDoCampo['aplicacao_sanitaria'],
): AplicacaoNoPacote {
  const item = pacote.calendarioSanitario.find(({ id }) => id === payload.itemId);
  if (item === undefined) return recusar('item_nao_encontrado', 'itemId');
  const lote = acharLote(pacote, payload.loteId);
  if (lote === undefined) return recusar('lote_nao_encontrado', 'loteId');
  if (!ehCabecas(payload.cabecas)) return recusar('cabecas_invalidas', 'cabecas');
  const faltam = faltaNoSanitario(pacote, item, lote);
  if (payload.cabecas > faltam) return recusar('cabecas_acima_do_que_falta', 'cabecas', faltam);
  if (item.unidade !== 'g') return sucesso(pacote);
  return baixarInsumo(pacote, { insumoId: item.produtoId, quilos: (item.dose * payload.cabecas) / GRAMAS_POR_QUILO });
}

export function aplicarTrato(pacote: PacoteDoCampo, payload: PayloadsDoCampo['trato_executado']): AplicacaoNoPacote {
  const trato = pacote.tratos.find(
    ({ operacaoId, pastoId }) => operacaoId === payload.operacaoId && pastoId === payload.pastoId,
  );
  if (trato === undefined) return recusar('operacao_nao_encontrada', 'operacaoId');
  if (!(payload.areaFeitaHa > 0)) return recusar('quantidade_invalida', 'areaFeitaHa');
  const falta = Math.round((trato.areaHa - areaJaFeitaDoTrato(pacote, trato)) * CENTO * CENTO) / (CENTO * CENTO);
  if (payload.areaFeitaHa > falta) return recusar('area_maior_que_o_pasto', 'areaFeitaHa', falta);
  return baixarInsumo(pacote, { insumoId: trato.insumoId, quilos: payload.quantidadeKg });
}

export function aplicarAcaoFeita(
  pacote: PacoteDoCampo,
  payload: PayloadsDoCampo['acao_feita'],
  { dia }: ContextoDoFato,
): AplicacaoNoPacote {
  const acao = pacote.acoes.find(({ id }) => id === payload.acaoId);
  if (acao === undefined) return recusar('acao_nao_encontrada', 'acaoId');
  if (acao.situacao === 'feita') return recusar('acao_ja_feita', 'acaoId');
  return sucesso({
    ...pacote,
    acoes: pacote.acoes.map((atual) => (atual === acao ? { ...acao, situacao: 'feita', feitaEm: dia } : atual)),
  });
}

export function aplicarComentario(
  pacote: PacoteDoCampo,
  payload: PayloadsDoCampo['acao_comentada'],
): AplicacaoNoPacote {
  if (!pacote.acoes.some(({ id }) => id === payload.acaoId)) return recusar('acao_nao_encontrada', 'acaoId');
  return payload.texto.trim() === '' ? recusar('texto_obrigatorio', 'texto') : sucesso(pacote);
}

export function aplicarAcaoGerada(pacote: PacoteDoCampo, payload: PayloadsDoCampo['acao_gerada']): AplicacaoNoPacote {
  if (pacote.acoes.some(({ id }) => id === payload.acaoId)) return sucesso(pacote);
  if (payload.titulo.trim() === '') return recusar('texto_obrigatorio', 'titulo');
  const acao = {
    id: payload.acaoId,
    titulo: payload.titulo,
    detalhe: payload.detalhe,
    area: payload.area,
    prioridade: payload.prioridade,
    prazo: payload.prazo,
    responsavelId: payload.responsavelId,
    origem: 'visita',
    situacao: 'aberta',
    feitaEm: null,
  } as const;
  return sucesso({ ...pacote, acoes: [...pacote.acoes, acao] });
}
