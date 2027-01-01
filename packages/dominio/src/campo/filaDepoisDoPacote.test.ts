import { describe, expect, it } from 'vitest';
import { IDS_DO_CAMPO as I, lancamentoDeTeste, pacoteDoCampoDeTeste } from '../testes/index.ts';
import { anotarNoHistorico } from './aplicarLancamento.ts';
import { distribuicoesForaDosNumeros } from './distribuicaoForaDosNumeros.ts';
import { filaDepoisDoPacote, instanteDoAceite, pacoteMaisNovo } from './filaDepoisDoPacote.ts';
import { fotoComNaoRefletidos, fotoDoAparelho, type LancamentoNaFila } from './fotoDoAparelho.ts';
import type { PayloadsDoCampo } from './lancamento.ts';

const GERADO_EM = '2026-12-03T10:00:00.000Z';
const LOGO_DEPOIS = '2026-12-03T10:00:00.001Z';
const HA_70_DIAS = '2026-09-24';

const DISTRIBUICAO: PayloadsDoCampo['distribuicao'] = {
  cochoId: I.cochoBuriti,
  loteId: I.loteGarrotes,
  suplementoId: I.mineral,
  sacos: 1,
  instrucaoSacos: null,
  modo: 'hoje',
  detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
};

type Mudancas = Partial<LancamentoNaFila> & { readonly diaFato?: string; readonly sacos?: number };

function naFila({ diaFato = '2026-12-03', sacos = 1, ...mudancas }: Mudancas = {}): LancamentoNaFila {
  return {
    lancamento: lancamentoDeTeste({ tipo: 'distribuicao', payload: { ...DISTRIBUICAO, sacos } }, { diaFato }),
    autorId: I.usuario,
    hoje: diaFato,
    decisao: 'pode',
    situacao: 'aceito',
    enviadoEm: '2026-12-03T09:00:00.000Z',
    ...mudancas,
  };
}

function pacoteCom(item: LancamentoNaFila, situacao: 'aceito' | 'rejeitado' = 'aceito') {
  return anotarNoHistorico(pacoteDoCampoDeTeste(), item.lancamento, { autorId: item.autorId, situacao });
}

const NADA = { aceitosAntes: [], comFotoPendente: [] };

describe('SAA-263 · placar 8 · a limpeza da fila só tira o que o servidor confirmou', () => {
  it.each(['aguardando_envio', 'recusado', 'rejeitado', 'em_revisao', 'aguardando_aprovacao', 'anulado'] as const)(
    '%s nunca sai, por mais antigo que seja',
    (situacao) => {
      const item = naFila({ situacao, diaFato: HA_70_DIAS, enviadoEm: '2026-09-24T12:00:00.000Z' });
      expect(filaDepoisDoPacote(pacoteDoCampoDeTeste(), [item], NADA).retirar).toEqual([]);
    },
  );

  it('sai o aceito que passou dos 62 dias e o aceito há mais de 7 dias que o pacote trouxe', () => {
    const antigo = naFila({ diaFato: HA_70_DIAS });
    const confirmado = naFila({ diaFato: '2026-11-20', enviadoEm: '2026-11-20T12:00:00.000Z' });
    const contexto = { ...NADA, aceitosAntes: [antigo.lancamento.id, confirmado.lancamento.id] };
    const { retirar } = filaDepoisDoPacote(pacoteCom(confirmado), [antigo, confirmado], contexto);
    expect(retirar).toEqual([antigo.lancamento.id, confirmado.lancamento.id]);
  });

  it('fica o aceito dentro da janela que o pacote não trouxe', () => {
    const item = naFila({ diaFato: '2026-11-20', enviadoEm: '2026-11-20T12:00:00.000Z' });
    const contexto = { ...NADA, aceitosAntes: [item.lancamento.id] };
    expect(filaDepoisDoPacote(pacoteDoCampoDeTeste(), [item], contexto)).toEqual({ mudancas: [], retirar: [] });
  });

  it('fica o que tem foto para enviar', () => {
    const item = naFila({ diaFato: HA_70_DIAS });
    const ids = [item.lancamento.id];
    const { retirar } = filaDepoisDoPacote(pacoteDoCampoDeTeste(), [item], {
      aceitosAntes: ids,
      comFotoPendente: ids,
    });
    expect(retirar).toEqual([]);
  });

  it('sem pacote baixado, nada muda na fila', () => {
    const item = naFila({ diaFato: HA_70_DIAS });
    const { retirar } = filaDepoisDoPacote(pacoteDoCampoDeTeste({ geradoEm: '' }), [item], NADA);
    expect(retirar).toEqual([]);
  });
});

