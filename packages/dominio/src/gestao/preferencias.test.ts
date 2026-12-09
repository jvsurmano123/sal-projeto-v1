import { describe, expect, it } from 'vitest';
import {
  canaisDaJornada,
  canaisDoAviso,
  canaisDoTipo,
  canalLigadoEmTodos,
  comCanalEmTodos,
  JORNADA_DOS_AVISOS,
  TIPOS_DE_AVISO,
} from './preferencias.ts';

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

describe('D-194 · D-195 · jornada 3 · tipo × destinatário × canal', () => {
  const linha = (tipo: (typeof TIPOS_DE_AVISO)[number]) => JORNADA_DOS_AVISOS.find((item) => item.tipo === tipo);

  it('a tabela cobre todos os tipos e bate com a jornada 3', () => {
    expect(JORNADA_DOS_AVISOS).toHaveLength(TIPOS_DE_AVISO.length);
    expect(linha('pedido_de_aprovacao')).toEqual({
      tipo: 'pedido_de_aprovacao',
      destinatarios: { papeis: ['dono_cliente'], perfis: [] },
      push: true,
      email: true,
      whatsapp: true,
    });
    expect(linha('alerta')?.destinatarios.papeis).toEqual(['consultor_responsavel', 'consultor_secundario']);
    expect(linha('entrega')?.destinatarios).toEqual({ papeis: ['dono_cliente'], perfis: ['admin', 'gerente'] });
    expect(linha('lembrete_do_dia')?.destinatarios.perfis).toEqual(['capataz', 'vaqueiro', 'suplementador']);
    expect(linha('nps')?.destinatarios.papeis).toEqual(['dono_cliente']);
    for (const tipo of [
      'decisao_do_pedido',
      'extrato_de_despesas',
      'resposta_do_suporte',
      'acao_atribuida_ou_vencendo',
      'padrao_publicado',
    ] as const) {
      expect(linha(tipo)?.whatsapp).toBe(false);
      expect(linha(tipo)?.email).toBe(true);
    }
  });

  it('os canais do aviso cruzam a jornada, a preferência e o que está disponível', () => {
    expect(canaisDaJornada('lembrete_do_dia')).toEqual(['central', 'push', 'email', 'whatsapp']);
    expect(canaisDoAviso({}, 'alerta', ['central', 'email'])).toEqual(['central']);
    expect(canaisDoAviso({ alerta: ['central', 'email'] }, 'alerta', ['central', 'email'])).toEqual([
      'central',
      'email',
    ]);
    expect(canaisDoAviso({ alerta: ['central', 'email'] }, 'alerta', ['central'])).toEqual(['central']);
  });
});
