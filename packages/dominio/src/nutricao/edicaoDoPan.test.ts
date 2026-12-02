import { describe, expect, it } from 'vitest';
import {
  cabecasDeTeste,
  gramasPorCabecaDiaDeTeste,
  mesDoAnoDeTeste,
  pesoDoSacoDeTeste,
  reaisPorKgDeTeste,
} from '../testes/index.ts';
import {
  celulaComSuplemento,
  celulasAlteradas,
  congelarSuplementos,
  editarCabecasPlanejadas,
  editarCelulaDoPan,
  preencherComUsoAtual,
  usoAtualDaCategoria,
  rascunhoEmBrancoDoPan,
  suplementosDasCelulas,
} from './edicaoDoPan.ts';
import { rascunhoComRebanhoAtual, type VersaoDoPan } from './pan.ts';

const JANEIRO = mesDoAnoDeTeste(1);
const FEVEREIRO = mesDoAnoDeTeste(2);

function rascunhoDeGarrotes(): VersaoDoPan {
  return {
    ano: 2027,
    celulas: rascunhoComRebanhoAtual([{ categoria: 'garrote', cabecas: cabecasDeTeste(250) }]),
    suplementos: [],
  };
}

describe('D-300 · D-078 · spec 0006 (P-01) · criar o PAN em branco', () => {
  it('cria o ano civil em branco com as cabeças do rebanho atual nos 12 meses', () => {
    const criado = rascunhoEmBrancoDoPan(2027, [{ categoria: 'garrote', cabecas: cabecasDeTeste(250) }]);

    expect(criado).toEqual({ ok: true, valor: rascunhoDeGarrotes() });
  });

  it('recusa ano que não é ano civil', () => {
    [0, 2027.5, Number.NaN].forEach((ano) => {
      expect(rascunhoEmBrancoDoPan(ano, [])).toEqual({
        ok: false,
        erro: { codigo: 'ano_do_pan_invalido', informado: ano },
      });
    });
  });
});

describe('D-080 · D-301 · spec 0006 (R-01) · editar a célula do PAN', () => {
  it('troca só a célula da categoria no mês e mantém as cabeças planejadas', () => {
    const celula = { tipo: 'suplemento', suplemento: 'mineral-m', consumo: gramasPorCabecaDiaDeTeste(100) } as const;

    const editado = editarCelulaDoPan(rascunhoDeGarrotes(), { categoria: 'garrote', mes: JANEIRO, celula });

    expect(editado.celulas.find(({ mes }) => mes === JANEIRO)).toEqual({
      categoria: 'garrote',
      mes: JANEIRO,
      cabecas: cabecasDeTeste(250),
      celula,
    });
    expect(editado.celulas.find(({ mes }) => mes === FEVEREIRO)?.celula).toEqual({ tipo: 'vazia' });
    expect(editado.celulas).toHaveLength(12);
  });

  it('categoria fora do rebanho entra com 0 cabeças', () => {
    const editado = editarCelulaDoPan(rascunhoDeGarrotes(), {
      categoria: 'bezerro_mamando',
      mes: JANEIRO,
      celula: { tipo: 'sem_suplementacao' },
    });

    expect(editado.celulas.find(({ categoria }) => categoria === 'bezerro_mamando')).toEqual({
      categoria: 'bezerro_mamando',
      mes: JANEIRO,
      cabecas: cabecasDeTeste(0),
      celula: { tipo: 'sem_suplementacao' },
    });
  });
});

describe('D-319 suspensa no núcleo · spec 0006 (P-01) · editar as cabeças planejadas', () => {
  it('muda as cabeças só no mês escolhido', () => {
    const editado = editarCabecasPlanejadas(rascunhoDeGarrotes(), {
      categoria: 'garrote',
      mes: FEVEREIRO,
      cabecas: cabecasDeTeste(200),
    });

    expect(editado.celulas.find(({ mes }) => mes === FEVEREIRO)?.cabecas).toBe(200);
    expect(editado.celulas.find(({ mes }) => mes === JANEIRO)?.cabecas).toBe(250);
  });

  it('categoria fora do rebanho entra com a célula vazia', () => {
    const editado = editarCabecasPlanejadas(rascunhoDeGarrotes(), {
      categoria: 'vaca_com_cria',
      mes: JANEIRO,
      cabecas: cabecasDeTeste(180),
    });

    expect(editado.celulas.find(({ categoria }) => categoria === 'vaca_com_cria')).toEqual({
      categoria: 'vaca_com_cria',
      mes: JANEIRO,
      cabecas: cabecasDeTeste(180),
      celula: { tipo: 'vazia' },
    });
  });
});

