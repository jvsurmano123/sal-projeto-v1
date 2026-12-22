import { z } from 'zod';

const textoOuNulo = z.string().nullable();

const acao = z.object({
  id: z.string(),
  retiroId: z.string().nullable().optional(),
  titulo: z.string(),
  detalhe: textoOuNulo,
  area: z.string(),
  prioridade: z.enum(['alta', 'media', 'baixa']),
  prazo: z.string(),
  responsavelId: z.string(),
  origem: z.string(),
  situacao: z.enum(['aberta', 'feita']),
  feitaEm: textoOuNulo,
  validadaEm: textoOuNulo.optional(),
  motivo: textoOuNulo.optional(),
});

export const esquemaDaAcaoDoPacote = acao;

const evento = z.object({
  id: z.string(),
  tipo: z.string(),
  diaFato: z.string(),
  registradoEm: z.string(),
  sincronizadoEm: z.iso.datetime({ offset: true }).optional(),
  autorId: z.string(),
  situacao: z.enum(['aceito', 'em_revisao', 'aguardando_aprovacao', 'rejeitado', 'anulado']),
  payload: z.record(z.string(), z.unknown()),
  motivo: z.string().nullable().optional(),
  corrigeEventoId: z.uuid().nullable().optional(),
  correcoes: z.array(z.string()).optional(),
});

export const esquemasDaRotinaNoPacote = {
  calendarioSanitario: z.array(
    z.object({
      id: z.string(),
      ano: z.number(),
      categoriaId: z.string(),
      mes: z.number(),
      produtoId: z.string(),
      dose: z.number(),
      unidade: z.string(),
      obrigatorio: z.boolean(),
    }),
  ),
  tratos: z.array(
    z.object({
      operacaoId: z.string(),
      ano: z.number(),
      mes: z.number(),
      nome: z.string(),
      insumoId: z.string(),
      doseKgHa: z.number(),
      pastoId: z.string(),
      areaHa: z.number(),
    }),
  ),
  pluviometros: z.array(z.object({ id: z.string(), nome: z.string(), retiroId: z.string() })),
  acoes: z.array(acao),
  eventos: z.array(evento),
};
