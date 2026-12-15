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

export async function lerEntregas(
  cliente: ClienteDoServidor,
  fazendaId: string,
  hoje: DiaDaFazenda,
  prazos: PrazosDasEntregas | null,
): Promise<Resultado<EntregasParaAlerta, FalhaDeConexao>> {
  if (prazos === null) return sucesso({ ...SEM_ENTREGAS, prazos, inicioDoContrato: null });
  const [contrato, lidas] = await Promise.all([
    lerContrato(cliente, fazendaId),
    cliente.rpc('entregas_para_o_motor', { p_fazenda_id: fazendaId, p_hoje: hoje }),
  ]);
  if (!contrato.ok) return contrato;
  if (lidas.error !== null) return falha(falhaDoSupabase(lidas.status));
  const entregas = esquemaDasEntregas.parse(lidas.data);
  return sucesso({
    prazos,
    inicioDoContrato: contrato.valor?.inicio ?? null,
    visitasConcluidas: entregas.visitas.map((visita) => ({
      visitaId: visita.visita_id,
      dia: dia(visita.dia),
      relatorioEntregue: visita.relatorio_entregue,
    })),
    mesesFechados: entregas.meses_fechados,
    anosComPanEntregue: entregas.anos_com_pan_entregue,
  });
}
