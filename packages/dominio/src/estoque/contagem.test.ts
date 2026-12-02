import { describe, expect, it } from 'vitest';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import { diaDeTeste, idDeEventoDeTeste, pesoDoSacoDeTeste, quilosDeTeste, reaisPorKgDeTeste } from '../testes/index.ts';
import { aprovarAjuste, contarEstoque, type AjusteDeEstoque } from './contagem.ts';
import { custoMedio, registrarBaixa, registrarEntrada, SALDO_VAZIO, type SaldoDoInsumo } from './saldoDoInsumo.ts';
import { VERSAO_REGRA_DO_ESTOQUE } from './versaoDaRegra.ts';

function valorDe<T>(resultado: { readonly ok: true; readonly valor: T } | { readonly ok: false }): T {
  if (!resultado.ok) {
    throw new ErroInterno('esperava sucesso');
  }
  return resultado.valor;
}

const SALDO_DE_250_KG: SaldoDoInsumo = valorDe(
  registrarEntrada(SALDO_VAZIO, {
    entradaId: idDeEventoDeTeste(1),
    embalagens: 10,
    embalagem: { nome: 'saco 25 kg', peso: pesoDoSacoDeTeste(25) },
    preco: reaisPorKgDeTeste(2),
  }),
);

function ajusteDe(saldo: SaldoDoInsumo, quilosContados: number): AjusteDeEstoque {
  const contagem = contarEstoque(saldo, {
    quilosContados: quilosDeTeste(quilosContados),
    contadoEm: diaDeTeste('2026-12-02'),
  });
  if (contagem.tipo !== 'ajuste') {
    throw new ErroInterno('esperava ajuste');
  }
  return contagem;
}

describe('D-326 · D-055 · contagem com diferença vira ajuste que espera aprovação do admin', () => {
  it('contar 240 kg com 250 kg no saldo gera ajuste de −10 kg aguardando aprovação, sem mexer no saldo', () => {
    expect(ajusteDe(SALDO_DE_250_KG, 240)).toEqual({
      tipo: 'ajuste',
      situacao: 'aguardando_aprovacao',
      contadoEm: diaDeTeste('2026-12-02'),
      quilosContados: 240,
      saldoNaContagem: 250,
      diferencaEmQuilos: -10,
      versaoDaRegra: VERSAO_REGRA_DO_ESTOQUE,
    });
    expect(SALDO_DE_250_KG.quilos).toBe(250);
  });

  it('contar o mesmo que o saldo não gera ajuste', () => {
    expect(
      contarEstoque(SALDO_DE_250_KG, { quilosContados: quilosDeTeste(250), contadoEm: diaDeTeste('2026-12-02') }),
    ).toEqual({ tipo: 'sem_diferenca' });
  });

  it('diferença em gramas não se perde no ponto flutuante: 250,3 contados com 250 no saldo dá +0,3 kg', () => {
    expect(ajusteDe(SALDO_DE_250_KG, 250.3).diferencaEmQuilos).toBe(0.3);
  });

  it('aprovar o ajuste aplica a diferença e não muda o custo médio', () => {
    const aprovado = valorDe(aprovarAjuste(SALDO_DE_250_KG, ajusteDe(SALDO_DE_250_KG, 240)));

    expect(aprovado.quilos).toBe(240);
    expect(custoMedio(aprovado)).toBe(2);
  });

  it('aprovar ajuste para cima soma no saldo', () => {
    expect(valorDe(aprovarAjuste(SALDO_DE_250_KG, ajusteDe(SALDO_DE_250_KG, 262.5))).quilos).toBe(262.5);
  });
});

describe('D-873 · contagem funciona sem sinal e o ajuste continua passando pela aprovação', () => {
  it('contagem feita sem sinal sobre o saldo do aparelho (250 → 240) vale como diferença quando chega: com baixa de 20 kg sincronizada antes, a aprovação deixa 220 kg', () => {
    const ajusteFeitoSemSinal = ajusteDe(SALDO_DE_250_KG, 240);
    const saldoQuandoChegou = valorDe(
      registrarBaixa(SALDO_DE_250_KG, { quilos: quilosDeTeste(20), motivo: 'Uso no curral' }),
    );

    expect(valorDe(aprovarAjuste(saldoQuandoChegou, ajusteFeitoSemSinal)).quilos).toBe(220);
  });

  it('ajuste que deixaria o saldo negativo na aprovação é recusado', () => {
    const ajusteFeitoSemSinal = ajusteDe(SALDO_DE_250_KG, 100);
    const saldoQuandoChegou = valorDe(
      registrarBaixa(SALDO_DE_250_KG, { quilos: quilosDeTeste(200), motivo: 'Confinamento' }),
    );

    expect(aprovarAjuste(saldoQuandoChegou, ajusteFeitoSemSinal)).toEqual({
      ok: false,
      erro: { codigo: 'ajuste_deixa_saldo_negativo', saldo: 50, diferencaEmQuilos: -150 },
    });
  });
});
