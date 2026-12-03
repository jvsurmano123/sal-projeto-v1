import { describe, expect, it } from 'vitest';
import { canaisDoTipo, canalLigadoEmTodos, comCanalEmTodos, TIPOS_DE_AVISO } from './preferencias.ts';

describe('T-007 e T-112 · canais de aviso por tipo', () => {
  it('sem escolha a pessoa recebe só dentro da Central', () => {
    expect(canaisDoTipo({}, 'alerta')).toEqual(['central']);
    expect(canalLigadoEmTodos({}, 'central')).toBe(true);
    expect(canalLigadoEmTodos({}, 'push')).toBe(false);
  });

  it('ligar um canal em todos os tipos mantém os outros canais de cada tipo', () => {
    const canais = comCanalEmTodos({ entrega: ['email'] }, 'push', 'liga');
    expect(canais.entrega).toEqual(['email', 'push']);
    expect(canais.alerta).toEqual(['central', 'push']);
    expect(TIPOS_DE_AVISO.every((tipo) => canais[tipo] !== undefined)).toBe(true);
    expect(canalLigadoEmTodos(canais, 'push')).toBe(true);
  });

  it('desligar tira o canal de todos os tipos', () => {
    const canais = comCanalEmTodos(comCanalEmTodos({}, 'whatsapp', 'liga'), 'whatsapp', 'desliga');
    expect(canalLigadoEmTodos(canais, 'whatsapp')).toBe(false);
    expect(canais.decisao_do_pedido).toEqual(['central']);
  });
});
