import { describe, expect, it } from 'vitest';
import { IDS_DO_CAMPO as I, lancamentoDeTeste, pacoteDoCampoDeTeste } from '../testes/index.ts';
import { cabecasDoLote } from './apoio.ts';
import { anotarNoHistorico } from './aplicarLancamento.ts';
import { fotoDoAparelho, type LancamentoNaFila } from './fotoDoAparelho.ts';
import type { FatoDoCampo } from './lancamento.ts';
import type { PacoteDoCampo } from './pacoteDoCampo.ts';

const DISTRIBUICAO: FatoDoCampo = {
  tipo: 'distribuicao',
  payload: {
    cochoId: I.cochoBuriti,
    loteId: I.loteGarrotes,
    suplementoId: I.mineral,
    sacos: 1,
    instrucaoSacos: null,
    modo: 'hoje',
    detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
  },
};
const MORTE: FatoDoCampo = {
  tipo: 'morte',
  payload: {
    loteId: I.loteGarrotes,
    composicaoId: I.linhaGarrotes,
    cabecas: 3,
    causaId: I.raiva,
    descricao: null,
    observacao: null,
  },
};
const NASCIMENTO: FatoDoCampo = {
  tipo: 'nascimento',
  payload: {
    loteId: I.loteVacas,
    linhas: [{ sexo: 'femea', racaId: I.nelore, racaFazendaId: null, cabecas: 2 }],
    observacao: null,
  },
};

function item(fato: FatoDoCampo, diaFato: string, mudancas: Partial<LancamentoNaFila> = {}): LancamentoNaFila {
  return {
    lancamento: lancamentoDeTeste(fato, { diaFato }),
    autorId: I.usuario,
    hoje: diaFato,
    decisao: 'pode',
    situacao: 'aceito',
    enviadoEm: '2030-01-01T00:00:00.000Z',
    ...mudancas,
  };
}
function numeros(pacote: PacoteDoCampo) {
  const cabecas = (id: string) => {
    const lote = pacote.lotes.find((atual) => atual.id === id);
    return lote === undefined ? null : cabecasDoLote(lote);
  };
  return { sacos: pacote.suplementos[0]?.sacos, garrotes: cabecas(I.loteGarrotes), vacas: cabecas(I.loteVacas) };
}
const BASE = { sacos: 12, garrotes: 100, vacas: 80 };

