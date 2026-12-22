import type { PacoteDoCampo } from '@central/dominio';
import { z } from 'zod';
import { esquemasDaRotinaNoPacote } from './pacoteDaRotina.ts';
import { esquemaDoPacoteDoConsultor } from './pacoteDoConsultor.ts';

const numeroOuNulo = z.number().nullable();
const textoOuNulo = z.string().nullable();
const sexo = z.enum(['macho', 'femea']);

const linha = z.object({
  id: z.string(),
  categoriaId: z.string(),
  sexo,
  era: z.string(),
  racaId: textoOuNulo,
  racaFazendaId: textoOuNulo,
  cabecas: z.number(),
  pesoMedioKg: numeroOuNulo,
  pesoDia: textoOuNulo,
  pesoEstimado: z.boolean(),
});

const cadastro = {
  retiros: z.array(z.object({ id: z.string(), nome: z.string() })),
  pastos: z.array(z.object({ id: z.string(), nome: z.string(), retiroId: z.string(), areaHa: numeroOuNulo })),
  currais: z
    .array(
      z.object({
        id: z.string(),
        nome: z.string(),
        retiroId: z.string(),
        sistemaDeTerminacaoId: textoOuNulo,
      }),
    )
    .default([]),
  sistemasDeTerminacao: z.array(z.object({ id: z.string(), nome: z.string() })).default([]),
  capatazes: z.array(z.object({ usuarioId: z.string(), retiros: z.array(z.string()) })).default([]),
  vedacoes: z.array(
    z.object({
      pastoId: z.string(),
      inicio: z.string(),
      fim: z.string(),
      motivo: z.string(),
      realizadoEm: textoOuNulo.default(null),
    }),
  ),
  vedacoesPlanejadas: z
    .array(z.object({ id: z.string(), pastoId: z.string(), inicio: z.string(), fim: z.string(), motivo: z.string() }))
    .default([]),
  cochos: z.array(
    z.object({ id: z.string(), nome: z.string(), pastoId: z.string(), principal: z.boolean().default(false) }),
  ),
  cochosDosLotes: z.array(
    z.object({ loteId: z.string(), cochoId: z.string(), suplementoId: z.string(), categorias: z.array(z.string()) }),
  ),
  categorias: z.array(
    z.object({
      id: z.string(),
      codigo: z.string(),
      nome: z.string(),
      sexo: sexo.nullable(),
      idadeMinima: numeroOuNulo,
      idadeMaxima: numeroOuNulo,
      ordem: z.number(),
    }),
  ),
  racas: z.array(z.object({ id: z.string(), nome: z.string(), daFazenda: z.boolean() })),
  causasDeMorte: z.array(
    z.object({ id: z.string(), nome: z.string(), grupo: z.string(), exigeDescricao: z.boolean() }),
  ),
  lotes: z.array(
    z.object({
      id: z.string(),
      codigo: textoOuNulo,
      nome: z.string(),
      pastoId: textoOuNulo,
      ativo: z.boolean(),
      composicao: z.array(linha),
    }),
  ),
};

const estoque = {
  suplementos: z.array(
    z.object({
      id: z.string(),
      nome: z.string(),
      tipo: z.string(),
      pesoDoSacoKg: numeroOuNulo,
      sacos: numeroOuNulo,
    }),
  ),
  formulas: z.array(
    z.object({
      id: z.string(),
      suplementoId: z.string(),
      numero: z.number(),
      vigenteDesde: z.string(),
      motivo: z.string(),
      ingredientes: z.array(z.object({ insumoId: z.string(), inclusao: z.number() })),
    }),
  ),
  pan: z.array(
    z.object({
      categoriaId: z.string(),
      mes: z.number(),
      suplementoId: textoOuNulo,
      semSuplementacao: z.boolean(),
      gCabDia: numeroOuNulo,
    }),
  ),
  insumos: z.array(z.object({ id: z.string(), nome: z.string(), tipo: z.string(), quilos: z.number() })),
  embalagens: z.array(z.object({ id: z.string(), insumoId: z.string(), nome: z.string(), quilos: z.number() })),
  camadas: z.array(
    z.object({
      id: z.string(),
      suplementoId: z.string(),
      formulaVersaoId: z.string(),
      batidaEventoId: z.string(),
      produzidaEm: z.string(),
      sacosProduzidos: z.number(),
      sacosRestantes: z.number(),
    }),
  ),
};

const esquemaBase = z.object({
  fazendaId: z.string(),
  nome: z.string(),
  fuso: z.string(),
  geradoEm: z.iso.datetime({ offset: true }),
  sequencia: z.number(),
  versoes: z.record(z.string(), z.number()),
  ...cadastro,
  ...estoque,
  ...esquemasDaRotinaNoPacote,
  consultor: esquemaDoPacoteDoConsultor.optional(),
  pessoas: z.array(z.object({ usuarioId: z.string(), nome: z.string() })).default([]),
});

export const esquemaDoPacoteDoCampo: z.ZodType<PacoteDoCampo, z.input<typeof esquemaBase>> = esquemaBase;