describe('D-304 · spec 0006 (R-10, P-08) · atalho do consumo de referência', () => {
  it('sem consumo informado, a célula vem com o consumo de referência do suplemento', () => {
    expect(
      celulaComSuplemento({ suplemento: 'mineral-m', consumoDeReferencia: gramasPorCabecaDiaDeTeste(80) }),
    ).toEqual({
      ok: true,
      valor: { tipo: 'suplemento', suplemento: 'mineral-m', consumo: gramasPorCabecaDiaDeTeste(80) },
    });
  });

  it('o consumo informado vale mais que o de referência (editável)', () => {
    const resultado = celulaComSuplemento({
      suplemento: 'mineral-m',
      consumoInformado: 120,
      consumoDeReferencia: gramasPorCabecaDiaDeTeste(80),
    });

    expect(resultado.ok && resultado.valor).toEqual({
      tipo: 'suplemento',
      suplemento: 'mineral-m',
      consumo: gramasPorCabecaDiaDeTeste(120),
    });
  });

  it('PAN-09: recusa consumo fora de 1 a 5.000 g ou quebrado', () => {
    [0, 5001, 12.5].forEach((consumoInformado) => {
      const resultado = celulaComSuplemento({ suplemento: 'mineral-m', consumoInformado, consumoDeReferencia: null });

      expect(resultado).toEqual({
        ok: false,
        erro: { codigo: 'gramas_por_cabeca_dia_invalidas', informado: consumoInformado },
      });
    });
  });

  it('suplemento sem consumo de referência pede o consumo, sem chutar', () => {
    expect(celulaComSuplemento({ suplemento: 'importado', consumoDeReferencia: null })).toEqual({
      ok: false,
      erro: { codigo: 'suplemento_sem_consumo_de_referencia', suplemento: 'importado' },
    });
  });
});

describe('D-300 · spec 0006 (P-02) · preencher com o uso atual', () => {
  const mineral = { suplemento: 'mineral-m', consumoDeReferencia: gramasPorCabecaDiaDeTeste(100) };

  it('preenche os 12 meses da categoria com o suplemento em uso e o consumo de referência', () => {
    const preenchido = preencherComUsoAtual(rascunhoDeGarrotes(), [{ categoria: 'garrote', ...mineral }]);

    expect(preenchido.celulas.map(({ celula }) => celula)).toEqual(
      Array.from({ length: 12 }, () => ({
        tipo: 'suplemento',
        suplemento: 'mineral-m',
        consumo: gramasPorCabecaDiaDeTeste(100),
      })),
    );
  });

  it('não apaga célula já preenchida pelo consultor', () => {
    const editado = editarCelulaDoPan(rascunhoDeGarrotes(), {
      categoria: 'garrote',
      mes: JANEIRO,
      celula: { tipo: 'sem_suplementacao' },
    });

    const preenchido = preencherComUsoAtual(editado, [{ categoria: 'garrote', ...mineral }]);

    expect(preenchido.celulas.find(({ mes }) => mes === JANEIRO)?.celula).toEqual({ tipo: 'sem_suplementacao' });
    expect(preenchido.celulas.find(({ mes }) => mes === FEVEREIRO)?.celula.tipo).toBe('suplemento');
  });

  it('categoria com lotes em suplementos diferentes fica em branco (não escolhe por ele)', () => {
    const preenchido = preencherComUsoAtual(rascunhoDeGarrotes(), [
      { categoria: 'garrote', ...mineral },
      { categoria: 'garrote', suplemento: 'proteinado-p', consumoDeReferencia: gramasPorCabecaDiaDeTeste(1000) },
    ]);

    expect(preenchido.celulas.every(({ celula }) => celula.tipo === 'vazia')).toBe(true);
  });

  it('suplemento em uso sem consumo de referência não preenche, e ainda conta para a categoria ficar em branco', () => {
    const preenchido = preencherComUsoAtual(rascunhoDeGarrotes(), [
      { categoria: 'garrote', ...mineral },
      { categoria: 'garrote', suplemento: 'importado', consumoDeReferencia: null },
    ]);
    const soImportado = preencherComUsoAtual(rascunhoDeGarrotes(), [
      { categoria: 'garrote', suplemento: 'importado', consumoDeReferencia: null },
    ]);

    expect(preenchido.celulas.every(({ celula }) => celula.tipo === 'vazia')).toBe(true);
    expect(soImportado.celulas.every(({ celula }) => celula.tipo === 'vazia')).toBe(true);
  });

  it('não cria categoria que não está no rascunho', () => {
    const preenchido = preencherComUsoAtual(rascunhoDeGarrotes(), [{ categoria: 'touro', ...mineral }]);

    expect(preenchido.celulas.some(({ categoria }) => categoria === 'touro')).toBe(false);
  });
});

