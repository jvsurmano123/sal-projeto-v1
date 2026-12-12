import { falha, sucesso } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import type { EventoBruto } from './agregadosDoPbc.ts';
import {
  antesEDepoisDoPbc,
  lerLinhaDeBaseDoPbc,
  type ConsultaDaJanelaDaLinhaDeBase,
  type LinhaDeBaseDoPbc,
} from './antesEDepoisDoPbc.ts';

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

const RECENTES: ReadonlyArray<EventoBruto> = [
  pesagem('2026-09-20', 400),
  pesagem('2026-11-19', 436),
  abate('2026-10-01', 1800),
];

const HISTORICO: ReadonlyArray<EventoBruto> = [
  pesagem('2026-02-01', 200),
  pesagem('2026-03-05', 300),
  pesagem('2026-05-04', 330),
  abate('2026-02-10', 9000),
  abate('2026-04-15', 1500),
  pesagem('2025-03-05', 250),
  pesagem('2025-05-04', 268),
  abate('2025-04-20', 1200),
];

function banco() {
  const janelas: Array<readonly [string, string]> = [];
  const consultar: ConsultaDaJanelaDaLinhaDeBase = (inicio, fim) => {
    janelas.push([inicio, fim]);
    return Promise.resolve(sucesso(HISTORICO.filter((evento) => evento.dia_fato >= inicio && evento.dia_fato <= fim)));
  };
  return { consultar, janelas };
}

async function ler(implantadaEm: string | null, consultar = banco().consultar): Promise<LinhaDeBaseDoPbc> {
  const lida = await lerLinhaDeBaseDoPbc({ implantadaEm, hojeIso: '2026-12-10', eventosRecentes: RECENTES }, consultar);
  if (!lida.ok) throw new Error('a leitura falhou');
  return lida.valor;
}

describe('D-167 · D-168 ajustada pela D-984 · antes × depois do PBC', () => {
  it('a linha de base usa o primeiro período depois da implantação da fazenda (3 meses), não o que veio antes', async () => {
    const { consultar, janelas } = banco();
    const linhaDeBase = await ler('2026-03-01', consultar);
    expect(janelas).toEqual([['2026-03-01', '2026-05-31']]);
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

  it('implantação há mais de 1 ano: o leitor busca a janela da linha de base no banco e ainda compara', async () => {
    const { consultar, janelas } = banco();
    const linhaDeBase = await ler('2025-03-01', consultar);
    expect(janelas).toEqual([['2025-03-01', '2025-05-31']]);
    expect(antesEDepoisDoPbc(linhaDeBase)).toEqual({
      linhaDeBase: '01/03/2025 a 31/05/2025',
      itens: [
        { rotulo: 'GMD', antes: '0,30', agora: '0,60', unidade: 'kg/dia', variacao: '▲ +100%', tom: 'ok' },
        {
          rotulo: '@ produzidas em 3 meses',
          antes: '80',
          agora: '120',
          unidade: '@',
          variacao: '▲ +50%',
          tom: 'ok',
        },
      ],
    });
  });

  it('D-984 · sem implantação registrada mostra "sem linha de base registrada", sem número e sem ir ao banco', async () => {
    const { consultar, janelas } = banco();
    expect(antesEDepoisDoPbc(await ler(null, consultar))).toEqual({
      linhaDeBase: 'sem linha de base registrada',
      itens: [],
    });
    expect(janelas).toEqual([]);
  });

  it('antes de fechar os 3 meses a linha de base está em formação e não compara nada', async () => {
    expect(antesEDepoisDoPbc(await ler('2026-11-01'))).toEqual({
      linhaDeBase: 'em formação até 31/01/2027',
      itens: [],
    });
  });

  it('só entra o indicador que tem base real: sem pesagem nem abate na linha de base, não há item', async () => {
    const vazio: ConsultaDaJanelaDaLinhaDeBase = () => Promise.resolve(sucesso([]));
    expect((await ler('2026-03-01', vazio)).comparacoes).toEqual([]);
  });

  it('falha na leitura da janela vira falha do leitor, e não um "sem base" inventado', async () => {
    const quebrado: ConsultaDaJanelaDaLinhaDeBase = () => Promise.resolve(falha({ codigo: 'sem_conexao' }));
    const lida = await lerLinhaDeBaseDoPbc(
      { implantadaEm: '2026-03-01', hojeIso: '2026-12-10', eventosRecentes: RECENTES },
      quebrado,
    );
    expect(lida).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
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
