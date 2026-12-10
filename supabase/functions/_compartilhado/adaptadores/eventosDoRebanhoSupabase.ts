import type { EventoDaEpoca } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';

const PAGINA = 1000;
const TIPOS = ['transferencia', 'morte', 'nascimento', 'desmama', 'mudanca_categoria', 'lote_encerrado'];

export async function lerEventosDoRebanhoPaginados(
  cliente: ClienteDoServidor,
  fazendaId: string,
  inicio: string,
): Promise<EventoDaEpoca[] | null> {
  const todos: EventoDaEpoca[] = [];
  for (let de = 0; ; de += PAGINA) {
    const pagina = await cliente
      .from('evento')
      .select('id, tipo, dia_fato, payload')
      .eq('fazenda_id', fazendaId)
      .in('tipo', TIPOS)
      .eq('situacao', 'aceito')
      .gte('dia_fato', inicio)
      .order('dia_fato')
      .order('id')
      .range(de, de + PAGINA - 1);
    if (pagina.error !== null) return null;
    todos.push(
      ...pagina.data.map((linha) => ({
        id: linha.id,
        tipo: linha.tipo,
        diaFato: linha.dia_fato,
        payload: linha.payload,
      })),
    );
    if (pagina.data.length < PAGINA) return todos;
  }
}
