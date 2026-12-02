import { z } from 'zod';

const MESES_NA_CURVA = 12;
const MAXIMO_DE_CABECAS = 2_147_483_647;
const TOLERANCIA_DAS_CASAS_DECIMAIS = 1e-6;

function decimal(casas: number, limite: number) {
  const escala = 10 ** casas;
  return z
    .number()
    .min(0)
    .lt(limite)
    .refine((valor) => Math.abs(Math.round(valor * escala) - valor * escala) < TOLERANCIA_DAS_CASAS_DECIMAIS, {
      message: `até ${String(casas)} casas decimais`,
    });
}

const fracao = decimal(4, 100);
const mesDoAno = z.number().int().min(1).max(MESES_NA_CURVA);

export const esquemaDoPadraoDeManejoInformado = z.strictObject({
  parametros: z.strictObject({
    ofertaDeForragemNasAguas: fracao,
    ofertaDeForragemNaSeca: fracao,
    consumoDoPesoVivo: fracao,
    faixasDeLotacao: z.strictObject({ limiteDoVerde: decimal(2, 1000), limiteDoAmarelo: decimal(2, 1000) }),
    mesDeInicioDasAguas: mesDoAno,
    materiaSecaDaSilagem: fracao,
    toneladasDeSilagemPorHectare: decimal(2, 1_000_000),
  }),
  tamanhoMaximoDeLote: z.strictObject({
    bezerros: z.number().int().min(0).max(MAXIMO_DE_CABECAS),
    garrotes: z.number().int().min(0).max(MAXIMO_DE_CABECAS),
    engorda: z.number().int().min(0).max(MAXIMO_DE_CABECAS),
    bezerras: z.number().int().min(0).max(MAXIMO_DE_CABECAS),
    novilhas_vacas: z.number().int().min(0).max(MAXIMO_DE_CABECAS),
  }),
  curvasDeGanho: z.array(
    z.strictObject({
      grupo: z.string().regex(/^[A-Z]+$/),
      curva: z.strictObject({
        ganhoAnualPorCabeca: decimal(2, 10_000),
        pesoDeSaidaEmQuilos: decimal(2, 1_000_000),
        distribuicaoMensal: z.array(decimal(4, 10)).length(MESES_NA_CURVA),
      }),
    }),
  ),
});

export const esquemaDeEditarPadrao = z.strictObject({ padrao: esquemaDoPadraoDeManejoInformado });

export const esquemaDePublicarPadrao = z.strictObject({ fuso: z.string().min(1) });

const valorAjustado = decimal(4, 100_000_000);

export const esquemaDeAjustarPadraoDaFazenda = z.strictObject({
  fazendaId: z.uuid(),
  ajuste: z.strictObject({
    justificativa: z.string().trim().min(1),
    valores: z.strictObject({
      ofertaDeForragemNasAguas: valorAjustado.exactOptional(),
      ofertaDeForragemNaSeca: valorAjustado.exactOptional(),
      consumoDoPesoVivo: valorAjustado.exactOptional(),
      mesDeInicioDasAguas: mesDoAno.exactOptional(),
    }),
  }),
});

export const esquemaDoRascunhoDoPadrao = z.strictObject({
  versaoVigente: z.number().int().min(1).nullable(),
  baseadoNa: z.number().int().min(1).nullable(),
  padrao: esquemaDoPadraoDeManejoInformado,
});

export const esquemaDaVersaoPublicadaDoPadrao = z.strictObject({
  versao: z.number().int().min(1),
  vigenteDesde: z.iso.date(),
});

export const esquemaDoAjusteDaFazendaRegistrado = z.strictObject({
  fazendaId: z.uuid(),
  justificativa: z.string().min(1),
  valores: esquemaDeAjustarPadraoDaFazenda.shape.ajuste.shape.valores,
  autorId: z.uuid(),
  registradoEm: z.iso.datetime(),
});

export type EditarPadrao = z.infer<typeof esquemaDeEditarPadrao>;
export type PublicarPadrao = z.infer<typeof esquemaDePublicarPadrao>;
export type AjustarPadraoDaFazenda = z.infer<typeof esquemaDeAjustarPadraoDaFazenda>;
export type RascunhoDoPadrao = z.infer<typeof esquemaDoRascunhoDoPadrao>;
export type VersaoPublicadaDoPadrao = z.infer<typeof esquemaDaVersaoPublicadaDoPadrao>;
export type AjusteDaFazendaRegistradoNaResposta = z.infer<typeof esquemaDoAjusteDaFazendaRegistrado>;
