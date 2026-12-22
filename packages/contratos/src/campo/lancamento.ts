import type { LancamentoDoCampo } from '@central/dominio';
import { z } from 'zod';
import { esquemasDaRotina } from './payloadsDaRotina.ts';
import { esquemasDoEstoque } from './payloadsDoEstoque.ts';
import { esquemasDoRebanho } from './payloadsDoRebanho.ts';
import { esquemasDaVisita } from './payloadsDaVisita.ts';
import { distribuicaoDaVersao1, distribuicaoDaVersao2 } from './distribuicaoPorVersao.ts';
import { idDoAparelhoDoCampo } from './aparelho.ts';

export type LancamentoRecebidoDoCampo = LancamentoDoCampo extends infer Lancamento
  ? Lancamento extends LancamentoDoCampo
    ? Omit<Lancamento, 'payloadVersao'> & { readonly payloadVersao: number }
    : never
  : never;

const envelope = {
  id: z.uuid(),
  fazendaId: z.uuid(),
  diaFato: z.iso.date(),
  registradoEm: z.iso.datetime({ offset: true }),
  payloadVersao: z.number().int().min(1),
  regraVersao: z.string().min(1),
  versoesConhecidas: z.record(z.string(), z.number().int().min(0)),
  autorId: z.uuid().optional(),
  corrigeEventoId: z.uuid().optional(),
};

function lancamento<Tipo extends string, Payload extends z.ZodType>(tipo: Tipo, payload: Payload) {
  return z.strictObject({ ...envelope, tipo: z.literal(tipo), payload });
}

const OUTROS_TIPOS = [
  lancamento('batida', esquemasDoEstoque.batida),
  lancamento('estoque_entrada', esquemasDoEstoque.estoque_entrada),
  lancamento('estoque_baixa', esquemasDoEstoque.estoque_baixa),
  lancamento('estoque_ajuste', esquemasDoEstoque.estoque_ajuste),
  lancamento('nascimento', esquemasDoRebanho.nascimento),
  lancamento('morte', esquemasDoRebanho.morte),
  lancamento('pesagem', esquemasDoRebanho.pesagem),
  lancamento('desmama', esquemasDoRebanho.desmama),
  lancamento('mudanca_categoria', esquemasDoRebanho.mudanca_categoria),
  lancamento('transferencia', esquemasDoRebanho.transferencia),
  lancamento('compra', esquemasDoRebanho.compra),
  lancamento('venda', esquemasDoRebanho.venda),
  lancamento('abate', esquemasDoRebanho.abate),
  lancamento('avaliacao_pasto', esquemasDaRotina.avaliacao_pasto),
  lancamento('chuva', esquemasDaRotina.chuva),
  lancamento('vedacao', esquemasDaRotina.vedacao),
  lancamento('aplicacao_sanitaria', esquemasDaRotina.aplicacao_sanitaria),
  lancamento('trato_executado', esquemasDaRotina.trato_executado),
  lancamento('acao_feita', esquemasDaRotina.acao_feita),
  lancamento('acao_comentada', esquemasDaRotina.acao_comentada),
  lancamento('visita_aberta', esquemasDaVisita.visita_aberta),
  lancamento('roteiro_item', esquemasDaVisita.roteiro_item),
  lancamento('observacao', esquemasDaVisita.observacao),
  lancamento('odometro_inicial', esquemasDaVisita.odometro_inicial),
  lancamento('odometro_final', esquemasDaVisita.odometro_final),
  lancamento('visita_encerrada', esquemasDaVisita.visita_encerrada),
  lancamento('acao_gerada', esquemasDaVisita.acao_gerada),
  lancamento('acao_validada', esquemasDaVisita.acao_validada),
  lancamento('acao_reaberta', esquemasDaVisita.acao_reaberta),
];

function lancamentos<Payload extends z.ZodType>(distribuicao: Payload) {
  return z.discriminatedUnion('tipo', [lancamento('distribuicao', distribuicao), ...OUTROS_TIPOS]);
}

export const esquemaDoLancamentoDoCampo: z.ZodType<LancamentoRecebidoDoCampo> = lancamentos(
  esquemasDoEstoque.distribuicao,
);
export const esquemaDoLancamentoDaVersao1 = lancamentos(distribuicaoDaVersao1);
export const esquemaDoLancamentoDaVersao2 = lancamentos(distribuicaoDaVersao2);

export const TAMANHO_MAXIMO_DO_LOTE_DE_LANCAMENTOS = 50;

export const esquemaDeRegistrarEventos = z.strictObject({
  fazendaId: z.uuid(),
  aparelhoId: idDoAparelhoDoCampo,
  segredoDoAparelho: z.string().min(32).max(128).optional(),
  eventos: z.array(z.unknown()).min(1).max(TAMANHO_MAXIMO_DO_LOTE_DE_LANCAMENTOS),
});

export const esquemaDoEventoRegistrado = z.strictObject({
  posicao: z.number().int().min(0),
  id: z.string().nullable(),
  situacao: z.enum([
    'aceito',
    'em_revisao',
    'aguardando_aprovacao',
    'rejeitado',
    'anulado',
    'recusado',
    'nao_processado',
  ]),
  repeticao: z.enum(['primeira_vez', 'ja_gravado']),
  erro: z.strictObject({ codigo: z.string(), campo: z.string().nullable() }).nullable(),
});

export const esquemaDosEventosRegistrados = z.strictObject({ resultados: z.array(esquemaDoEventoRegistrado) });

export const esquemaDeDecidirLancamento = z.strictObject({
  fazendaId: z.uuid(),
  eventoId: z.uuid(),
  decisao: z.enum(['aprovado', 'rejeitado', 'ajustado']),
  motivo: z.string().trim().min(1).nullable(),
  alocacao: z
    .array(z.strictObject({ pastoId: z.uuid(), cabecas: z.number().int().positive() }))
    .min(1)
    .optional(),
  ajuste: z.strictObject({ payload: z.record(z.string(), z.unknown()) }).optional(),
});

export const esquemaDoLancamentoDecidido = z.strictObject({
  eventoId: z.uuid(),
  situacao: z.enum(['aceito', 'em_revisao', 'aguardando_aprovacao', 'rejeitado', 'anulado']),
});

export type RegistrarEventos = z.infer<typeof esquemaDeRegistrarEventos>;
export type EventoRegistradoNaResposta = z.infer<typeof esquemaDoEventoRegistrado>;
export type EventosRegistrados = z.infer<typeof esquemaDosEventosRegistrados>;
export type DecidirLancamento = z.infer<typeof esquemaDeDecidirLancamento>;
export type LancamentoDecidido = z.infer<typeof esquemaDoLancamentoDecidido>;
