import { sucesso } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { lerLinhasDasEntregas, linhasDa, type Lido } from './consultasDaFazenda.ts';
import { entregasDaFazenda } from './entregasDaFazenda.ts';
import { linhaDoTempoDaFazenda, TIPOS_NA_LINHA_DO_TEMPO } from './linhaDoTempoDaFazenda.ts';
import type { EventoDaLinhaDoTempo } from '../../../funcionalidades/fazenda-do-dono/tipos.ts';

const LIMITE_DE_EVENTOS = 200;

function consultas(cliente: ClienteSupabase, fazendaId: string) {
  return Promise.all([
    cliente
      .from('evento')
      .select('id, tipo, registrado_em, autor_id, situacao, payload')
      .eq('fazenda_id', fazendaId)
      .in('tipo', [...TIPOS_NA_LINHA_DO_TEMPO])
      .in('situacao', ['aceito', 'em_revisao'])
      .order('registrado_em', { ascending: false })
      .limit(LIMITE_DE_EVENTOS),
    cliente.from('acao_do_plano').select('id, titulo, criado_em, feita_em, feita_por').eq('fazenda_id', fazendaId),
    cliente.from('visita').select('id, objetivo, consultor_id, situacao, checkout_em').eq('fazenda_id', fazendaId),
    cliente.from('alerta_da_fazenda').select('id, titulo, detalhe, gravidade, aberto_em').eq('fazenda_id', fazendaId),
  ]);
}

export async function lerLinhaDoTempo(
  cliente: ClienteSupabase,
  fazendaId: string,
): Promise<Lido<ReadonlyArray<EventoDaLinhaDoTempo>>> {
  const [entregas, [eventos, acoes, visitas, alertas]] = await Promise.all([
    lerLinhasDasEntregas(cliente, fazendaId),
    consultas(cliente, fazendaId),
  ]);
  if (!entregas.ok) return entregas;
  const e = linhasDa(eventos);
  if (!e.ok) return e;
  const a = linhasDa(acoes);
  if (!a.ok) return a;
  const quando = new Map(entregas.valor.entregas.map((entrega) => [entrega.id, entrega.entregue_em]));
  const recebidas = entregasDaFazenda(entregas.valor).map((entrega) => ({
    ...entrega,
    entregueEm: quando.get(entrega.id) ?? '',
  }));
  return sucesso(
    linhaDoTempoDaFazenda({
      fuso: entregas.valor.fuso,
      nomes: entregas.valor.nomes,
      eventos: e.valor,
      entregas: recebidas,
      acoes: a.valor,
      visitas: visitas.data ?? [],
      alertas: alertas.data ?? [],
    }),
  );
}
