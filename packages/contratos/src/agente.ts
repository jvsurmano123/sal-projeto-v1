import { TIPOS_DA_BUSCA_NA_CENTRAL } from '@central/dominio';
import { z } from 'zod';

const LIMITE_DA_BUSCA_DO_AGENTE = 50;
const TAMANHO_MAXIMO_DO_TERMO = 120;

export const esquemaSemEntrada = z.strictObject({});

export type SemEntrada = z.infer<typeof esquemaSemEntrada>;

export const esquemaDeBuscarPeloAgente = z.strictObject({
  termo: z.string().trim().min(1).max(TAMANHO_MAXIMO_DO_TERMO).describe('Parte do nome do que se procura'),
  tipos: z
    .array(z.enum(TIPOS_DA_BUSCA_NA_CENTRAL))
    .min(1)
    .default([...TIPOS_DA_BUSCA_NA_CENTRAL])
    .describe('O que procurar: cliente, fazenda, lote, pasto, entrega ou documento'),
  fazendaId: z.uuid().optional().describe('Só dentro desta fazenda'),
  limite: z.number().int().min(1).max(LIMITE_DA_BUSCA_DO_AGENTE).default(LIMITE_DA_BUSCA_DO_AGENTE),
});

export type BuscarPeloAgente = z.infer<typeof esquemaDeBuscarPeloAgente>;

export const esquemaDaFazendaDoAgente = z
  .object({
    id: z.string().min(1),
    nome: z.string(),
    municipio: z.string().nullable(),
    uf: z.string().nullable(),
    ativa: z.boolean(),
    cliente_id: z.string().min(1),
    cliente: z.object({ nome: z.string() }).nullable(),
  })
  .transform((linha) => ({
    id: linha.id,
    nome: linha.nome,
    municipio: linha.municipio,
    uf: linha.uf,
    ativa: linha.ativa,
    clienteId: linha.cliente_id,
    cliente: linha.cliente?.nome ?? null,
  }));

export type FazendaDoAgente = z.infer<typeof esquemaDaFazendaDoAgente>;

export const esquemaDaChamadaDoAgente = z.strictObject({
  usuarioId: z.uuid(),
  clienteOauthId: z.uuid(),
  sessaoId: z.uuid(),
  ferramenta: z.string().min(1),
  fazendaId: z.uuid().nullable(),
  requisicaoId: z.string().min(1),
  resultado: z.string().min(1),
});

export type ChamadaDoAgente = z.infer<typeof esquemaDaChamadaDoAgente>;
