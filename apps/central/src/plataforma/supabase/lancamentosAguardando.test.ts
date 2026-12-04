import { describe, expect, it } from 'vitest';
import { pedidoDoEvento, type EventoAguardandoAprovacao } from './lancamentosAguardando.ts';

function evento(campos: Partial<EventoAguardandoAprovacao> = {}): EventoAguardandoAprovacao {
  return {
    id: 'e1',
    tipo: 'compra',
    dia_fato: '2026-12-01',
    registrado_em: '2026-12-01T12:00:00Z',
    autor_id: 'u1',
    payload: { cabecas: 120 },
    ...campos,
  };
}

describe('T-403 · D-055 · lançamentos do campo aguardando aprovação', () => {
  it('transforma compra e venda em pedido de compra e venda e abate em abate', () => {
    expect(pedidoDoEvento(evento(), 'f1')).toMatchObject({ id: 'e1', tipo: 'compra_venda', solicitanteId: 'u1' });
    expect(pedidoDoEvento(evento({ tipo: 'venda' }), 'f1')?.tipo).toBe('compra_venda');
    expect(pedidoDoEvento(evento({ tipo: 'abate' }), 'f1')?.tipo).toBe('abate');
  });

  it('transforma transferência e ajuste de estoque nos tipos que o dono e o gerente decidem', () => {
    expect(pedidoDoEvento(evento({ tipo: 'transferencia' }), 'f1')?.tipo).toBe('transferencia');
    expect(pedidoDoEvento(evento({ tipo: 'estoque_ajuste' }), 'f1')?.tipo).toBe('ajuste_estoque');
  });

  it('mostra o resumo do lançamento e o dia da fazenda', () => {
    const pedido = pedidoDoEvento(evento(), 'f1');
    expect(pedido?.titulo).toBe('Compra de animais · 120 cabeças');
    expect(pedido?.detalhe).toBe('Dia da fazenda 01/12');
    expect(pedido?.fazendaId).toBe('f1');
  });

  it('ignora lançamento que não passa por aprovação', () => {
    expect(pedidoDoEvento(evento({ tipo: 'distribuicao' }), 'f1')).toBeUndefined();
  });
});
