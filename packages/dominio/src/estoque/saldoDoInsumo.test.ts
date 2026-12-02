import { describe, expect, it } from 'vitest';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import { SEM_PRECO } from '../nutricao/custoDoSuplemento.ts';
import { idDeEventoDeTeste, pesoDoSacoDeTeste, quilosDeTeste, reaisPorKgDeTeste } from '../testes/index.ts';
import {
  completarPreco,
  converterEmbalagens,
  custoMedio,
  PRECO_PENDENTE,
  registrarBaixa,
  registrarEntrada,
  SALDO_VAZIO,
  type SaldoDoInsumo,
} from './saldoDoInsumo.ts';

const SACO_DE_25_KG = { nome: 'saco 25 kg', peso: pesoDoSacoDeTeste(25) };

const UM_KG = { nome: 'kg', peso: pesoDoSacoDeTeste(1) };

function valorDe<T>(resultado: { readonly ok: true; readonly valor: T } | { readonly ok: false }): T {
  if (!resultado.ok) {
    throw new ErroInterno('esperava sucesso');
  }
  return resultado.valor;
}

type EntradaEmKg = { readonly id: number; readonly quilos: number; readonly preco: number | typeof PRECO_PENDENTE };

function entradaEmKg(saldo: SaldoDoInsumo, { id, quilos, preco }: EntradaEmKg) {
  return valorDe(
    registrarEntrada(saldo, {
      entradaId: idDeEventoDeTeste(id),
      embalagens: quilos,
      embalagem: UM_KG,
      preco: typeof preco === 'number' ? reaisPorKgDeTeste(preco) : preco,
    }),
  );
}

describe('D-325 · entrada pela embalagem convertida na unidade de uso', () => {
  it('entrada de 10 sacos de 25 kg vira 250 kg no saldo', () => {
    const saldo = valorDe(
      registrarEntrada(SALDO_VAZIO, {
        entradaId: idDeEventoDeTeste(1),
        embalagens: 10,
        embalagem: SACO_DE_25_KG,
        preco: reaisPorKgDeTeste(2),
      }),
    );

    expect(saldo.quilos).toBe(250);
  });

  it('converte embalagem fracionada sem erro de ponto flutuante: 3 embalagens de 0,1 kg são 0,3 kg', () => {
    expect(converterEmbalagens(3, { nome: 'sachê', peso: pesoDoSacoDeTeste(0.1) })).toEqual({ ok: true, valor: 0.3 });
  });

  it('recusa quantidade de embalagens zerada, negativa ou não finita', () => {
    for (const embalagens of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(converterEmbalagens(embalagens, SACO_DE_25_KG)).toEqual({
        ok: false,
        erro: { codigo: 'quantidade_invalida', informado: embalagens },
      });
    }
  });

  it('entrada com quantidade inválida não muda o saldo e devolve o erro', () => {
    expect(
      registrarEntrada(SALDO_VAZIO, {
        entradaId: idDeEventoDeTeste(1),
        embalagens: 0,
        embalagem: SACO_DE_25_KG,
        preco: PRECO_PENDENTE,
      }),
    ).toEqual({ ok: false, erro: { codigo: 'quantidade_invalida', informado: 0 } });
  });
});

describe('D-324 · custo real é o custo médio ponderado do preço pago nas entradas', () => {
  it('100 kg a R$ 2,00 + 100 kg a R$ 3,00 = R$ 2,50/kg', () => {
    const saldo = entradaEmKg(entradaEmKg(SALDO_VAZIO, { id: 1, quilos: 100, preco: 2 }), {
      id: 2,
      quilos: 100,
      preco: 3,
    });

    expect(saldo.quilos).toBe(200);
    expect(custoMedio(saldo)).toBe(2.5);
  });

  it('pondera pela quantidade: 300 kg a R$ 2,00 + 100 kg a R$ 3,00 = R$ 2,25/kg', () => {
    const saldo = entradaEmKg(entradaEmKg(SALDO_VAZIO, { id: 1, quilos: 300, preco: 2 }), {
      id: 2,
      quilos: 100,
      preco: 3,
    });

    expect(custoMedio(saldo)).toBe(2.25);
  });

  it('arredonda o custo médio em 4 casas (R$/kg): 2 kg a R$ 1,00 + 1 kg a R$ 2,00 = R$ 1,3333/kg', () => {
    const saldo = entradaEmKg(entradaEmKg(SALDO_VAZIO, { id: 1, quilos: 2, preco: 1 }), { id: 2, quilos: 1, preco: 2 });

    expect(custoMedio(saldo)).toBe(1.3333);
  });

  it('saldo sem nenhuma entrada com preço fica "sem preço", nunca R$ 0,00', () => {
    expect(custoMedio(SALDO_VAZIO)).toBe(SEM_PRECO);
  });

  it('recusa entrada com preço pago de R$ 0,00 (o certo é deixar o preço pendente)', () => {
    expect(
      registrarEntrada(SALDO_VAZIO, {
        entradaId: idDeEventoDeTeste(1),
        embalagens: 1,
        embalagem: UM_KG,
        preco: reaisPorKgDeTeste(0),
      }),
    ).toEqual({ ok: false, erro: { codigo: 'preco_pago_zerado' } });
  });
});

