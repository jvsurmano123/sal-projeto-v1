import { z } from 'zod';
import type {
  AprovacaoGravada,
  PedidoDaAprovacao,
  ServidorDaAprovacao,
} from '../_compartilhado/aprovacaoDoDocumento.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

const TIPOS = ['carga_suporte', 'planejamento_alimentar', 'pan', 'calendario_sanitario', 'tratos'] as const;

const esquemaDoPedido = z.strictObject({
  fazendaId: z.uuid(),
  tipo: z.enum(TIPOS),
  ano: z.number().int().min(2000).max(2100).nullable(),
  versao: z.number().int().min(1),
  acao: z.enum(['solicitar', 'aprovar', 'devolver']),
  comentario: z.string().max(4000).nullable(),
});

export function definirAprovarDocumento(
  servidor: ServidorDaAprovacao,
): DefinicaoDaFuncao<PedidoDaAprovacao, AprovacaoGravada> {
  return {
    nome: 'aprovar-documento',
    entrada: esquemaDoPedido,
    executar: async (pedido, { usuario }) => servidor.executar(pedido, usuario.id),
  };
}
