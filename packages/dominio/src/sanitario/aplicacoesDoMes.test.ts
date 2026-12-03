import { describe, expect, it } from 'vitest';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import { cabecasDeTeste, diaDeTeste, mesDoAnoDeTeste } from '../testes/index.ts';
import {
  aplicacaoPrevistaDoLote,
  aplicacoesDoMes,
  registrarAplicacaoSanitaria,
  VERSAO_REGRA_DO_SANITARIO_DO_MES,
  type AplicacaoPrevista,
  type AplicacaoSanitaria,
  type EntradaDoSanitarioDoMes,
  type ItemDoCalendarioSanitario,
  type LoteNoSanitario,
} from './aplicacoesDoMes.ts';

const VACINA_X_PARA_VACAS_EM_NOVEMBRO: ItemDoCalendarioSanitario = {
  id: 'item-vacina-x',
  categoria: 'vaca_com_cria',
  mes: mesDoAnoDeTeste(11),
  produtoId: 'vacina-x',
  dosePorCabeca: 2,
};

const VERMIFUGO_PARA_BEZERROS_EM_NOVEMBRO: ItemDoCalendarioSanitario = {
  id: 'item-vermifugo',
  categoria: 'bezerro_mamando',
  mes: mesDoAnoDeTeste(11),
  produtoId: 'vermifugo-y',
  dosePorCabeca: 1,
};

const VACINA_Z_PARA_VACAS_EM_MAIO: ItemDoCalendarioSanitario = {
  id: 'item-vacina-z',
  categoria: 'vaca_com_cria',
  mes: mesDoAnoDeTeste(5),
  produtoId: 'vacina-z',
  dosePorCabeca: 5,
};

const LOTE_DAS_210_VACAS: LoteNoSanitario = {
  loteId: 'lote-vacas',
  linhas: [{ categoria: 'vaca_com_cria', cabecas: cabecasDeTeste(210) }],
};

const LOTE_DE_GARROTES: LoteNoSanitario = {
  loteId: 'lote-garrotes',
  linhas: [{ categoria: 'garrote', cabecas: cabecasDeTeste(120) }],
};

function baixaDe48(dia: string): AplicacaoSanitaria {
  return {
    itemId: 'item-vacina-x',
    loteId: 'lote-vacas',
    dia: diaDeTeste(dia),
    produtoId: 'vacina-x',
    cabecas: cabecasDeTeste(48),
  };
}

function sanitarioDeNovembro(mudancas: Partial<EntradaDoSanitarioDoMes> = {}): EntradaDoSanitarioDoMes {
  return {
    mes: { ano: 2026, mes: mesDoAnoDeTeste(11) },
    hoje: diaDeTeste('2026-11-02'),
    itens: [VACINA_X_PARA_VACAS_EM_NOVEMBRO, VACINA_Z_PARA_VACAS_EM_MAIO],
    lotes: [LOTE_DAS_210_VACAS],
    aplicacoes: [],
    ...mudancas,
  };
}

function previstaDaVacinaX(entrada: EntradaDoSanitarioDoMes): AplicacaoPrevista {
  const prevista = aplicacoesDoMes(entrada)
    .find((lote) => lote.loteId === 'lote-vacas')
    ?.aplicacoes.find((aplicacao) => aplicacao.itemId === 'item-vacina-x');
  if (prevista === undefined) {
    throw new ErroInterno('aplicação prevista da vacina X ausente');
  }
  return prevista;
}

