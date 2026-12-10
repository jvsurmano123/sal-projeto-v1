import { VERSAO_DO_PAYLOAD_DO_CAMPO, type LancamentoDoCampo } from '@central/dominio';
import { z } from 'zod';
import {
  esquemaDoLancamentoDaVersao1,
  esquemaDoLancamentoDaVersao2,
  esquemaDoLancamentoDoCampo,
  type LancamentoRecebidoDoCampo,
} from './lancamento.ts';

export type ErroDaVersaoDoPayload = { readonly codigo: 'payload_versao_desconhecida'; readonly versao: number };

export type LancamentoDaVersao1 = z.infer<typeof esquemaDoLancamentoDaVersao1>;
export type LancamentoDaVersao2 = z.infer<typeof esquemaDoLancamentoDaVersao2>;
export type LancamentoEmQualquerVersao = LancamentoRecebidoDoCampo | LancamentoDaVersao1 | LancamentoDaVersao2;

type DistribuicaoDaVersao1 = Extract<LancamentoDaVersao1, { readonly tipo: 'distribuicao' }>['payload'];
type DistribuicaoDaVersao2 = Extract<LancamentoDaVersao2, { readonly tipo: 'distribuicao' }>['payload'];
type DistribuicaoAntiga = DistribuicaoDaVersao1 | DistribuicaoDaVersao2;

export function versaoDoPayload(informado: unknown): number | null {
  if (typeof informado !== 'object' || informado === null || !('payloadVersao' in informado)) return null;
  const versao = informado.payloadVersao;
  return typeof versao === 'number' && Number.isInteger(versao) && versao >= 1 ? versao : null;
}

export function esquemaDoLancamentoNaVersao(versao: number): z.ZodType<LancamentoEmQualquerVersao> | undefined {
  if (versao === 1) return esquemaDoLancamentoDaVersao1;
  if (versao === 2) return esquemaDoLancamentoDaVersao2;
  if (versao === VERSAO_DO_PAYLOAD_DO_CAMPO) return esquemaDoLancamentoDoCampo;
  return undefined;
}

function detalhesDaDistribuicaoAntiga(payload: DistribuicaoAntiga) {
  if (!('detalhes' in payload)) {
    return { cochoRuim: false, reservatorio: null, observacao: null, local: null };
  }
  if (!('problemas' in payload.detalhes)) return payload.detalhes;
  const reservatorio = payload.detalhes.problemas.find((problema) => problema.tipo === 'reservatorio');
  return {
    cochoRuim: payload.detalhes.problemas.some((problema) => problema.tipo === 'cocho_ruim'),
    reservatorio:
      reservatorio === undefined
        ? null
        : { sacosAntes: reservatorio.sacosAntes, sacosColocados: reservatorio.sacosColocados },
    observacao: payload.detalhes.observacao,
    local: payload.detalhes.local,
  };
}

function distribuicaoDaVersaoAntiga(payload: DistribuicaoAntiga): LancamentoRecebidoDoCampo['payload'] {
  if (!('suplemento' in payload)) return payload;
  return {
    cochoId: payload.cochoId,
    loteId: payload.loteId,
    suplementoId: payload.suplemento,
    sacos: payload.sacos,
    instrucaoSacos: payload.sacosDaInstrucao,
    modo: 'modo' in payload ? payload.modo : 'hoje',
    detalhes: detalhesDaDistribuicaoAntiga(payload),
  };
}

export function converterParaAVersaoAtual(
  lancamento: LancamentoEmQualquerVersao,
): LancamentoDoCampo | ErroDaVersaoDoPayload {
  const versao = lancamento.payloadVersao;
  if (versao !== 1 && versao !== 2 && versao !== VERSAO_DO_PAYLOAD_DO_CAMPO) {
    return { codigo: 'payload_versao_desconhecida', versao };
  }
  if ('suplemento' in lancamento.payload) {
    return {
      ...lancamento,
      payload: distribuicaoDaVersaoAntiga(lancamento.payload),
      payloadVersao: VERSAO_DO_PAYLOAD_DO_CAMPO,
    } as LancamentoDoCampo;
  }
  return { ...lancamento, payloadVersao: VERSAO_DO_PAYLOAD_DO_CAMPO } as LancamentoDoCampo;
}
