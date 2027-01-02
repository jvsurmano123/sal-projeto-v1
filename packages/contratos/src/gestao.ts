import {
  AREAS_DA_ACAO,
  FREQUENCIAS_DE_VISITA,
  ORIGENS_DA_ACAO,
  PERMISSOES_DA_FAZENDA,
  PRIORIDADES_DA_ACAO,
  TIPOS_DO_PEDIDO,
  type ExcecaoDePermissao,
} from '@central/dominio';
import { z } from 'zod';
import { decimal } from './decimal.ts';
import { respostasNoComputador, roteiroDoAgendamento, roteiroParaSalvar } from './roteiroDaVisita.ts';

const TAMANHO_DO_TITULO = 160;
const TAMANHO_DO_TEXTO = 8000;
const FAZENDAS_POR_CONTRATO = 200;

const dia = z.iso.date();
const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const titulo = z.string().trim().min(1).max(TAMANHO_DO_TITULO);
const texto = z.string().max(TAMANHO_DO_TEXTO);
const quilometros = decimal(1, 10_000_000);
const reais = decimal(2, 100_000_000);
export const perfilDaGestao = z.enum(['admin', 'gerente', 'capataz', 'vaqueiro', 'suplementador', 'leitura']);
export const excecaoDaGestao = z.strictObject({
  permissao: z.enum(PERMISSOES_DA_FAZENDA),
  estado: z.enum(['liga', 'desliga']),
});
export const excecoesDaGestao = z.array(excecaoDaGestao);

export function excecoesDaLinha(valor: unknown): ReadonlyArray<ExcecaoDePermissao> {
  if (!Array.isArray(valor)) return [];
  return valor.flatMap((item) => {
    const lido = excecaoDaGestao.safeParse(item);
    return lido.success ? [lido.data] : [];
  });
}
export const fazendasDoContrato = z
  .array(z.strictObject({ fazendaId: z.uuid(), frequencia: z.enum(FREQUENCIAS_DE_VISITA) }))
  .max(FAZENDAS_POR_CONTRATO);

function pedidoCom<C extends z.ZodType>(comando: C) {
  return z.strictObject({ chave: z.uuid(), id: z.uuid(), comando });
}

const camposDaAcao = {
  id: z.uuid(),
  fazendaId: z.uuid(),
  titulo,
  detalhe: texto,
  area: z.enum(AREAS_DA_ACAO),
  prioridade: z.enum(PRIORIDADES_DA_ACAO),
  origem: z.enum(ORIGENS_DA_ACAO),
  origemId: z.uuid().nullable(),
  retiroId: z.uuid().nullable().default(null),
  prazo: dia,
  responsavelId: z.uuid(),
};

export const esquemaDoPedidoDaAcao = pedidoCom(
  z.discriminatedUnion('tipo', [
    z.strictObject({ tipo: z.literal('criar'), acao: z.strictObject(camposDaAcao) }),
    z.strictObject({ tipo: z.literal('marcar_feita') }),
    z.strictObject({ tipo: z.literal('validar') }),
    z.strictObject({ tipo: z.literal('reabrir'), motivo: texto }),
    z.strictObject({ tipo: z.literal('cancelar'), motivo: texto }),
  ]),
);

export const esquemaDoPedidoDoComentario = pedidoCom(
  z.strictObject({
    tipo: z.literal('criar'),
    comentario: z.strictObject({
      id: z.uuid(),
      acaoId: z.uuid(),
      texto: z.string().trim().min(1).max(TAMANHO_DO_TEXTO),
    }),
  }),
);

export const esquemaDoPedidoDoAlerta = pedidoCom(z.strictObject({ tipo: z.literal('tratar'), justificativa: texto }));

const camposDaVisita = {
  id: z.uuid(),
  fazendaId: z.uuid(),
  dia,
  hora,
  objetivo: titulo,
  roteiro: roteiroDoAgendamento,
};

export const esquemaDoPedidoDaVisita = pedidoCom(
  z.discriminatedUnion('tipo', [
    z.strictObject({ tipo: z.literal('agendar'), visita: z.strictObject(camposDaVisita) }),
    z.strictObject({ tipo: z.literal('remarcar'), dia, hora }),
    z.strictObject({ tipo: z.literal('cancelar'), motivo: texto }),
    z.strictObject({ tipo: z.literal('fazer_checkin'), kmInicial: quilometros, roteiroVersaoId: z.uuid().optional() }),
    z.strictObject({ tipo: z.literal('salvar_roteiro'), roteiro: roteiroParaSalvar }),
    z.strictObject({ tipo: z.literal('responder_itens'), respostas: respostasNoComputador }),
    z.strictObject({ tipo: z.literal('fazer_checkout'), kmFinal: quilometros }),
    z.strictObject({ tipo: z.literal('salvar_relatorio'), relatorio: texto }),
  ]),
);

const camposDoPedido = { id: z.uuid(), fazendaId: z.uuid(), tipo: z.enum(TIPOS_DO_PEDIDO), titulo, detalhe: texto };

export const esquemaDoPedidoDeAprovacao = pedidoCom(
  z.discriminatedUnion('tipo', [
    z.strictObject({ tipo: z.literal('pedir'), pedido: z.strictObject(camposDoPedido) }),
    z.strictObject({ tipo: z.literal('aprovar') }),
    z.strictObject({ tipo: z.literal('rejeitar'), motivo: texto }),
  ]),
);

export const esquemaDoPedidoDaEquipe = pedidoCom(
  z.discriminatedUnion('tipo', [
    z.strictObject({
      tipo: z.literal('ajustar'),
      perfil: perfilDaGestao,
      retiros: z.array(z.uuid()),
      excecoes: excecoesDaGestao,
    }),
    z.strictObject({ tipo: z.literal('desativar') }),
    z.strictObject({ tipo: z.literal('reativar') }),
  ]),
);

const camposDoContrato = {
  id: z.uuid(),
  clienteId: z.uuid(),
  inicio: dia,
  fim: dia,
  renovacao: z.enum(['automatica', 'manual']),
  fazendas: fazendasDoContrato,
  mensalidade: reais.optional(),
};

export const esquemaDoPedidoDoContrato = pedidoCom(
  z.discriminatedUnion('tipo', [
    z.strictObject({ tipo: z.literal('criar'), contrato: z.strictObject(camposDoContrato) }),
    z.strictObject({ tipo: z.literal('editar'), contrato: z.strictObject(camposDoContrato) }),
    z.strictObject({ tipo: z.literal('renovar'), fim: dia, mensalidade: reais.optional() }),
    z.strictObject({ tipo: z.literal('reajustar'), mensalidade: reais, vigenteDesde: dia }),
    z.strictObject({ tipo: z.literal('encerrar') }),
  ]),
);

export const esquemaDoRegistroGravado = z.strictObject({ id: z.uuid(), versao: z.number().int().min(1) });
