import { describe, expect, it } from 'vitest';
import type { EventoBruto } from './agregadosDoPbc.ts';
import { antesEDepoisDoPbc, linhaDeBaseDoPbc } from './antesEDepoisDoPbc.ts';

function pesagem(dia: string, pesoMedioKg: number): EventoBruto {
  return {
    tipo: 'pesagem',
    dia_fato: dia,
    payload: { loteId: 'lote-1', linhas: [{ pesoMedioKg, animaisPesados: 10 }] },
  };
}

function abate(dia: string, pesoCarcacaKg: number): EventoBruto {
  return { tipo: 'abate', dia_fato: dia, payload: { pesoCarcacaKg, linhas: [{ cabecas: 5 }] } };
}

const EVENTOS: ReadonlyArray<EventoBruto> = [
  pesagem('2026-02-01', 200),
  pesagem('2026-03-05', 300),
  pesagem('2026-05-04', 330),
  abate('2026-02-10', 9000),
  abate('2026-04-15', 1500),
  pesagem('2026-09-20', 400),
  pesagem('2026-11-19', 436),
  abate('2026-10-01', 1800),
];

describe('D-167 · D-168 ajustada pela D-984 · antes × depois do PBC', () => {
  it('a linha de base usa o primeiro período depois da implantação da fazenda (3 meses), não o que veio antes', () => {
    const linhaDeBase = linhaDeBaseDoPbc({ implantadaEm: '2026-03-01', hojeIso: '2026-12-10', eventos: EVENTOS });
    expect(linhaDeBase.periodo).toEqual({ situacao: 'fechada', inicio: '2026-03-01', fim: '2026-05-31' });
    expect(antesEDepoisDoPbc(linhaDeBase)).toEqual({
      linhaDeBase: '01/03/2026 a 31/05/2026',
      itens: [
        { rotulo: 'GMD', antes: '0,50', agora: '0,60', unidade: 'kg/dia', variacao: '▲ +20%', tom: 'ok' },
        {
          rotulo: '@ produzidas em 3 meses',
          antes: '100',
          agora: '120',
          unidade: '@',
          variacao: '▲ +20%',
          tom: 'ok',
        },
      ],
    });
  });

  it('D-984 · sem implantação registrada mostra "sem linha de base registrada" e nenhum número', () => {
    expect(
      antesEDepoisDoPbc(linhaDeBaseDoPbc({ implantadaEm: null, hojeIso: '2026-12-10', eventos: EVENTOS })),
    ).toEqual({
      linhaDeBase: 'sem linha de base registrada',
      itens: [],
    });
  });

  it('antes de fechar os 3 meses a linha de base está em formação e não compara nada', () => {
    expect(
      antesEDepoisDoPbc(linhaDeBaseDoPbc({ implantadaEm: '2026-11-01', hojeIso: '2026-12-10', eventos: EVENTOS })),
    ).toEqual({ linhaDeBase: 'em formação até 31/01/2027', itens: [] });
  });

  it('só entra o indicador que tem base real: sem pesagem nem abate na linha de base, não há item', () => {
    const semBase = EVENTOS.filter((evento) => evento.dia_fato > '2026-06-01');
    expect(
      linhaDeBaseDoPbc({ implantadaEm: '2026-03-01', hojeIso: '2026-12-10', eventos: semBase }).comparacoes,
    ).toEqual([]);
  });

  it('linha de base mais antiga que os 12 meses lidos não inventa número', () => {
    expect(
      linhaDeBaseDoPbc({ implantadaEm: '2025-06-01', hojeIso: '2026-12-10', eventos: EVENTOS }).comparacoes,
    ).toEqual([]);
  });

  it('queda aparece como ▼ em perigo', () => {
    expect(
      antesEDepoisDoPbc({
        periodo: { situacao: 'fechada', inicio: '2026-03-01', fim: '2026-05-31' },
        comparacoes: [{ rotulo: 'GMD', antes: 0.5, agora: 0.4, unidade: 'kg/dia', casas: 2 }],
      }).itens[0],
    ).toMatchObject({ variacao: '▼ −20%', tom: 'danger' });
  });
});