describe('D-354 · aplicacoesDoMes: no início do mês, o app lista por lote as aplicações previstas', () => {
  it('lote com 210 vacas e item "vacina X para vacas em novembro" mostra 210 cabeças previstas', () => {
    expect(aplicacoesDoMes(sanitarioDeNovembro())).toEqual([
      {
        loteId: 'lote-vacas',
        aplicacoes: [
          {
            itemId: 'item-vacina-x',
            loteId: 'lote-vacas',
            produtoId: 'vacina-x',
            categoria: 'vaca_com_cria',
            dosePorCabeca: 2,
            cabecasPrevistas: 210,
            cabecasAplicadas: 0,
            faltam: 210,
            situacao: 'a_fazer',
          },
        ],
      },
    ]);
  });

  it('o item de outro mês (vacina Z em maio) não aparece em novembro', () => {
    const itens = aplicacoesDoMes(sanitarioDeNovembro()).flatMap((lote) => lote.aplicacoes.map((a) => a.itemId));

    expect(itens).toEqual(['item-vacina-x']);
  });

  it('as cabeças previstas são só as da categoria do item dentro do lote', () => {
    const loteMisto: LoteNoSanitario = {
      loteId: 'lote-vacas',
      linhas: [
        { categoria: 'vaca_com_cria', cabecas: cabecasDeTeste(210) },
        { categoria: 'bezerro_mamando', cabecas: cabecasDeTeste(95) },
      ],
    };
    const lotes = aplicacoesDoMes(
      sanitarioDeNovembro({
        itens: [VACINA_X_PARA_VACAS_EM_NOVEMBRO, VERMIFUGO_PARA_BEZERROS_EM_NOVEMBRO],
        lotes: [loteMisto],
      }),
    );

    expect(lotes[0]?.aplicacoes.map((a) => [a.itemId, a.cabecasPrevistas])).toEqual([
      ['item-vacina-x', 210],
      ['item-vermifugo', 95],
    ]);
  });

  it('soma as linhas da mesma categoria no lote', () => {
    const loteComDuasLinhas: LoteNoSanitario = {
      loteId: 'lote-vacas',
      linhas: [
        { categoria: 'vaca_com_cria', cabecas: cabecasDeTeste(200) },
        { categoria: 'vaca_com_cria', cabecas: cabecasDeTeste(10) },
      ],
    };

    expect(previstaDaVacinaX(sanitarioDeNovembro({ lotes: [loteComDuasLinhas] })).cabecasPrevistas).toBe(210);
  });

  it('lote sem cabeças da categoria do item não aparece na lista', () => {
    expect(aplicacoesDoMes(sanitarioDeNovembro({ lotes: [LOTE_DE_GARROTES, LOTE_DAS_210_VACAS] }))).toHaveLength(1);
  });

  it('linha da categoria com zero cabeças não gera aplicação prevista', () => {
    const loteVazio: LoteNoSanitario = {
      loteId: 'lote-vacas',
      linhas: [{ categoria: 'vaca_com_cria', cabecas: cabecasDeTeste(0) }],
    };

    expect(aplicacoesDoMes(sanitarioDeNovembro({ lotes: [loteVazio] }))).toEqual([]);
  });

  it('linha "a revisar" não casa com nenhum item do calendário', () => {
    const loteARevisar: LoteNoSanitario = {
      loteId: 'lote-vacas',
      linhas: [{ categoria: 'a_revisar', cabecas: cabecasDeTeste(210) }],
    };

    expect(aplicacoesDoMes(sanitarioDeNovembro({ lotes: [loteARevisar] }))).toEqual([]);
  });

  it('sem itens no mês, a lista fica vazia', () => {
    expect(aplicacoesDoMes(sanitarioDeNovembro({ itens: [VACINA_Z_PARA_VACAS_EM_MAIO] }))).toEqual([]);
  });
});

describe('D-354 · baixa parcial: a fazenda dá baixa lote a lote, inclusive parcial', () => {
  it('baixa parcial de 48 nas 210 vacas: faltam 162', () => {
    const prevista = previstaDaVacinaX(sanitarioDeNovembro({ aplicacoes: [baixaDe48('2026-11-05')] }));

    expect(prevista).toMatchObject({ cabecasPrevistas: 210, cabecasAplicadas: 48, faltam: 162, situacao: 'parcial' });
  });

  it('duas baixas parciais somam: 48 + 162 fecham a aplicação como feita', () => {
    const segunda = { ...baixaDe48('2026-11-12'), cabecas: cabecasDeTeste(162) };
    const prevista = previstaDaVacinaX(
      sanitarioDeNovembro({ hoje: diaDeTeste('2026-11-12'), aplicacoes: [baixaDe48('2026-11-05'), segunda] }),
    );

    expect(prevista).toMatchObject({ cabecasAplicadas: 210, faltam: 0, situacao: 'feita' });
  });

  it('baixa de outro lote ou de outro item não conta para esta aplicação', () => {
    const deOutroLote = { ...baixaDe48('2026-11-05'), loteId: 'lote-garrotes' };
    const deOutroItem = { ...baixaDe48('2026-11-05'), itemId: 'item-vacina-z' };

    expect(previstaDaVacinaX(sanitarioDeNovembro({ aplicacoes: [deOutroLote, deOutroItem] })).faltam).toBe(210);
  });

  it('se o lote diminuiu depois da baixa, faltam não fica negativo', () => {
    const tudo = { ...baixaDe48('2026-11-05'), cabecas: cabecasDeTeste(210) };
    const loteMenor: LoteNoSanitario = {
      loteId: 'lote-vacas',
      linhas: [{ categoria: 'vaca_com_cria', cabecas: cabecasDeTeste(205) }],
    };

    expect(previstaDaVacinaX(sanitarioDeNovembro({ lotes: [loteMenor], aplicacoes: [tudo] }))).toMatchObject({
      cabecasPrevistas: 205,
      cabecasAplicadas: 210,
      faltam: 0,
      situacao: 'feita',
    });
  });
});

