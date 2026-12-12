import { describe, expect, it } from 'vitest';
import type { LinhaDoEvento, LinhaDaRevisao } from '../fazendaDoDono/revisoesDaFazenda.ts';
import { ajusteDoEvento, revisoesDaRotina, type LidoDasRevisoes } from './revisoesDaRotina.ts';
import { idsDosEventosDasRevisoes } from './leitorDasRevisoes.ts';

const CONFLITO: LinhaDaRevisao = {
  evento_id: 'e1',
  motivo: 'conflito_versao',
  detalhe: { agregados: ['lote:abc'] },
  criado_em: '2026-11-29T18:00:00Z',
};

const VISITA_REPETIDA: LinhaDaRevisao = {
  evento_id: 'e3',
  motivo: 'invalido_no_servidor',
  detalhe: { motivo: 'visita_incompleta', caso: 'visita_encerrada_repetida', checkoutEm: '2026-12-09T19:40:00Z' },
  criado_em: '2026-12-09T20:00:00Z',
};

const VINCULO: LinhaDaRevisao = {
  evento_id: 'e3',
  motivo: 'vinculo_desativado',
  detalhe: { motivo: 'vinculo_desativado', autor_declarado: 'u2' },
  criado_em: '2026-12-09T12:00:00Z',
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

  it('mostra o vínculo desativado com o nome de quem lançou', () => {
    const resultado = revisoesDaRotina({
      ...BASE,
      revisoes: [VINCULO],
      eventos: [evento({ id: 'e3' })],
      nomes: [
        { usuarioId: 'u1', nome: 'Zé Luiz' },
        { usuarioId: 'u2', nome: 'Maria' },
      ],
    });
    expect(resultado.itens[0]?.aviso).toBe(
      'O vínculo de Maria com esta fazenda foi desativado depois deste lançamento. Nada foi perdido: decida na revisão.',
    );
  });

  it('mostra o autor e o instante no fuso da fazenda', () => {
    const resultado = revisoesDaRotina(BASE);
    expect(resultado.itens[0]?.apoio).toBe('Zé Luiz · 28/11 07:52');
  });

  it('mostra a hora do primeiro encerramento quando o segundo vai para a revisão', () => {
    const resultado = revisoesDaRotina({
      ...BASE,
      revisoes: [VISITA_REPETIDA],
      eventos: [evento({ id: 'e3', tipo: 'visita_encerrada' })],
    });
    expect(resultado.itens[0]?.aviso).toBe(
      'A visita já foi encerrada às 15:40; este segundo encerramento não foi aplicado. Rejeite este lançamento: o encerramento registrado continua valendo.',
    );
  });

  it('E1.4 · mostra o km do encerramento e o que fazer quando o km final chega depois', () => {
    const resultado = revisoesDaRotina({
      ...BASE,
      revisoes: [
        {
          evento_id: 'e4',
          motivo: 'invalido_no_servidor',
          detalhe: {
            motivo: 'visita_incompleta',
            caso: 'odometro_final_apos_encerrar',
            checkoutEm: '2026-12-09T19:40:00Z',
            kmFinal: 1200,
          },
          criado_em: '2026-12-09T20:30:00Z',
        },
      ],
      eventos: [evento({ id: 'e4', tipo: 'odometro_final', payload: { km: 1250 } })],
    });
    expect(resultado.itens[0]?.aviso).toBe(
      'A visita já foi encerrada às 15:40 com 1.200 km; este km final chegou depois e não foi aplicado. Rejeite este lançamento: o encerramento registrado continua valendo.',
    );
  });

  it('revisão sem evento legível sai da fila', () => {
    expect(revisoesDaRotina({ ...BASE, eventos: [] }).itens).toEqual([]);
  });
});

describe('T-263 · ids dos eventos a ler para a fila de revisão', () => {
  it('mantém a ordem das revisões sem repetir evento', () => {
    expect(
      idsDosEventosDasRevisoes([
        { evento_id: 'e2', motivo: 'invalido_no_servidor', detalhe: {}, criado_em: '2026-11-24T12:00:00Z' },
        { evento_id: 'e1', motivo: 'conflito_versao', detalhe: {}, criado_em: '2026-11-29T18:00:00Z' },
      ]),
    ).toEqual(['e2', 'e1']);
  });
});

describe('D-206 · o ajuste da revisão parte da distribuição do aparelho', () => {
  it('só a distribuição com sacos pode ser ajustada', () => {
    const evento = {
      id: 'e9',
      tipo: 'distribuicao',
      dia_fato: '2026-12-08',
      registrado_em: '2026-12-08T10:00:00Z',
      autor_id: 'a',
    };
    expect(ajusteDoEvento({ ...evento, payload: { sacos: 9, cochoId: 'c' } })).toEqual({
      sacos: 9,
      payload: { sacos: 9, cochoId: 'c' },
    });
    expect(ajusteDoEvento({ ...evento, tipo: 'morte', payload: { cabecas: 1 } })).toBeNull();
    expect(ajusteDoEvento({ ...evento, payload: null })).toBeNull();
  });
});
