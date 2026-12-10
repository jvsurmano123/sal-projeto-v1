import type { FalhaDeConexao } from '@central/aplicacao';
import { falha, sucesso, type EstoqueParaAlerta, type Resultado } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { diaMenosDias } from './apoioDosAlertasDoMotorSupabase.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';
import type { DiaDaFazenda } from '@central/dominio';

const DIAS_DA_JANELA_DE_CONSUMO = 30;

async function lerConsumoDiario(
  cliente: ClienteDoServidor,
  fazendaId: string,
  hoje: DiaDaFazenda,
): Promise<Resultado<ReadonlyMap<string, number>, FalhaDeConexao>> {
  const { data, error, status } = await cliente.rpc('consumo_de_suplementos_no_periodo', {
    p_fazenda_id: fazendaId,
    p_desde: diaMenosDias(hoje, DIAS_DA_JANELA_DE_CONSUMO),
  });
  if (error !== null) return falha(falhaDoSupabase(status));
  return sucesso(new Map(data.map((linha) => [linha.suplemento_id, linha.sacos / DIAS_DA_JANELA_DE_CONSUMO])));
}

function montarEstoques(
  saldos: ReadonlyArray<{ readonly suplemento_id: string | null; readonly sacos: number | null }>,
  nomes: ReadonlyMap<string, string>,
  consumo: ReadonlyMap<string, number>,
): ReadonlyArray<EstoqueParaAlerta> {
  return saldos.flatMap((saldo) => {
    const id = saldo.suplemento_id;
    const sacos = saldo.sacos;
    if (id === null || sacos === null) return [];
    const diario = consumo.get(id) ?? 0;
    return diario <= 0
      ? []
      : [{ suplementoId: id, nome: nomes.get(id) ?? 'Suplemento', saldoSacos: sacos, consumoDiarioSacos: diario }];
  });
}

export async function lerEstoques(
  cliente: ClienteDoServidor,
  fazendaId: string,
  hoje: DiaDaFazenda,
): Promise<Resultado<ReadonlyArray<EstoqueParaAlerta>, FalhaDeConexao>> {
  const [suplementos, saldos, consumo] = await Promise.all([
    cliente.from('suplemento').select('id, nome').eq('fazenda_id', fazendaId),
    cliente
      .from('estoque_saldo')
      .select('suplemento_id, sacos')
      .eq('fazenda_id', fazendaId)
      .not('suplemento_id', 'is', null),
    lerConsumoDiario(cliente, fazendaId, hoje),
  ]);
  if (suplementos.error !== null) return falha(falhaDoSupabase(suplementos.status));
  if (saldos.error !== null) return falha(falhaDoSupabase(saldos.status));
  if (!consumo.ok) return consumo;
  const nomes = new Map(suplementos.data.map((suplemento) => [suplemento.id, suplemento.nome]));
  return sucesso(montarEstoques(saldos.data, nomes, consumo.valor));
}
