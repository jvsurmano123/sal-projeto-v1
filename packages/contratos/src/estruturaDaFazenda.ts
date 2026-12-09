import { z } from 'zod';

const NOME = z.string().trim().min(1).max(160);
const MODO = z.enum(['criar', 'editar']);
const LISTA_DE_CAPATAZES = 50;

export const esquemaDoPedidoDaEstrutura = z.strictObject({
  chave: z.uuid(),
  id: z.uuid(),
  comando: z.discriminatedUnion('tipo', [
    z.strictObject({
      tipo: z.literal('salvar_sistema_de_terminacao'),
      fazendaId: z.uuid(),
      nome: NOME,
      modo: MODO,
    }),
    z.strictObject({ tipo: z.literal('inativar_sistema_de_terminacao'), fazendaId: z.uuid() }),
    z.strictObject({
      tipo: z.literal('salvar_curral'),
      fazendaId: z.uuid(),
      retiroId: z.uuid(),
      sistemaDeTerminacaoId: z.uuid().nullable(),
      nome: NOME,
      modo: MODO,
    }),
    z.strictObject({ tipo: z.literal('inativar_curral'), fazendaId: z.uuid() }),
    z.strictObject({
      tipo: z.literal('salvar_cocho'),
      fazendaId: z.uuid(),
      pastoId: z.uuid(),
      nome: NOME,
      principal: z.boolean(),
      modo: MODO,
    }),
    z.strictObject({ tipo: z.literal('inativar_cocho'), fazendaId: z.uuid() }),
    z.strictObject({
      tipo: z.literal('salvar_pluviometro'),
      fazendaId: z.uuid(),
      retiroId: z.uuid(),
      nome: NOME,
      modo: MODO,
    }),
    z.strictObject({ tipo: z.literal('inativar_pluviometro'), fazendaId: z.uuid() }),
  ]),
});

export type PedidoDaEstrutura = z.infer<typeof esquemaDoPedidoDaEstrutura>;

export const esquemaDoItemDaEstruturaGravado = z.strictObject({ id: z.uuid() });

export type ItemDaEstruturaGravado = z.infer<typeof esquemaDoItemDaEstruturaGravado>;

export const esquemaDoPedidoDeCapatazes = z.strictObject({
  chave: z.uuid(),
  id: z.uuid(),
  comando: z.strictObject({
    fazendaId: z.uuid(),
    usuarioIds: z.array(z.uuid()).max(LISTA_DE_CAPATAZES),
  }),
});

export type PedidoDeCapatazes = z.infer<typeof esquemaDoPedidoDeCapatazes>;

export const esquemaDoCapatazesGravados = z.strictObject({ id: z.uuid(), usuarioIds: z.array(z.uuid()) });

export type CapatazesGravados = z.infer<typeof esquemaDoCapatazesGravados>;
