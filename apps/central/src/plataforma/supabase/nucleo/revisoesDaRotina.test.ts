import { describe, expect, it } from 'vitest';
import type { LinhaDoEvento, LinhaDaRevisao } from '../fazendaDoDono/revisoesDaFazenda.ts';
import { revisoesDaRotina, type LidoDasRevisoes } from './revisoesDaRotina.ts';

const CONFLITO: LinhaDaRevisao = {
  evento_id: 'e1',
  motivo: 'conflito_versao',
  detalhe: { agregados: ['lote:abc'] },
  criado_em: '2026-11-29T18:00:00Z',
};

const INVALIDO: LinhaDaRevisao = {
  evento_id: 'e2',
  motivo: 'invalido_no_servidor',
  detalhe: {},
  criado_em: '2026-11-24T12:00:00Z',
};

function evento(campos: Partial<LinhaDoEvento>): LinhaDoEvento {
  return {
    id: 'e1',
    tipo: 'distribuicao',
    dia_fato: '2026-11-28',
    registrado_em: '2026-11-28T11:52:00Z',
    autor_id: 'u1',
    payload: { sacos: 9 },
    ...campos,
  };
}

const BASE: LidoDasRevisoes = {
  fuso: 'America/Cuiaba',
  revisoes: [CONFLITO, INVALIDO],
  eventos: [evento({}), evento({ id: 'e2', tipo: 'batida', dia_fato: '2026-11-24', payload: { quilos: 120 } })],
  nomes: [{ usuarioId: 'u1', nome: 'Zé Luiz' }],
  resolvidasEm30Dias: 9,
};

describe('T-263 · D-206 · revisões de sincronização lidas do banco', () => {
  it('lista o conflito com comparação e a não registrada com o aviso de recusa', () => {
    const resultado = revisoesDaRotina(BASE);
    expect(resultado.resolvidasEm30Dias).toBe(9);
    expect(resultado.itens.map((item) => [item.id, item.tipo, item.rotulo])).toEqual([
      ['e1', 'conflito', 'Conflito · Distribuição'],
      ['e2', 'nao-registrada', 'Não registrada · Batida'],
    ]);
    expect(resultado.itens[0]?.comparacao).toBeNull();
    expect(resultado.itens[0]?.aviso).toBeNull();
    expect(resultado.itens[1]?.comparacao).toBeNull();
    expect(resultado.itens[1]?.aviso).toContain('O servidor não aceitou');
  });

  it('mostra o autor e o instante no fuso da fazenda', () => {
    const resultado = revisoesDaRotina(BASE);
    expect(resultado.itens[0]?.apoio).toBe('Zé Luiz · 28/11 07:52');
  });

  it('revisão sem evento legível sai da fila', () => {
    expect(revisoesDaRotina({ ...BASE, eventos: [] }).itens).toEqual([]);
  });
});