describe('SAA-263 · placar 7 · o aceito não some da tela nem soma duas vezes', () => {
  it('aceito enquanto o pacote baixava, e fora dele, continua somado na foto', () => {
    const pacote = pacoteDoCampoDeTeste();
    const item = naFila();
    const { mudancas } = filaDepoisDoPacote(pacote, [item], NADA);
    expect(mudancas).toEqual([{ id: item.lancamento.id, situacao: 'aceito', enviadoEm: LOGO_DEPOIS }]);
    expect(fotoDoAparelho(pacote, [item]).suplementos[0]?.sacos).toBe(12);
    expect(fotoDoAparelho(pacote, [{ ...item, enviadoEm: LOGO_DEPOIS }]).suplementos[0]?.sacos).toBe(11);
  });

  it('aceito antes de o pacote começar a baixar não volta a somar', () => {
    const item = naFila();
    const contexto = { ...NADA, aceitosAntes: [item.lancamento.id] };
    expect(filaDepoisDoPacote(pacoteDoCampoDeTeste(), [item], contexto).mudancas).toEqual([]);
  });

  it('o que o pacote traz com outra situação é corrigido, e só o aceito guarda a hora', () => {
    const preso = naFila({ situacao: 'aguardando_envio', enviadoEm: null });
    expect(filaDepoisDoPacote(pacoteCom(preso), [preso], NADA).mudancas).toEqual([
      { id: preso.lancamento.id, situacao: 'aceito', enviadoEm: LOGO_DEPOIS },
    ]);
    const esperando = naFila({ situacao: 'aguardando_aprovacao', enviadoEm: null });
    expect(filaDepoisDoPacote(pacoteCom(esperando, 'rejeitado'), [esperando], NADA).mudancas).toEqual([
      { id: esperando.lancamento.id, situacao: 'rejeitado', enviadoEm: null },
    ]);
  });

  it('o aceite fica sempre depois do pacote guardado, mesmo com o relógio do aparelho atrasado', () => {
    const pacote = pacoteDoCampoDeTeste({ geradoEm: GERADO_EM });
    expect(instanteDoAceite(pacote, '2026-12-01T00:00:00.000Z')).toBe(LOGO_DEPOIS);
    expect(instanteDoAceite(pacote, GERADO_EM)).toBe(LOGO_DEPOIS);
    expect(instanteDoAceite(pacote, '2026-12-03T11:00:00.000Z')).toBe('2026-12-03T11:00:00.000Z');
    expect(instanteDoAceite(null, GERADO_EM)).toBe(GERADO_EM);
  });

  it('pacote mais velho não passa por cima do mais novo', () => {
    const novo = { geradoEm: GERADO_EM };
    expect(pacoteMaisNovo(novo, { geradoEm: '2026-12-03T09:59:59.999Z' })).toBe(false);
    expect(pacoteMaisNovo(novo, { geradoEm: GERADO_EM })).toBe(true);
    expect(pacoteMaisNovo({ geradoEm: '' }, { geradoEm: '2020-01-01T00:00:00.000Z' })).toBe(true);
    expect(pacoteMaisNovo(null, novo)).toBe(true);
  });
});

describe('SAA-263 · placar 9 · o que ainda não entrou nos números', () => {
  const demais = () => naFila({ situacao: 'aguardando_envio', enviadoEm: null, sacos: 500 });

  it('conta o item da fila que não coube na foto, com o motivo', () => {
    const item = demais();
    const { foto, naoRefletidos } = fotoComNaoRefletidos(pacoteDoCampoDeTeste(), [item]);
    expect(naoRefletidos).toEqual([{ id: item.lancamento.id, codigo: 'produto_pronto_insuficiente' }]);
    expect(foto.eventos).toEqual([]);
  });

  it('não conta o que entrou, o recusado nem o aceito antigo', () => {
    const fila = [
      naFila({ situacao: 'aguardando_envio' }),
      naFila({ situacao: 'recusado', sacos: 500 }),
      naFila({ diaFato: HA_70_DIAS, sacos: 500 }),
    ];
    expect(fotoComNaoRefletidos(pacoteDoCampoDeTeste(), fila).naoRefletidos).toEqual([]);
  });

  it('acha a distribuição guardada só no mesmo cocho e no mesmo dia', () => {
    const item = demais();
    const { naoRefletidos } = fotoComNaoRefletidos(pacoteDoCampoDeTeste(), [item]);
    const procurar = (cochoId: string, dia: string) =>
      distribuicoesForaDosNumeros([item], naoRefletidos, { cochoId, dia });
    expect(procurar(I.cochoBuriti, '2026-12-03')).toEqual([item]);
    expect(procurar(I.cochoBuriti, '2026-12-02')).toEqual([]);
    expect(procurar('outro-cocho', '2026-12-03')).toEqual([]);
    expect(distribuicoesForaDosNumeros([item], [], { cochoId: I.cochoBuriti, dia: '2026-12-03' })).toEqual([]);
  });
});
