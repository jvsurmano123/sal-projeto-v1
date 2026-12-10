import { z } from 'zod';

const numeroNaoNegativo = z.number().min(0);
const diaDaFazenda = z.iso.date();
const diaDoFato = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const usoDoMesDaArea = z.enum(['pastejo', 'lavoura', 'livre']);
const motivoDaVedacaoPlanejada = z.enum(['vedacao', 'reforma']);

export const esquemaDeGuardarAreaIntegrada = z.strictObject({
  chave: z.uuid(),
  fazendaId: z.uuid(),
  nome: z.string().trim().min(1),
  origem: z.string().trim().min(1),
  tipo: z.string().trim().min(1),
  areaHa: z.number().positive(),
  kgMsPorHa: numeroNaoNegativo,
  meses: z.array(usoDoMesDaArea).length(12),
});

export const esquemaDaAreaIntegradaGravada = z.strictObject({
  id: z.uuid(),
  fazendaId: z.uuid(),
  nome: z.string().min(1),
  origem: z.string().min(1),
  tipo: z.string().min(1),
  areaHa: z.number().positive(),
  kgMsPorHa: numeroNaoNegativo,
  meses: z.array(usoDoMesDaArea),
  gravadaEm: z.iso.datetime(),
});

export const esquemaDeRegistrarChuva = z.strictObject({
  chave: z.uuid(),
  fazendaId: z.uuid(),
  dia: diaDoFato,
  leituras: z.array(z.strictObject({ pluviometroId: z.uuid(), milimetros: numeroNaoNegativo })).min(1),
});

export const esquemaDaChuvaRegistrada = z.strictObject({
  fazendaId: z.uuid(),
  dia: diaDoFato,
  registradaEm: z.iso.datetime(),
});

export const esquemaDeGuardarVedacaoPlanejada = z.strictObject({
  chave: z.uuid(),
  fazendaId: z.uuid(),
  pastoId: z.uuid(),
  inicio: diaDaFazenda,
  fim: diaDaFazenda,
  motivo: motivoDaVedacaoPlanejada,
});

export const esquemaDaVedacaoPlanejadaGravada = z.strictObject({
  fazendaId: z.uuid(),
  pastoId: z.uuid(),
  inicio: diaDaFazenda,
  fim: diaDaFazenda,
  motivo: motivoDaVedacaoPlanejada,
  gravadaEm: z.iso.datetime(),
});

export type GuardarAreaIntegrada = z.infer<typeof esquemaDeGuardarAreaIntegrada>;
export type AreaIntegradaGravada = z.infer<typeof esquemaDaAreaIntegradaGravada>;
export type RegistrarChuva = z.infer<typeof esquemaDeRegistrarChuva>;
export type ChuvaRegistrada = z.infer<typeof esquemaDaChuvaRegistrada>;
export type GuardarVedacaoPlanejada = z.infer<typeof esquemaDeGuardarVedacaoPlanejada>;
export type VedacaoPlanejadaGravada = z.infer<typeof esquemaDaVedacaoPlanejadaGravada>;
