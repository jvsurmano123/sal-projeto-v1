import { acharLote, ehCabecas, recusar, type AplicacaoNoPacote, type ContextoDoFato } from './apoio.ts';
import { baixarSacosProntos } from './aplicarEstoque.ts';
import { aplicarCorrecaoDaDistribuicao } from './correcaoNoCampo.ts';
import type { PayloadsDoCampo } from './lancamento.ts';
import type { PacoteDoCampo } from './pacoteDoCampo.ts';

function reservatorioInvalido({ detalhes }: PayloadsDoCampo['distribuicao']): boolean {
  if (detalhes.reservatorio === null) return false;
  const { sacosAntes, sacosColocados } = detalhes.reservatorio;
  return [sacosAntes, sacosColocados].some((sacos) => !Number.isInteger(sacos) || sacos < 0);
}

function erroDaQuantidade(payload: PayloadsDoCampo['distribuicao']) {
  if (!ehCabecas(payload.sacos)) return recusar('sacos_invalidos', 'sacos');
  return reservatorioInvalido(payload) ? recusar('sacos_invalidos', 'reservatorio') : undefined;
}

function erroDoDia(modo: PayloadsDoCampo['distribuicao']['modo'], { dia, hoje }: ContextoDoFato) {
  if (modo === 'retroativo') return dia >= hoje ? recusar('retroativo_sem_dia_passado', 'diaFato') : undefined;
  return dia === hoje ? undefined : recusar('dia_fora_de_hoje', 'diaFato');
}

export function aplicarDistribuicao(
  pacote: PacoteDoCampo,
  payload: PayloadsDoCampo['distribuicao'],
  contexto: ContextoDoFato,
): AplicacaoNoPacote {
  if (acharLote(pacote, payload.loteId) === undefined) return recusar('lote_nao_encontrado', 'loteId');
  if (!pacote.cochos.some(({ id }) => id === payload.cochoId)) return recusar('cocho_nao_encontrado', 'cochoId');
  const suplemento = pacote.suplementos.find(({ id }) => id === payload.suplementoId);
  if (suplemento === undefined) return recusar('suplemento_nao_encontrado', 'suplementoId');
  if (suplemento.pesoDoSacoKg === null) return recusar('sem_peso_do_saco', 'suplementoId');
  return (
    erroDaQuantidade(payload) ??
    erroDoDia(payload.modo, contexto) ??
    (payload.corrigeLancamentoId === undefined
      ? baixarSacosProntos(pacote, suplemento, payload.sacos)
      : aplicarCorrecaoDaDistribuicao(pacote, payload, contexto))
  );
}
