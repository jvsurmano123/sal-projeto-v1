import type { FalhaDeConexao } from '@central/aplicacao';
import {
  criarDiaDaFazenda,
  ErroInterno,
  falha,
  sucesso,
  type DiaDaFazenda,
  type EntregasParaAlerta,
  type PrazosDasEntregas,
  type Resultado,
} from '@central/dominio';
import { z } from 'zod';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';
import { lerContrato } from './rotinaDoMotorSupabase.ts';

const esquemaDasEntregas = z.object({
  visitas: z.array(z.object({ visita_id: z.string(), dia: z.string(), relatorio_entregue: z.boolean() })),
  meses_fechados: z.array(z.string()),
  anos_com_pan_entregue: z.array(z.number().int()),
});

function dia(valor: string): DiaDaFazenda {
  const lido = criarDiaDaFazenda(valor);
  if (!lido.ok) throw new ErroInterno(`dia inválido nas entregas do motor: ${valor}`);
  return lido.valor;
}

const SEM_ENTREGAS: Omit<EntregasParaAlerta, 'prazos' | 'inicioDoContrato'> = {
  visitasConcluidas: [],
  mesesFechados: [],
  anosComPanEntregue: [],
};

function entregasLidas(resposta: unknown): Omit<EntregasParaAlerta, 'prazos' | 'inicioDoContrato'> {
  const entregas = esquemaDasEntregas.parse(resposta);
  return {
    visitasConcluidas: entregas.visitas.map((visita) => ({
      visitaId: visita.visita_id,
      dia: dia(visita.dia),
      relatorioEntregue: visita.relatorio_entregue,
    })),
    mesesFechados: entregas.meses_fechados,
    anosComPanEntregue: entregas.anos_com_pan_entregue,
  };
}

export async function lerEntregas({
  cliente,
  fazendaId,
  hoje,
  prazos,
}: {
  readonly cliente: ClienteDoServidor;
  readonly fazendaId: string;
  readonly hoje: DiaDaFazenda;
  readonly prazos: PrazosDasEntregas | null;
}): Promise<Resultado<EntregasParaAlerta, FalhaDeConexao>> {
  if (prazos === null) return sucesso({ ...SEM_ENTREGAS, prazos, inicioDoContrato: null });
  const [contrato, lidas] = await Promise.all([
    lerContrato(cliente, fazendaId),
    cliente.rpc('entregas_para_o_motor', { p_fazenda_id: fazendaId, p_hoje: hoje }),
  ]);
  if (!contrato.ok) return contrato;
  if (lidas.error !== null) return falha(falhaDoSupabase(lidas.status));
  return sucesso({ ...entregasLidas(lidas.data), prazos, inicioDoContrato: contrato.valor?.inicio ?? null });
}
