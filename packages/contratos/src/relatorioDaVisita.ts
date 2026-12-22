import {
  BYTES_DA_FOTO_NO_RELATORIO,
  LADO_DA_FOTO_NO_RELATORIO,
  LADO_MINIMO_DA_FOTO_NO_RELATORIO,
  type RelatorioDaVisita,
} from '@central/dominio';
import { z } from 'zod';

const TAMANHO_DO_RESUMO = 8000;
const FOTOS_POR_PEDIDO = 200;
const CARACTERES_POR_GRUPO = 4;
const BYTES_POR_GRUPO = 3;

export const TAMANHO_DA_FOTO_DO_RELATORIO_EM_BASE64 =
  Math.ceil(BYTES_DA_FOTO_NO_RELATORIO / BYTES_POR_GRUPO) * CARACTERES_POR_GRUPO;

const resumo = z.string().max(TAMANHO_DO_RESUMO);
const escolha = z.strictObject({ fotoId: z.uuid(), vai: z.boolean() });

export const esquemaDoPedidoDoRelatorioDaVisita = z.strictObject({
  chave: z.uuid(),
  id: z.uuid(),
  comando: z.discriminatedUnion('tipo', [
    z.strictObject({ tipo: z.literal('salvar_resumo'), resumo, lido: resumo.nullable() }),
    z.strictObject({
      tipo: z.literal('escolher_fotos'),
      escolhas: z.array(escolha).min(1).max(FOTOS_POR_PEDIDO),
    }),
  ]),
});

export const esquemaDaLinhaDoRelatorioDaVisita = z
  .object({
    visita_id: z.string(),
    fazenda_id: z.string(),
    versao: z.number().int().min(1),
    resumo: z.string().nullable(),
    fotos: z.array(z.object({ fotoId: z.string(), vai: z.boolean() })),
    atualizado_por: z.string(),
    atualizado_em: z.string(),
  })
  .transform((linha): RelatorioDaVisita => ({
    id: linha.visita_id,
    fazendaId: linha.fazenda_id,
    versao: linha.versao,
    resumo: linha.resumo,
    fotos: linha.fotos,
    atualizadoPor: linha.atualizado_por,
    atualizadoEm: linha.atualizado_em,
  }));

export function linhaDoRelatorioDaVisita(relatorio: RelatorioDaVisita): Record<string, unknown> {
  return {
    visita_id: relatorio.id,
    fazenda_id: relatorio.fazendaId,
    versao: relatorio.versao,
    resumo: relatorio.resumo,
    fotos: relatorio.fotos,
    atualizado_por: relatorio.atualizadoPor,
    atualizado_em: relatorio.atualizadoEm,
  };
}

export const esquemaDoRelatorioCongelado = z.object({
  dia: z.string(),
  consultor: z.string(),
  resumo: z.string(),
  combinamos: z.array(z.object({ id: z.string(), titulo: z.string(), responsavel: z.string(), prazo: z.string() })),
  marca: z.string(),
  marcaDaEdicao: z.string(),
});

export const esquemaDaEntregaDaVisita = z.object({
  entregaId: z.string(),
  visitaId: z.string(),
  versao: z.number().int().min(1),
  entregueEm: z.string(),
  caminho: z.string(),
  relatorio: esquemaDoRelatorioCongelado.nullable().catch(null),
});

const lado = z.number().int().positive().max(LADO_DA_FOTO_NO_RELATORIO);

export const esquemaDeGuardarFotoDoRelatorio = z
  .strictObject({
    fazendaId: z.uuid(),
    visitaId: z.uuid(),
    fotoId: z.uuid(),
    largura: lado,
    altura: lado,
    jpegBase64: z.base64().min(1).max(TAMANHO_DA_FOTO_DO_RELATORIO_EM_BASE64),
  })
  .refine(({ largura, altura }) => Math.max(largura, altura) >= LADO_MINIMO_DA_FOTO_NO_RELATORIO, {
    path: ['largura'],
    message: 'o lado maior da foto é menor que o mínimo do relatório',
  });

export const esquemaDaFotoDoRelatorioGuardada = z.strictObject({
  caminho: z.string().min(1),
  repeticao: z.enum(['primeira_vez', 'ja_guardada']),
});

export type PedidoDoRelatorioDaVisita = z.infer<typeof esquemaDoPedidoDoRelatorioDaVisita>;
export type GuardarFotoDoRelatorio = z.infer<typeof esquemaDeGuardarFotoDoRelatorio>;
export type FotoDoRelatorioGuardada = z.infer<typeof esquemaDaFotoDoRelatorioGuardada>;
