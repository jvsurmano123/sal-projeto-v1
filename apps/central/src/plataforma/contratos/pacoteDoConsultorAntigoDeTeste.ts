import { z } from 'zod';

const texto = z.string().max(2000);
const id = z.string().trim().min(1).max(80);
const lista = <T extends z.ZodType>(item: T) => z.array(item).max(300);

const roteiro = z.strictObject({
  tipo: z.literal('roteiro_visita'),
  tiposDeResposta: lista(texto).default([]),
  secoes: lista(
    z.strictObject({
      id,
      titulo: texto,
      itens: lista(
        z.strictObject({
          id,
          pergunta: texto,
          tipo: texto,
          detalheDoTipo: texto,
          marca: texto,
          sugereAcao: z.enum(['sim', 'nao']),
          fotoObrigatoria: z.enum(['sim', 'nao']),
          recomendacaoLigada: texto,
        }),
      ),
    }),
  ),
});

const acao = z.object({
  id: z.string(),
  retiroId: z.string().nullable().optional(),
  titulo: z.string(),
  detalhe: z.string().nullable(),
  area: z.string(),
  prioridade: z.enum(['alta', 'media', 'baixa']),
  prazo: z.string(),
  responsavelId: z.string(),
  origem: z.string(),
  situacao: z.enum(['aberta', 'feita']),
  feitaEm: z.string().nullable(),
});

export const esquemaAntigoDoPacoteDoConsultor = z.strictObject({
  roteiro,
  agenda: z.array(
    z.strictObject({
      id: z.uuid(),
      dia: z.iso.date(),
      hora: z.string(),
      objetivo: z.string(),
      situacao: z.enum(['agendada', 'em_andamento', 'concluida', 'cancelada']),
    }),
  ),
  acoes: z.array(acao),
  pessoas: z.array(z.strictObject({ usuarioId: z.uuid(), nome: z.string(), papel: z.string() })).default([]),
});
