import { VERSAO_DO_PAYLOAD_DO_CAMPO, type LancamentoDoCampo } from '@central/dominio';
import type { LancamentoRecebidoDoCampo } from './lancamento.ts';

export type ErroDaVersaoDoPayload = { readonly codigo: 'payload_versao_desconhecida'; readonly versao: number };

type ConversorDoPayload = <T extends LancamentoRecebidoDoCampo>(lancamento: T) => T;

const MESMA_FORMA: ConversorDoPayload = (lancamento) => lancamento;

const CONVERSORES: Readonly<Record<number, ConversorDoPayload>> = {
  1: MESMA_FORMA,
  2: MESMA_FORMA,
  3: MESMA_FORMA,
};

export function converterParaAVersaoAtual(
  lancamento: LancamentoRecebidoDoCampo,
): LancamentoDoCampo | ErroDaVersaoDoPayload {
  const conversor = CONVERSORES[lancamento.payloadVersao];
  if (conversor === undefined) {
    return { codigo: 'payload_versao_desconhecida', versao: lancamento.payloadVersao };
  }
  return { ...conversor(lancamento), payloadVersao: VERSAO_DO_PAYLOAD_DO_CAMPO } as LancamentoDoCampo;
}
