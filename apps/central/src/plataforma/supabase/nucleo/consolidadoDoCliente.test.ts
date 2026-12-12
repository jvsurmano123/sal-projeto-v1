import { consolidarFazendasDoCliente, falha, sucesso } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import { consolidadoDaTela, separarPorAcesso } from './consolidadoDoCliente.ts';

const SERRA = {
  fazendaId: 'serra',
  nome: 'Fazenda Serra',
  cabecas: 1000,
  ua: 800,
  areaEfetivaHa: 1000,
  entregasRecebidas: 3,
  indiceDeExecucao: 82,
  alertasCriticos: 1,
  linhaDeBase: { situacao: 'fechada' as const, inicio: '2026-03-10', fim: '2026-06-09' },
};

const CONFINAMENTO = {
  fazendaId: 'confinamento',
  nome: 'Confinamento',
  cabecas: 300,
  ua: 330,
  areaEfetivaHa: 0,
  entregasRecebidas: 1,
  indiceDeExecucao: null,
  alertasCriticos: 0,
  linhaDeBase: { situacao: 'sem_implantacao' as const },
};

describe('D-1029 · consolidado do cliente na tela', () => {
  it('soma os totais e diz quantas fazendas entraram na lotação ponderada', () => {
    const tela = consolidadoDaTela('Agropecuária', consolidarFazendasDoCliente([SERRA, CONFINAMENTO]));
    expect(tela.totais.map(({ rotulo, valor, unidade }) => [rotulo, valor, unidade])).toEqual([
      ['Cabeças', '1.300', 'cab'],
      ['UA total', '1.130', 'UA'],
      ['Área efetiva', '1.000', 'ha'],
      ['Lotação ponderada', '0,80', 'UA/ha'],
      ['Entregas recebidas', '4', null],
    ]);
    expect(tela.totais[3]?.detalhe).toBe('1 de 2 fazendas · UA total ÷ área total');
  });

  it('lista por fazenda o índice, os alertas críticos e a linha de base; sem base diz "sem base"', () => {
    const tela = consolidadoDaTela('Agropecuária', consolidarFazendasDoCliente([SERRA, CONFINAMENTO]));
    expect(tela.porFazenda).toEqual([
      {
        fazendaId: 'serra',
        nome: 'Fazenda Serra',
        indice: { valor: '82', tom: 'warning' },
        alertasCriticos: { valor: '1 críticos', tom: 'danger' },
        linhaDeBase: '10/03/2026 a 09/06/2026',
        naLotacao: 'sim',
      },
      {
        fazendaId: 'confinamento',
        nome: 'Confinamento',
        indice: { valor: 'sem base', tom: 'estimado' },
        alertasCriticos: { valor: 'nenhum', tom: 'ok' },
        linhaDeBase: 'sem linha de base registrada',
        naLotacao: 'nao',
      },
    ]);
  });

  it('sem nenhuma fazenda com área, a lotação consolidada é "sem base"', () => {
    const tela = consolidadoDaTela('Agropecuária', consolidarFazendasDoCliente([CONFINAMENTO]));
    expect(tela.totais[3]).toMatchObject({ valor: 'sem base', tom: 'estimado' });
  });
});

describe('D-1029 · D-1009 · fazenda sem acesso ao PBC no consolidado', () => {
  it('o leitor pula a fazenda sem ver_pbc e conta quantas ficaram fora', () => {
    const separadas = separarPorAcesso([sucesso(SERRA), falha({ codigo: 'sem_acesso_ao_pbc' }), sucesso(CONFINAMENTO)]);
    expect(separadas).toEqual({ ok: true, valor: { fazendas: [SERRA, CONFINAMENTO], semAcesso: 1 } });
  });

  it('falha de conexão de verdade continua falha do consolidado inteiro', () => {
    expect(
      separarPorAcesso([sucesso(SERRA), falha({ codigo: 'sem_acesso_ao_pbc' }), falha({ codigo: 'sem_conexao' })]),
    ).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
  });

  it('a tela diz quantas fazendas sem acesso ficaram fora', () => {
    expect(consolidadoDaTela('Agro', consolidarFazendasDoCliente([SERRA], 1)).foraDoConsolidado).toBe(
      '1 fazenda sem acesso ao PBC fica fora',
    );
    expect(consolidadoDaTela('Agro', consolidarFazendasDoCliente([SERRA], 2)).foraDoConsolidado).toBe(
      '2 fazendas sem acesso ao PBC ficam fora',
    );
    expect(consolidadoDaTela('Agro', consolidarFazendasDoCliente([SERRA])).foraDoConsolidado).toBeNull();
  });
});