describe('QA SAA-60 · foto', () => {
  it.each([
    ['2026-10-03', 61, 11],
    ['2026-10-02', 62, 11],
    ['2026-10-01', 63, 12],
  ])('janela: dia %s (%i dias) resulta em %i sacos', (dia, _dias, sacos) => {
    expect(numeros(fotoDoAparelho(pacoteDoCampoDeTeste(), [item(DISTRIBUICAO, dia)])).sacos).toBe(sacos);
  });

  it.each([
    ['America/Cuiaba', '2026-12-04T03:59:59.999Z', 11],
    ['America/Cuiaba', '2026-12-04T04:00:00.000Z', 12],
    ['America/Rio_Branco', '2026-12-04T04:30:00.000Z', 11],
    ['America/Sao_Paulo', '2026-12-04T02:59:59.999Z', 11],
    ['America/Sao_Paulo', '2026-12-04T03:00:00.000Z', 12],
  ])('virada do dia em %s, pacote de %s: %i sacos', (fuso, geradoEm, sacos) => {
    const pacote = pacoteDoCampoDeTeste({ fuso, geradoEm });
    expect(numeros(fotoDoAparelho(pacote, [item(DISTRIBUICAO, '2026-10-02')])).sacos).toBe(sacos);
  });

  it('a janela não depende do dia do lançamento nem do dia em que o aparelho está', () => {
    const doDia = item(MORTE, '2026-10-01', { hoje: '2026-10-01' });
    const depois = item(MORTE, '2026-10-02', { hoje: '2027-02-01' });
    expect(numeros(fotoDoAparelho(pacoteDoCampoDeTeste(), [doDia])).garrotes).toBe(100);
    expect(numeros(fotoDoAparelho(pacoteDoCampoDeTeste(), [depois])).garrotes).toBe(97);
  });

  it.each([
    ['2026-12-03T09:59:59.999Z', 12],
    ['2026-12-03T10:00:00.000Z', 12],
    ['2026-12-03T10:00:00.001Z', 11],
    ['data-ruim', 12],
    ['', 12],
  ])('hora do aceite %s: %i sacos', (enviadoEm, sacos) => {
    const foto = fotoDoAparelho(pacoteDoCampoDeTeste(), [item(DISTRIBUICAO, '2026-12-03', { enviadoEm })]);
    expect(numeros(foto).sacos).toBe(sacos);
  });

  it('registro antigo, gravado sem o campo enviadoEm, não soma de novo', () => {
    const { enviadoEm: _sem, ...antigo } = item(DISTRIBUICAO, '2026-12-03');
    expect(numeros(fotoDoAparelho(pacoteDoCampoDeTeste(), [antigo]))).toEqual(BASE);
  });

  it('rebanho: fora da janela ou antes do pacote não muda; depois do pacote muda uma vez', () => {
    const antes = { enviadoEm: '2026-12-03T09:00:00.000Z' };
    const fora = [item(MORTE, '2026-10-01'), item(NASCIMENTO, '2026-10-01'), item(DISTRIBUICAO, '2026-10-01')];
    const velhos = [MORTE, NASCIMENTO, DISTRIBUICAO].map((fato) => item(fato, '2026-12-02', antes));
    const novos = [MORTE, NASCIMENTO, DISTRIBUICAO].map((fato) => item(fato, '2026-12-03'));
    const pacote = pacoteDoCampoDeTeste();
    expect(fotoDoAparelho(pacote, [...fora, ...velhos])).toBe(pacote);
    const foto = fotoDoAparelho(pacote, [...fora, ...velhos, ...novos]);
    expect(numeros(foto)).toEqual({ sacos: 11, garrotes: 97, vacas: 82 });
    expect(fotoDoAparelho({ ...foto, geradoEm: '2026-12-03T11:00:00.000Z' }, novos)).toMatchObject(
      numerosDoPacote(foto),
    );
  });

  it('presente em pacote.eventos conta uma vez, inclusive como correção', () => {
    const original = item(DISTRIBUICAO, '2026-12-03');
    const trazido = anotarNoHistorico(pacoteDoCampoDeTeste(), original.lancamento, {
      autorId: I.usuario,
      situacao: 'aceito',
    });
    expect(fotoDoAparelho(trazido, [original])).toBe(trazido);
    const correcao = item(DISTRIBUICAO, '2026-12-03');
    const corrigido = {
      ...trazido,
      eventos: trazido.eventos.map((evento) => ({ ...evento, correcoes: [correcao.lancamento.id] })),
    };
    expect(fotoDoAparelho(corrigido, [original, correcao])).toBe(corrigido);
  });

  it('as outras situações não mudaram com a janela e a hora', () => {
    const pacote = pacoteDoCampoDeTeste();
    const velho = { enviadoEm: '2026-01-01T00:00:00.000Z' };
    for (const situacao of ['em_revisao', 'aguardando_aprovacao'] as const) {
      const foto = fotoDoAparelho(pacote, [item(MORTE, '2026-10-01', { ...velho, situacao })]);
      expect(foto.eventos).toMatchObject([{ situacao }]);
      expect(numeros(foto)).toEqual(BASE);
    }
    const espera = item(MORTE, '2026-10-01', { enviadoEm: null, situacao: 'aguardando_envio' });
    expect(numeros(fotoDoAparelho(pacote, [espera])).garrotes).toBe(97);
  });
});

function numerosDoPacote({ suplementos, lotes }: PacoteDoCampo) {
  return { suplementos, lotes };
}