describe('D-300 · spec 0006 (P-02) · prévia do uso atual por categoria', () => {
  const mineral = { suplemento: 'mineral-m', consumoDeReferencia: gramasPorCabecaDiaDeTeste(100) };

  it('um suplemento só nos lotes da categoria entra no PAN com o consumo de referência', () => {
    expect(usoAtualDaCategoria([{ categoria: 'garrote', ...mineral }], 'garrote')).toEqual({
      tipo: 'suplemento',
      suplemento: 'mineral-m',
      consumo: gramasPorCabecaDiaDeTeste(100),
    });
  });

  it('o mesmo suplemento em vários lotes conta como um só', () => {
    const usos = [
      { categoria: 'garrote', ...mineral },
      { categoria: 'garrote', ...mineral },
    ] as const;

    expect(usoAtualDaCategoria(usos, 'garrote').tipo).toBe('suplemento');
  });

  it('dois suplementos na categoria ficam em branco para o consultor escolher', () => {
    const usos = [
      { categoria: 'garrote', ...mineral },
      { categoria: 'garrote', suplemento: 'proteinado-p', consumoDeReferencia: null },
    ] as const;

    expect(usoAtualDaCategoria(usos, 'garrote')).toEqual({ tipo: 'varios_suplementos' });
  });

  it('suplemento sem consumo de referência fica em branco e diz qual é', () => {
    expect(
      usoAtualDaCategoria([{ categoria: 'garrote', suplemento: 'importado', consumoDeReferencia: null }], 'garrote'),
    ).toEqual({ tipo: 'sem_consumo_de_referencia', suplemento: 'importado' });
  });

  it('categoria sem suplemento nos lotes fica em branco', () => {
    expect(usoAtualDaCategoria([{ categoria: 'touro', ...mineral }], 'garrote')).toEqual({ tipo: 'sem_suplemento' });
  });
});

describe('D-722 · spec 0006 (R-08) · suplementos congelados na versão', () => {
  it('lista cada suplemento usado nas células uma vez só', () => {
    const editado = [JANEIRO, FEVEREIRO].reduce(
      (versao, mes) =>
        editarCelulaDoPan(versao, {
          categoria: 'garrote',
          mes,
          celula: { tipo: 'suplemento', suplemento: 'mineral-m', consumo: gramasPorCabecaDiaDeTeste(100) },
        }),
      rascunhoDeGarrotes(),
    );

    expect(suplementosDasCelulas(editado)).toEqual(['mineral-m']);
  });

  it('guarda o R$/kg e o peso do saco só dos suplementos usados', () => {
    const editado = editarCelulaDoPan(rascunhoDeGarrotes(), {
      categoria: 'garrote',
      mes: JANEIRO,
      celula: { tipo: 'suplemento', suplemento: 'mineral-m', consumo: gramasPorCabecaDiaDeTeste(100) },
    });
    const mineral = { suplemento: 'mineral-m', pesoDoSaco: pesoDoSacoDeTeste(25), custoPorKg: reaisPorKgDeTeste(2.8) };
    const proteinado = {
      suplemento: 'proteinado-p',
      pesoDoSaco: pesoDoSacoDeTeste(30),
      custoPorKg: reaisPorKgDeTeste(2.9),
    };

    expect(congelarSuplementos(editado, [mineral, proteinado]).suplementos).toEqual([mineral]);
  });
});

describe('T-220 · D-724 · células alteradas no rascunho em relação à versão publicada', () => {
  it('marca a mudança de cabeças e a de plano separadamente', () => {
    const publicada = rascunhoDeGarrotes();
    const comPlano = editarCelulaDoPan(publicada, {
      categoria: 'garrote',
      mes: JANEIRO,
      celula: { tipo: 'suplemento', suplemento: 'mineral-m', consumo: gramasPorCabecaDiaDeTeste(100) },
    });
    const rascunho = editarCabecasPlanejadas(comPlano, {
      categoria: 'garrote',
      mes: FEVEREIRO,
      cabecas: cabecasDeTeste(200),
    });

    expect(celulasAlteradas(rascunho, publicada)).toEqual([
      { categoria: 'garrote', mes: JANEIRO, mudouCabecas: false, mudouPlano: true },
      { categoria: 'garrote', mes: FEVEREIRO, mudouCabecas: true, mudouPlano: false },
    ]);
  });

  it('não acusa alteração quando o rascunho é igual à versão publicada', () => {
    expect(celulasAlteradas(rascunhoDeGarrotes(), rascunhoDeGarrotes())).toEqual([]);
  });

  it('célula que não existia na versão publicada conta como alterada', () => {
    const publicada: VersaoDoPan = { ano: 2027, celulas: [], suplementos: [] };

    expect(celulasAlteradas(rascunhoDeGarrotes(), publicada)).toHaveLength(12);
  });
});
