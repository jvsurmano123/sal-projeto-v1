import type { ItemDaFila } from '@central/aplicacao';
import type { FatoDoCampo, PacoteDoCampo } from '@central/dominio';
import { lancamentoDeTeste } from '@central/dominio/testes';
import { describe, expect, it } from 'vitest';
import { I } from '../../rotina/testes/apoio.ts';
import { decisaoGuardada, preparoNoCelular } from '../preparoNoCelular.ts';
import { roteiroNoCelular } from '../roteiroNoCelular.ts';
import { ACAO_FEITA, pacoteDaVisita, pergunta, preparoCru, publicada, roteiroCom, VERSAO_2 } from './preparoDeTeste.ts';

const EM = '2026-12-02T20:00:00Z';
const REABERTA: FatoDoCampo = {
  tipo: 'acao_reaberta',
  payload: { acaoId: ACAO_FEITA, visitaId: null, motivo: 'Faltou', em: EM },
};

function naFila(situacao: ItemDaFila['situacao'], enviadoEm: string | null = null): ItemDaFila {
  return {
    fazendaId: I.fazenda,
    autorId: I.usuario,
    hoje: '2026-12-02',
    decisao: 'pode',
    ordem: 1,
    erro: null,
    situacao,
    enviadoEm,
    lancamento: lancamentoDeTeste(REABERTA),
  };
}

function situacaoCom(item: ItemDaFila, foto: PacoteDoCampo = pacoteDaVisita({})) {
  const preparo = preparoNoCelular({ foto, fila: [item], preparo: preparoCru() });
  return preparo?.acoes.find(({ id }) => id === ACAO_FEITA)?.situacao;
}

describe('SAA-267 · placar 10 · o preparo soma só o que ele ainda não tem', () => {
  it('aplica o que espera envio e o aceito depois do preparo', () => {
    expect(situacaoCom(naFila('aguardando_envio'))).toBe('aberta');
    expect(situacaoCom(naFila('aceito', '2026-12-02T22:00:00Z'))).toBe('aberta');
  });

  it('não repete o que o preparo já trouxe, pela hora do servidor', () => {
    const item = naFila('aceito', '2026-12-05T00:00:00Z');
    const { id, tipo, diaFato, registradoEm } = item.lancamento;
    const base = pacoteDaVisita({});
    const evento = { id, tipo, diaFato, registradoEm, autorId: I.usuario, situacao: 'aceito', payload: {} } as const;
    const foto = { ...base, eventos: [{ ...evento, sincronizadoEm: '2026-12-02T21:00:00Z' }] };
    expect(situacaoCom(item, foto)).toBe('feita');
    expect(situacaoCom(naFila('aceito', '2026-12-02T21:00:00Z'))).toBe('feita');
  });

  it.each(['recusado', 'em_revisao'] as const)('decisão com situação %s não muda a ação', (situacao) => {
    expect(situacaoCom(naFila(situacao))).toBe('feita');
  });

  it('diz se a decisão espera envio ou está em revisão', () => {
    expect(decisaoGuardada([naFila('aguardando_envio')], ACAO_FEITA)).toBe('na_fila');
    expect(decisaoGuardada([naFila('em_revisao')], ACAO_FEITA)).toBe('em_revisao');
    expect(decisaoGuardada([naFila('aceito')], ACAO_FEITA)).toBeNull();
    expect(decisaoGuardada([naFila('aguardando_envio')], 'outra')).toBeNull();
  });
});

describe('SAA-267 · placares 3 e 21 · visita aberta por versão antiga', () => {
  it('sem a versão gravada, vale o roteiro publicado quando a visita começou', () => {
    const base = preparoCru();
    const nova = publicada(VERSAO_2, '2026-12-02T18:00:00Z', [pergunta('nova', 'Pergunta nova')]);
    const preparo = preparoNoCelular({
      foto: pacoteDaVisita({}),
      fila: [],
      preparo: { ...base, roteiros: [...base.roteiros, nova] },
    });
    const ler = (abertaEm: string) =>
      roteiroNoCelular({ versaoId: null, abertaEm }, { preparo, doPacote: undefined, agora: Date.parse(EM) });
    expect(ler('2026-12-02T12:00:00Z')).toMatchObject({ itens: [{ id: 'espaco' }, {}, {}, {}] });
    expect(ler('2026-12-02T19:00:00Z')).toMatchObject({ itens: [{ id: 'nova' }] });
  });

  it('distingue roteiro não baixado de roteiro não publicado', () => {
    const visita = { versaoId: null, abertaEm: EM };
    const fontes = { preparo: null, agora: Date.parse(EM) };
    expect(roteiroNoCelular(visita, { ...fontes, doPacote: undefined }).tipo).toBe('nao_baixado');
    expect(roteiroNoCelular(visita, { ...fontes, doPacote: roteiroCom([]) }).tipo).toBe('sem_roteiro');
  });
});
