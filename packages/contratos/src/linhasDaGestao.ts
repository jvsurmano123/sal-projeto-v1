import {
  AREAS_DA_ACAO,
  GRAVIDADES_DO_ALERTA,
  ORIGENS_DA_ACAO,
  PRIORIDADES_DA_ACAO,
  SITUACOES_DA_ACAO,
  SITUACOES_DA_VISITA,
  SITUACOES_DO_ALERTA,
  SITUACOES_DO_CONTRATO,
  SITUACOES_DO_PEDIDO,
  TIPOS_DO_ALERTA,
  TIPOS_DO_PEDIDO,
} from '@central/dominio';
import { z } from 'zod';
import { excecoesDaGestao as excecoes, fazendasDoContrato, perfilDaGestao as perfil } from './gestao.ts';
import { roteiroDaLinha as roteiro } from './roteiroDaVisita.ts';

const versao = z.number().int().min(1);
const instante = z.string().nullable();
const MAIUSCULAS = /[A-Z]/g;

export const esquemaDaLinhaDaAcao = z
  .object({
    id: z.string(),
    fazenda_id: z.string(),
    versao,
    titulo: z.string(),
    detalhe: z.string(),
    area: z.enum(AREAS_DA_ACAO),
    prioridade: z.enum(PRIORIDADES_DA_ACAO),
    origem: z.enum(ORIGENS_DA_ACAO),
    origem_id: z.string().nullable(),
    retiro_id: z.string().nullable(),
    prazo: z.string(),
    responsavel_id: z.string(),
    situacao: z.enum(SITUACOES_DA_ACAO),
    motivo: z.string().nullable(),
    feita_por: z.string().nullable(),
    feita_em: instante,
    validada_por: z.string().nullable(),
    validada_em: instante,
    criada_por: z.string(),
  })
  .transform((linha) => ({
    id: linha.id,
    fazendaId: linha.fazenda_id,
    versao: linha.versao,
    titulo: linha.titulo,
    detalhe: linha.detalhe,
    area: linha.area,
    prioridade: linha.prioridade,
    origem: linha.origem,
    origemId: linha.origem_id,
    retiroId: linha.retiro_id,
    prazo: linha.prazo,
    responsavelId: linha.responsavel_id,
    situacao: linha.situacao,
    motivo: linha.motivo,
    feitaPor: linha.feita_por,
    feitaEm: linha.feita_em,
    validadaPor: linha.validada_por,
    validadaEm: linha.validada_em,
    criadaPor: linha.criada_por,
  }));

export const esquemaDaLinhaDoComentario = z
  .object({
    id: z.string(),
    acao_id: z.string(),
    versao: z.literal(1),
    autor_id: z.string(),
    texto: z.string(),
    criado_em: z.string(),
  })
  .transform((linha) => ({
    id: linha.id,
    acaoId: linha.acao_id,
    versao: linha.versao,
    autorId: linha.autor_id,
    texto: linha.texto,
    criadoEm: linha.criado_em,
  }));

export const esquemaDaLinhaDoAlerta = z
  .object({
    id: z.string(),
    fazenda_id: z.string(),
    versao,
    tipo: z.enum(TIPOS_DO_ALERTA),
    gravidade: z.enum(GRAVIDADES_DO_ALERTA),
    titulo: z.string(),
    detalhe: z.string(),
    aberto_em: z.string(),
    situacao: z.enum(SITUACOES_DO_ALERTA),
    justificativa: z.string().nullable(),
    tratado_por: z.string().nullable(),
    tratado_em: instante,
  })
  .transform((linha) => ({
    id: linha.id,
    fazendaId: linha.fazenda_id,
    versao: linha.versao,
    tipo: linha.tipo,
    gravidade: linha.gravidade,
    titulo: linha.titulo,
    detalhe: linha.detalhe,
    abertoEm: linha.aberto_em,
    situacao: linha.situacao,
    justificativa: linha.justificativa,
    tratadoPor: linha.tratado_por,
    tratadoEm: linha.tratado_em,
  }));

