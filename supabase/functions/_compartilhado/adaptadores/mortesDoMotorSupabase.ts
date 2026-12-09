import type { FalhaDeConexao } from '@central/aplicacao';
import { criarDiaDaFazenda, falha, sucesso, type MorteParaAlerta, type Resultado } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import { diaMenosDias, numeroDoPayload } from './apoioDosAlertasDoMotorSupabase.ts';
import { falhaDoSupabase } from './falhaDoSupabase.ts';
import type { DiaDaFazenda } from '@central/dominio';

const DIAS_DA_JANELA_DE_MORTALIDADE = 365;

export async function lerMortes(
  cliente: ClienteDoServidor,
  fazendaId: string,
  hoje: DiaDaFazenda,
): Promise<Resultado<ReadonlyArray<MorteParaAlerta>, FalhaDeConexao>> {
  const { data, error, status } = await cliente
    .from('evento')
    .select('id, dia_fato, payload')
    .eq('fazenda_id', fazendaId)
    .eq('tipo', 'morte')
    .eq('situacao', 'aceito')
    .gte('dia_fato', diaMenosDias(hoje, DIAS_DA_JANELA_DE_MORTALIDADE));
  if (error !== null) return falha(falhaDoSupabase(status));
  return sucesso(
    data.flatMap((evento) => {
      const dia = criarDiaDaFazenda(evento.dia_fato);
      return dia.ok ? [{ id: evento.id, diaFato: dia.valor, cabecas: numeroDoPayload(evento.payload, 'cabecas') }] : [];
    }),
  );
}

export async function lerRebanho(
  cliente: ClienteDoServidor,
  fazendaId: string,
): Promise<Resultado<number, FalhaDeConexao>> {
  const lotes = await cliente.from('lote').select('id').eq('fazenda_id', fazendaId).eq('situacao', 'ativo');
  if (lotes.error !== null) return falha(falhaDoSupabase(lotes.status));
  const ids = lotes.data.map((lote) => lote.id);
  if (ids.length === 0) return sucesso(0);
  const { data, error, status } = await cliente.from('lote_composicao').select('cabecas').in('lote_id', ids);
  if (error !== null) return falha(falhaDoSupabase(status));
  return sucesso(data.reduce((soma, linha) => soma + linha.cabecas, 0));
}
