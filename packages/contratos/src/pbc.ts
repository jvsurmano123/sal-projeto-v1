import { z } from 'zod';

const textoCurto = z.string().trim().min(1).max(200);
const textoLivre = z.string().max(400);
const visibilidadeDaNotaDoPbc = z.enum(['publica', 'privada']);

export const esquemaDeRegistrarNotaDoPbc = z.strictObject({
  chave: z.uuid(),
  fazendaId: z.uuid(),
  indicador: z.string().trim().max(120).nullable(),
  texto: z.string().trim().min(1).max(2000),
  visibilidade: visibilidadeDaNotaDoPbc,
});

export const esquemaDaNotaDoPbcRegistrada = z.strictObject({
  id: z.uuid(),
  fazendaId: z.uuid(),
  indicador: z.string().min(1).nullable(),
  texto: z.string().min(1),
  visibilidade: visibilidadeDaNotaDoPbc,
  autor: z.string().min(1),
  registradaEm: z.iso.datetime(),
});

const esquemaDoNumeroDoPbcEmPdf = z.strictObject({
  rotulo: textoCurto,
  valor: textoCurto,
  unidade: textoCurto.nullable(),
  detalhe: textoLivre.nullable(),
  emReais: z.enum(['sim', 'nao']),
});

export const esquemaDoPbcParaPdf = z.strictObject({
  periodo: textoCurto,
  indiceDeExecucao: z.strictObject({ valor: z.number().min(0).max(100), palavra: textoCurto, composicao: textoLivre }),
  antesEDepois: z.strictObject({
    linhaDeBase: textoCurto,
    itens: z
      .array(
        z.strictObject({
          rotulo: textoCurto,
          antes: textoCurto,
          agora: textoCurto,
          unidade: z.string().max(40),
          variacao: z.string().max(40),
        }),
      )
      .max(12),
  }),
  blocos: z.array(z.strictObject({ titulo: textoCurto, numeros: z.array(esquemaDoNumeroDoPbcEmPdf).max(12) })).max(8),
});

export const esquemaDoPedidoDoPbcEmPdf = z.strictObject({
  fazendaId: z.uuid(),
  visao: z.enum(['equipe', 'cliente']),
  pbc: esquemaDoPbcParaPdf.optional(),
});

export const esquemaDoPbcEmPdf = z.strictObject({
  nome: z.string().min(1),
  pdfEmBase64: z.string().min(1),
});

export type RegistrarNotaDoPbc = z.infer<typeof esquemaDeRegistrarNotaDoPbc>;
export type NotaDoPbcRegistrada = z.infer<typeof esquemaDaNotaDoPbcRegistrada>;
export type PbcParaPdf = z.infer<typeof esquemaDoPbcParaPdf>;
export type PedidoDoPbcEmPdf = z.infer<typeof esquemaDoPedidoDoPbcEmPdf>;
export type PbcEmPdf = z.infer<typeof esquemaDoPbcEmPdf>;
