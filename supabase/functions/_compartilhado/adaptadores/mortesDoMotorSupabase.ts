import type { FalhaDeConexao } from '@central/aplicacao';
import { criarDiaDaFazenda, falha, sucesso, type MorteParaAlerta, type Resultado } from '@central/dominio';
import type { DiaDaFazenda } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { diaMenosDias } from './apoioDosAlertasDoMotorSupabase.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';

export async function lerMortes({
  cliente,
  fazendaId,
  hoje,
  janelaDias,
}: {
  readonly cliente: ClienteDoServidor;
  readonly fazendaId: string;
  readonly hoje: DiaDaFazenda;
  readonly janelaDias: number;
}): Promise<Resultado<ReadonlyArray<MorteParaAlerta>, FalhaDeConexao>> {
  const { data, error, status } = await cliente.rpc('mortes_por_dia_no_periodo', {
    p_fazenda_id: fazendaId,
    p_desde: diaMenosDias(hoje, janelaDias),
  });
  if (error !== null) return falha(falhaDoSupabase(status));
  return sucesso(
    data.flatMap((linha) => {
      const dia = criarDiaDaFazenda(linha.dia_fato);
      return dia.ok ? [{ id: linha.dia_fato, diaFato: dia.valor, cabecas: linha.cabecas }] : [];
    }),
  );
}

export async function lerRebanho(
  cliente: ClienteDoServidor,
  fazendaId: string,
): Promise<Resultado<number, FalhaDeConexao>> {
  const { data, error, status } = await cliente.rpc('total_de_cabecas_ativas', { p_fazenda_id: fazendaId });
  if (error !== null) return falha(falhaDoSupabase(status));
  return sucesso(data);
}