export const esquemaDaLinhaDaVisita = z
  .object({
    id: z.string(),
    fazenda_id: z.string(),
    versao,
    consultor_id: z.string(),
    dia: z.string(),
    hora: z.string(),
    objetivo: z.string(),
    situacao: z.enum(SITUACOES_DA_VISITA),
    roteiro,
    km_inicial: z.number().nullable(),
    km_final: z.number().nullable(),
    checkin_em: instante,
    checkout_em: instante,
    relatorio: z.string(),
    motivo: z.string().nullable(),
    roteiro_versao_id: z.string().nullable().optional(),
  })
  .transform((linha) => ({
    id: linha.id,
    fazendaId: linha.fazenda_id,
    versao: linha.versao,
    consultorId: linha.consultor_id,
    dia: linha.dia,
    hora: linha.hora,
    objetivo: linha.objetivo,
    situacao: linha.situacao,
    roteiro: linha.roteiro,
    kmInicial: linha.km_inicial,
    kmFinal: linha.km_final,
    checkinEm: linha.checkin_em,
    checkoutEm: linha.checkout_em,
    relatorio: linha.relatorio,
    motivo: linha.motivo,
    ...(linha.roteiro_versao_id === undefined ? {} : { roteiroVersaoId: linha.roteiro_versao_id }),
  }));

const VISITA_ILEGIVEL = { id: '', fazenda_id: '', dia: '', hora: '' };

export const esquemaDaVisitaIlegivel = z
  .object({
    id: z.string().catch(''),
    fazenda_id: z.string().catch(''),
    dia: z.string().catch(''),
    hora: z.string().catch(''),
  })
  .catch(VISITA_ILEGIVEL)
  .transform((linha) => ({ id: linha.id, fazendaId: linha.fazenda_id, dia: linha.dia, hora: linha.hora }));

export const esquemaDaLinhaDoPedido = z
  .object({
    id: z.string(),
    fazenda_id: z.string(),
    versao,
    tipo: z.enum(TIPOS_DO_PEDIDO),
    titulo: z.string(),
    detalhe: z.string(),
    solicitante_id: z.string(),
    solicitado_em: z.string(),
    situacao: z.enum(SITUACOES_DO_PEDIDO),
    motivo: z.string().nullable(),
    decidido_por: z.string().nullable(),
    decidido_em: instante,
  })
  .transform((linha) => ({
    id: linha.id,
    fazendaId: linha.fazenda_id,
    versao: linha.versao,
    tipo: linha.tipo,
    titulo: linha.titulo,
    detalhe: linha.detalhe,
    solicitanteId: linha.solicitante_id,
    solicitadoEm: linha.solicitado_em,
    situacao: linha.situacao,
    motivo: linha.motivo,
    decididoPor: linha.decidido_por,
    decididoEm: linha.decidido_em,
  }));

export const esquemaDaLinhaDaEquipe = z
  .object({
    id: z.string(),
    fazenda_id: z.string(),
    usuario_id: z.string(),
    versao,
    perfil,
    retiros: z.array(z.string()),
    excecoes,
    ativo: z.boolean(),
  })
  .transform((linha) => ({
    id: linha.id,
    fazendaId: linha.fazenda_id,
    usuarioId: linha.usuario_id,
    versao: linha.versao,
    perfil: linha.perfil,
    retiros: linha.retiros,
    excecoes: linha.excecoes,
    ativo: linha.ativo,
  }));

export const esquemaDaLinhaDoContrato = z
  .object({
    id: z.string(),
    cliente_id: z.string(),
    versao,
    inicio: z.string(),
    fim: z.string(),
    renovacao: z.enum(['automatica', 'manual']),
    fazendas: fazendasDoContrato,
    situacao: z.enum(SITUACOES_DO_CONTRATO),
  })
  .transform((linha) => ({
    id: linha.id,
    clienteId: linha.cliente_id,
    versao: linha.versao,
    inicio: linha.inicio,
    fim: linha.fim,
    renovacao: linha.renovacao,
    fazendas: linha.fazendas,
    situacao: linha.situacao,
  }));

export function linhaDoRegistro(registro: object): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries<unknown>({ ...registro }).map(([nome, valor]) => [
      nome.replace(MAIUSCULAS, (letra) => `_${letra.toLowerCase()}`),
      valor,
    ]),
  );
}
