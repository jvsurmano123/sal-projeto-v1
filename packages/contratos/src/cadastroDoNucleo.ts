import { CATEGORIAS_ANIMAIS } from '@central/dominio';
import { z } from 'zod';
import { decimal } from './decimal.ts';

const codigoDoPadrao = z.string().regex(/^[a-z][a-z0-9_]*$/);
const fracaoDoPasto = decimal(4, 10);
const kgDeMateriaSecaPorHectare = decimal(2, 100_000_000);
const ofertaDeForragem = decimal(4, 100);
const numeroNaoNegativo = z.number().min(0);

const valoresDoAjusteDoPasto = z.strictObject({
  producaoPotencial: kgDeMateriaSecaPorHectare.exactOptional(),
  diferimento: kgDeMateriaSecaPorHectare.exactOptional(),
  ofertaDeForragemNasAguas: ofertaDeForragem.exactOptional(),
  ofertaDeForragemNaSeca: ofertaDeForragem.exactOptional(),
});

export const esquemaDeAjustarPasto = z.strictObject({
  chave: z.uuid(),
  fazendaId: z.uuid(),
  pastoId: z.uuid(),
  forrageiraId: codigoDoPadrao,
  fracaoDaAreaEfetiva: fracaoDoPasto,
  justificativa: z.string().trim().min(1),
  valores: valoresDoAjusteDoPasto,
});

export const esquemaDoPastoAjustado = z.strictObject({
  fazendaId: z.uuid(),
  pastoId: z.uuid(),
  forrageiraId: codigoDoPadrao,
  areaEfetivaEmHa: numeroNaoNegativo,
  parametros: z.strictObject({
    producaoPotencial: numeroNaoNegativo,
    diferimento: numeroNaoNegativo,
    densidadeEmKgMsPorCm: numeroNaoNegativo,
    diasDeSafra: z.number().int().min(1),
    alturas: z.union([
      z.literal('sem_altura'),
      z.strictObject({ entradaEmCm: numeroNaoNegativo, saidaEmCm: numeroNaoNegativo }),
    ]),
    ofertaDeForragemNasAguas: numeroNaoNegativo,
    ofertaDeForragemNaSeca: numeroNaoNegativo,
  }),
  suporte: z.strictObject({
    nasAguas: numeroNaoNegativo,
    naSeca: numeroNaoNegativo,
    mediaDoAno: numeroNaoNegativo,
    producaoEfetiva: numeroNaoNegativo,
  }),
});

const motivoDaVedacao = z.enum(['vedacao', 'reforma']);

export const esquemaDeRegistrarVedacao = z.strictObject({
  chave: z.uuid(),
  fazendaId: z.uuid(),
  pastoId: z.uuid(),
  inicio: z.iso.date(),
  fim: z.iso.date(),
  motivo: motivoDaVedacao,
});

export const esquemaDaVedacaoRegistrada = z.strictObject({
  fazendaId: z.uuid(),
  pastoId: z.uuid(),
  inicio: z.iso.date(),
  fim: z.iso.date(),
  motivo: motivoDaVedacao,
  autorId: z.uuid(),
  registradaEm: z.iso.datetime(),
});

const categoriaAnimal = z.enum(CATEGORIAS_ANIMAIS);

export const esquemaDeCorrigirCategoriaDoLote = z.strictObject({
  chave: z.uuid(),
  fazendaId: z.uuid(),
  loteId: z.uuid(),
  categoria: categoriaAnimal,
});

export const esquemaDaCategoriaCorrigida = z.strictObject({
  fazendaId: z.uuid(),
  loteId: z.uuid(),
  categoria: categoriaAnimal,
  revisorId: z.uuid(),
  revisadaEm: z.iso.datetime(),
});

export const esquemaDoPayloadDaMudancaDeCategoria = z.object({
  lote_id: z.uuid(),
  categoria: categoriaAnimal,
});

export type AjustarPasto = z.infer<typeof esquemaDeAjustarPasto>;
export type PastoAjustado = z.infer<typeof esquemaDoPastoAjustado>;
export type RegistrarVedacao = z.infer<typeof esquemaDeRegistrarVedacao>;
export type VedacaoRegistrada = z.infer<typeof esquemaDaVedacaoRegistrada>;
export type CorrigirCategoriaDoLote = z.infer<typeof esquemaDeCorrigirCategoriaDoLote>;
export type CategoriaCorrigida = z.infer<typeof esquemaDaCategoriaCorrigida>;