describe('D-870 · entrada pelo campo sem preço fica "preço pendente"', () => {
  it('entrada sem preço soma no saldo, fica pendente e não muda o custo médio', () => {
    const comPreco = entradaEmKg(SALDO_VAZIO, { id: 1, quilos: 100, preco: 2 });
    const comPendente = entradaEmKg(comPreco, { id: 2, quilos: 50, preco: PRECO_PENDENTE });

    expect(comPendente.quilos).toBe(150);
    expect(comPendente.entradasComPrecoPendente).toEqual([{ entradaId: idDeEventoDeTeste(2), quilos: 50 }]);
    expect(custoMedio(comPendente)).toBe(2);
  });

  it('só entrada sem preço deixa o custo médio "sem preço"', () => {
    expect(custoMedio(entradaEmKg(SALDO_VAZIO, { id: 1, quilos: 50, preco: PRECO_PENDENTE }))).toBe(SEM_PRECO);
  });

  it('completar o preço tira a pendência e entra no custo médio: 100 kg a R$ 2,00 + 50 kg a R$ 3,50 = R$ 2,50/kg', () => {
    const comPendente = entradaEmKg(entradaEmKg(SALDO_VAZIO, { id: 1, quilos: 100, preco: 2 }), {
      id: 2,
      quilos: 50,
      preco: PRECO_PENDENTE,
    });

    const completo = valorDe(completarPreco(comPendente, idDeEventoDeTeste(2), reaisPorKgDeTeste(3.5)));

    expect(completo.entradasComPrecoPendente).toEqual([]);
    expect(completo.quilos).toBe(150);
    expect(custoMedio(completo)).toBe(2.5);
  });

  it('completar o preço de uma entrada que não está pendente é recusado', () => {
    const saldo = entradaEmKg(SALDO_VAZIO, { id: 1, quilos: 100, preco: 2 });

    expect(completarPreco(saldo, idDeEventoDeTeste(1), reaisPorKgDeTeste(3))).toEqual({
      ok: false,
      erro: { codigo: 'entrada_sem_preco_pendente', entradaId: idDeEventoDeTeste(1) },
    });
  });

  it('completar com R$ 0,00 é recusado e a entrada continua pendente', () => {
    const comPendente = entradaEmKg(SALDO_VAZIO, { id: 1, quilos: 50, preco: PRECO_PENDENTE });

    expect(completarPreco(comPendente, idDeEventoDeTeste(1), reaisPorKgDeTeste(0))).toEqual({
      ok: false,
      erro: { codigo: 'preco_pago_zerado' },
    });
  });
});

describe('D-890 · baixa fora do cocho exige motivo escrito, sem lista de destinos', () => {
  const saldo = entradaEmKg(SALDO_VAZIO, { id: 1, quilos: 250, preco: 2 });

  it('baixa com motivo escrito tira do saldo e não muda o custo médio', () => {
    const depois = valorDe(registrarBaixa(saldo, { quilos: quilosDeTeste(30), motivo: 'Saco rasgado na chuva' }));

    expect(depois.quilos).toBe(220);
    expect(custoMedio(depois)).toBe(2);
  });

  it('baixa sem motivo, ou só com espaços, é recusada', () => {
    for (const motivo of ['', '   ']) {
      expect(registrarBaixa(saldo, { quilos: quilosDeTeste(30), motivo })).toEqual({
        ok: false,
        erro: { codigo: 'baixa_sem_motivo' },
      });
    }
  });

  it('baixa maior que o saldo é recusada com o saldo e o pedido', () => {
    expect(registrarBaixa(saldo, { quilos: quilosDeTeste(250.001), motivo: 'Confinamento' })).toEqual({
      ok: false,
      erro: { codigo: 'baixa_maior_que_o_saldo', saldo: 250, pedido: 250.001 },
    });
  });

  it('baixa de todo o saldo deixa o saldo zerado', () => {
    expect(registrarBaixa(saldo, { quilos: quilosDeTeste(250), motivo: 'Confinamento' })).toMatchObject({
      ok: true,
      valor: { quilos: 0 },
    });
  });

  it('baixa de zero kg é recusada', () => {
    expect(registrarBaixa(saldo, { quilos: quilosDeTeste(0), motivo: 'Confinamento' })).toEqual({
      ok: false,
      erro: { codigo: 'quantidade_invalida', informado: 0 },
    });
  });
});
