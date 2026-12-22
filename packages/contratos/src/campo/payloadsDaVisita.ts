import { z } from 'zod';
import { medidasParaGravar } from '../medidaDoRoteiro.ts';

const TAMANHO_DO_TEXTO = 8000;

const local = z.strictObject({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  precisaoEmMetros: z.number().positive(),
});

const em = z.iso.datetime({ offset: true });
const visitaId = z.uuid();
const fotoRef = z.string().min(1).nullable();
const hora = z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/);

export const esquemasDaVisita = {
  visita_aberta: z.strictObject({
    visitaId,
    objetivo: z.string().trim().min(1),
    hora,
    local,
    em,
    kmInicial: z.number().nonnegative().optional(),
    roteiroVersaoId: z.uuid().optional(),
  }),
  roteiro_item: z.strictObject({
    visitaId,
    itemId: z.string().min(1),
    situacao: z.enum(['ok', 'atencao', 'problema']),
    fotoRef,
    em,
    medidas: medidasParaGravar.optional(),
    observacao: z.string().max(TAMANHO_DO_TEXTO).optional(),
    quantidadeDeFotos: z.number().int().min(0).optional(),
    fotosDescartadas: z.number().int().min(0).optional(),
  }),
  observacao: z.strictObject({ visitaId, texto: z.string().trim().min(1), em }),
  odometro_inicial: z.strictObject({ visitaId, km: z.number().nonnegative(), fotoRef, em }),
  odometro_final: z.strictObject({ visitaId, km: z.number().nonnegative(), fotoRef, em }),
  visita_encerrada: z.strictObject({
    visitaId,
    local,
    em,
    tempoNaFazendaMinutos: z.number().int().nonnegative().nullable(),
  }),
  acao_gerada: z.strictObject({
    acaoId: z.uuid(),
    visitaId,
    itemId: z.string().min(1),
    titulo: z.string().trim().min(1),
    detalhe: z.string().nullable(),
    area: z.enum(['nutricao', 'pastagem', 'rebanho', 'sanitario', 'gestao']),
    prioridade: z.enum(['baixa', 'media', 'alta']),
    prazo: z.iso.date(),
    responsavelId: z.uuid(),
    em,
  }),
  acao_validada: z.strictObject({ acaoId: z.uuid(), visitaId: visitaId.nullable(), em }),
  acao_reaberta: z.strictObject({
    acaoId: z.uuid(),
    visitaId: visitaId.nullable(),
    motivo: z.string().trim().min(1).max(TAMANHO_DO_TEXTO),
    em,
  }),
} as const;
