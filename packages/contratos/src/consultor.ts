import { CATEGORIAS_DA_DESPESA, FUSOS_DO_BRASIL, SITUACOES_DA_DESPESA, TIPOS_DE_PESSOA } from '@central/dominio';
import { z } from 'zod';
import { decimal } from './decimal.ts';

const TAMANHO_DO_NOME = 160;
const TAMANHO_DO_TEXTO = 2000;
const TAMANHO_DA_REFERENCIA = 500;
const FAZENDAS_POR_CLIENTE = 50;
const CABECAS_POR_LOTE = 100_000;
const SOCIOS_POR_CLIENTE = 50;
const LINHAS_DA_COMPOSICAO = 20;

const nome = z.string().trim().min(1).max(TAMANHO_DO_NOME);
const texto = z.string().max(TAMANHO_DO_TEXTO);
const quilometros = decimal(1, 100_000).nullable();
const reais = decimal(2, 1_000_000).nullable();

function pedidoCom<C extends z.ZodType>(comando: C) {
  return z.strictObject({ chave: z.uuid(), id: z.uuid(), comando });
}

const camposDaDespesa = z.strictObject({
  id: z.uuid(),
  dia: z.iso.date(),
  categoria: z.enum(CATEGORIAS_DA_DESPESA),
  km: quilometros,
  valor: reais,
  detalhe: texto,
  fotoRef: z.string().min(1).max(TAMANHO_DA_REFERENCIA).nullable(),
  visitaId: z.uuid().nullable(),
});

export const esquemaDoPedidoDaDespesa = pedidoCom(
  z.discriminatedUnion('tipo', [
    z.strictObject({ tipo: z.literal('lancar'), despesa: camposDaDespesa }),
    z.strictObject({ tipo: z.literal('corrigir'), despesa: camposDaDespesa }),
    z.strictObject({ tipo: z.literal('anular'), motivo: texto }),
  ]),
);

export const esquemaDoPedidoDoClienteNovo = pedidoCom(
  z.strictObject({
    tipo: z.literal('cadastrar'),
    cliente: z.strictObject({
      id: z.uuid(),
      nome,
      tipoPessoa: z.enum(TIPOS_DE_PESSOA),
      documento: z.string().max(32),
      fazendas: z
        .array(z.strictObject({ fazendaId: z.uuid(), nome, fuso: z.enum(FUSOS_DO_BRASIL) }))
        .max(FAZENDAS_POR_CLIENTE),
      socios: z.array(nome).max(SOCIOS_POR_CLIENTE).default([]),
    }),
  }),
);

export const esquemaDoPedidoDaImplantacao = pedidoCom(
  z.discriminatedUnion('tipo', [
    z.strictObject({
      tipo: z.literal('criar_retiro'),
      retiro: z.strictObject({ id: z.uuid(), fazendaId: z.uuid(), nome }),
    }),
    z.strictObject({
      tipo: z.literal('criar_lote'),
      lote: z.strictObject({
        id: z.uuid(),
        fazendaId: z.uuid(),
        nome,
        pastoId: z.uuid(),
        categoriaId: z.uuid(),
        cabecas: z.number().int().min(1).max(CABECAS_POR_LOTE),
        composicao: z
          .array(
            z.strictObject({
              categoriaId: z.uuid(),
              cabecas: z.number().int().min(1).max(CABECAS_POR_LOTE),
              era: z.iso.date().nullable(),
              eraEstimada: z.boolean(),
              racaId: z.uuid().nullable(),
            }),
          )
          .min(1)
          .max(LINHAS_DA_COMPOSICAO)
          .optional(),
      }),
    }),
  ]),
);

export const esquemaDoPedidoDeAbrirFazenda = z.strictObject({ chave: z.uuid(), fazendaId: z.uuid() });

export type PedidoDeAbrirFazenda = z.infer<typeof esquemaDoPedidoDeAbrirFazenda>;

export const esquemaDaFazendaAberta = z.strictObject({
  fazendaId: z.uuid(),
  abertaEm: z.string(),
  abertaPor: z.uuid(),
});

export type FazendaAberta = z.infer<typeof esquemaDaFazendaAberta>;

export const esquemaDaLinhaDaDespesa = z
  .object({
    id: z.string(),
    consultor_id: z.string(),
    versao: z.number().int().min(1),
    dia: z.string(),
    categoria: z.enum(CATEGORIAS_DA_DESPESA),
    km: z.number().nullable(),
    valor: z.number().nullable(),
    detalhe: z.string(),
    foto_ref: z.string().nullable(),
    visita_id: z.string().nullable(),
    situacao: z.enum(SITUACOES_DA_DESPESA),
    motivo: z.string().nullable(),
  })
  .transform((linha) => ({
    id: linha.id,
    consultorId: linha.consultor_id,
    versao: linha.versao,
    dia: linha.dia,
    categoria: linha.categoria,
    km: linha.km,
    valor: linha.valor,
    detalhe: linha.detalhe,
    fotoRef: linha.foto_ref,
    visitaId: linha.visita_id,
    situacao: linha.situacao,
    motivo: linha.motivo,
  }));