describe('D-135 · item não feito até o fim do mês fica atrasado', () => {
  it.each([
    ['no último dia de novembro ainda está a fazer', '2026-11-30', 'a_fazer'],
    ['em 01/12 está atrasado', '2026-12-01', 'atrasada'],
    ['no ano seguinte continua atrasado', '2027-01-10', 'atrasada'],
  ])('%s (%s)', (_caso, hoje, situacao) => {
    expect(previstaDaVacinaX(sanitarioDeNovembro({ hoje: diaDeTeste(hoje) })).situacao).toBe(situacao);
  });

  it('baixa parcial sem completar até o fim do mês também fica atrasada, com o que falta', () => {
    const prevista = previstaDaVacinaX(
      sanitarioDeNovembro({ hoje: diaDeTeste('2026-12-01'), aplicacoes: [baixaDe48('2026-11-05')] }),
    );

    expect(prevista).toMatchObject({ faltam: 162, situacao: 'atrasada' });
  });

  it('aplicação feita no mês não fica atrasada depois que o mês acaba', () => {
    const tudo = { ...baixaDe48('2026-11-05'), cabecas: cabecasDeTeste(210) };

    expect(
      previstaDaVacinaX(sanitarioDeNovembro({ hoje: diaDeTeste('2026-12-01'), aplicacoes: [tudo] })).situacao,
    ).toBe('feita');
  });

  it('antes do mês do item, o item ainda não está atrasado', () => {
    expect(previstaDaVacinaX(sanitarioDeNovembro({ hoje: diaDeTeste('2026-10-25') })).situacao).toBe('a_fazer');
  });
});

describe('D-134 · registrarAplicacaoSanitaria: baixa simples e o produto sai do estoque', () => {
  const prevista = previstaDaVacinaX(sanitarioDeNovembro());

  it('a baixa tem só lote, dia, produto e cabeças (com o item do calendário), sem carência nem partida', () => {
    const resultado = registrarAplicacaoSanitaria(prevista, {
      dia: diaDeTeste('2026-11-05'),
      cabecas: cabecasDeTeste(48),
    });

    expect(resultado).toEqual({
      ok: true,
      valor: {
        aplicacao: baixaDe48('2026-11-05'),
        baixaDeEstoque: { insumoId: 'vacina-x', quantidade: 96, destino: 'sanitario', dia: '2026-11-05' },
      },
    });
    expect(resultado.ok && Object.keys(resultado.valor.aplicacao).sort()).toEqual([
      'cabecas',
      'dia',
      'itemId',
      'loteId',
      'produtoId',
    ]);
  });

  it('o produto que sai do estoque é a dose por cabeça vezes as cabeças aplicadas (2 × 210 = 420)', () => {
    const resultado = registrarAplicacaoSanitaria(prevista, {
      dia: diaDeTeste('2026-11-05'),
      cabecas: cabecasDeTeste(210),
    });

    expect(resultado.ok && resultado.valor.baixaDeEstoque.quantidade).toBe(420);
  });

  it('recusa baixa com zero cabeças', () => {
    expect(
      registrarAplicacaoSanitaria(prevista, { dia: diaDeTeste('2026-11-05'), cabecas: cabecasDeTeste(0) }),
    ).toEqual({ ok: false, erro: { codigo: 'aplicacao_sem_cabecas', itemId: 'item-vacina-x', loteId: 'lote-vacas' } });
  });

  it('recusa baixa com mais cabeças do que faltam (163 quando faltam 162)', () => {
    const parcial = previstaDaVacinaX(sanitarioDeNovembro({ aplicacoes: [baixaDe48('2026-11-05')] }));

    expect(
      registrarAplicacaoSanitaria(parcial, { dia: diaDeTeste('2026-11-06'), cabecas: cabecasDeTeste(163) }),
    ).toEqual({
      ok: false,
      erro: {
        codigo: 'cabecas_acima_do_que_falta',
        itemId: 'item-vacina-x',
        loteId: 'lote-vacas',
        faltam: 162,
        informado: 163,
      },
    });
  });

  it('aceita a baixa atrasada, depois do fim do mês', () => {
    const atrasada = previstaDaVacinaX(sanitarioDeNovembro({ hoje: diaDeTeste('2026-12-03') }));

    expect(
      registrarAplicacaoSanitaria(atrasada, { dia: diaDeTeste('2026-12-03'), cabecas: cabecasDeTeste(210) }).ok,
    ).toBe(true);
  });
});

describe('ENG-027 · VERSAO_REGRA_DO_SANITARIO_DO_MES', () => {
  it('começa na versão 1', () => {
    expect(VERSAO_REGRA_DO_SANITARIO_DO_MES).toBe(1);
  });
});

describe('D-354 · aplicacaoPrevistaDoLote: a aplicação prevista de um item num lote, para a baixa', () => {
  it('devolve a prevista do item no lote com as baixas já feitas', () => {
    expect(
      aplicacaoPrevistaDoLote({
        hoje: diaDeTeste('2026-11-05'),
        item: VACINA_X_PARA_VACAS_EM_NOVEMBRO,
        lote: LOTE_DAS_210_VACAS,
        aplicacoes: [baixaDe48('2026-11-04')],
      }),
    ).toMatchObject({ itemId: 'item-vacina-x', cabecasPrevistas: 210, faltam: 162, situacao: 'parcial' });
  });

  it('lote sem a categoria do item não tem aplicação prevista', () => {
    expect(
      aplicacaoPrevistaDoLote({
        hoje: diaDeTeste('2026-11-05'),
        item: VACINA_X_PARA_VACAS_EM_NOVEMBRO,
        lote: LOTE_DE_GARROTES,
        aplicacoes: [],
      }),
    ).toBeUndefined();
  });
});
