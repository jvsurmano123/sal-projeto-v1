import { describe, expect, it } from 'vitest';
import type { PayloadsDoCampo } from '../campo/lancamento.ts';
import { IDS_DO_CAMPO as I, pacoteDoCampoDeTeste } from '../testes/index.ts';
import { corrigirDistribuicaoNoPacote, efeitosDaCorrecaoDaDistribuicao } from './correcaoDaDistribuicao.ts';

const ORIGINAL: PayloadsDoCampo['distribuicao'] = {
  cochoId: I.cochoBuriti,
  loteId: I.loteGarrotes,
  suplementoId: I.mineral,
  sacos: 6,
  instrucaoSacos: 2,
  modo: 'hoje',
  detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
};

function corrigido(sacos: number) {
  const resultado = corrigirDistribuicaoNoPacote(pacoteDoCampoDeTeste(), {
    tipo: 'corrigir',
    original: ORIGINAL,
    vigentes: ORIGINAL.sacos,
    sacos,
  });
  if (!resultado.ok) throw new Error(resultado.erro.codigo);
  return resultado.valor;
}

function restantes(pacote: ReturnType<typeof pacoteDoCampoDeTeste>) {
  return pacote.camadas.map(({ sacosRestantes }) => sacosRestantes);
}

describe('D-951 · aceitar a sugestão refaz o saldo de produto pronto pela diferença de sacos', () => {
  it('o pacote de teste parte de 12 sacos: 4 na camada de outubro e 8 na de novembro', () => {
    const pacote = pacoteDoCampoDeTeste();
    expect(pacote.suplementos[0]?.sacos).toBe(12);
    expect(restantes(pacote)).toEqual([4, 8]);
  });

  it('sacos a mais saem do saldo pela camada mais antiga, como na distribuição', () => {
    const pacote = corrigido(9);
    expect(pacote.suplementos[0]?.sacos).toBe(9);
    expect(restantes(pacote)).toEqual([1, 8]);
  });

  it('sacos a menos voltam ao saldo e às camadas mais recentes que foram consumidas', () => {
    const pacote = corrigido(2);
    expect(pacote.suplementos[0]?.sacos).toBe(16);
    expect(restantes(pacote)).toEqual([6, 10]);
  });

  it('o mesmo valor não muda o saldo', () => {
    expect(corrigido(6)).toEqual(pacoteDoCampoDeTeste());
  });

  it('anular o repetido devolve todos os sacos do lançamento', () => {
    const resultado = corrigirDistribuicaoNoPacote(pacoteDoCampoDeTeste(), {
      tipo: 'anular',
      original: ORIGINAL,
      vigentes: ORIGINAL.sacos,
    });
    if (!resultado.ok) throw new Error(resultado.erro.codigo);
    expect(resultado.valor.suplementos[0]?.sacos).toBe(18);
    expect(restantes(resultado.valor)).toEqual([8, 10]);
  });

  it.each([
    [0, 'sacos_invalidos'],
    [1.5, 'sacos_invalidos'],
    [19, 'produto_pronto_insuficiente'],
  ])('corrigir para %s sacos é recusado com %s', (sacos, codigo) => {
    const resultado = corrigirDistribuicaoNoPacote(pacoteDoCampoDeTeste(), {
      tipo: 'corrigir',
      original: ORIGINAL,
      vigentes: ORIGINAL.sacos,
      sacos,
    });
    expect(resultado.ok ? null : resultado.erro.codigo).toBe(codigo);
  });

  it('os efeitos levam só o saldo e as camadas que mudaram', () => {
    const efeitos = efeitosDaCorrecaoDaDistribuicao(pacoteDoCampoDeTeste(), {
      tipo: 'corrigir',
      original: ORIGINAL,
      vigentes: 6,
      sacos: 9,
    });
    if (!efeitos.ok) throw new Error(efeitos.erro.codigo);
    expect(efeitos.valor.suplementos).toEqual([{ id: I.mineral, sacos: 9 }]);
    expect(efeitos.valor.camadas.map(({ sacosRestantes }) => sacosRestantes)).toEqual([1]);
    expect(efeitos.valor.lotes).toEqual([]);
    expect(efeitos.valor.insumos).toEqual([]);
  });

  it('suplemento sem produto pronto controlado não mexe no saldo', () => {
    const efeitos = efeitosDaCorrecaoDaDistribuicao(pacoteDoCampoDeTeste(), {
      tipo: 'corrigir',
      original: { ...ORIGINAL, suplementoId: I.semPeso },
      vigentes: 6,
      sacos: 2,
    });
    if (!efeitos.ok) throw new Error(efeitos.erro.codigo);
    expect(efeitos.valor.suplementos).toEqual([]);
    expect(efeitos.valor.camadas).toEqual([]);
  });

  it('suplemento fora do pacote é recusado', () => {
    const efeitos = efeitosDaCorrecaoDaDistribuicao(pacoteDoCampoDeTeste(), {
      tipo: 'corrigir',
      original: { ...ORIGINAL, suplementoId: 'outro' },
      vigentes: 6,
      sacos: 2,
    });
    expect(efeitos.ok ? null : efeitos.erro.codigo).toBe('suplemento_nao_encontrado');
  });

  it('a diferença conta a partir do valor vigente: corrigir para 9 o que já vale 9 não baixa outra vez', () => {
    const resultado = corrigirDistribuicaoNoPacote(pacoteDoCampoDeTeste(), {
      tipo: 'corrigir',
      original: ORIGINAL,
      vigentes: 9,
      sacos: 9,
    });
    expect(resultado).toEqual({ ok: true, valor: pacoteDoCampoDeTeste() });
  });

  it('anular depois de uma correção devolve os sacos vigentes, não os do original', () => {
    const resultado = corrigirDistribuicaoNoPacote(pacoteDoCampoDeTeste(), {
      tipo: 'anular',
      original: ORIGINAL,
      vigentes: 4,
    });
    if (!resultado.ok) throw new Error(resultado.erro.codigo);
    expect(resultado.valor.suplementos[0]?.sacos).toBe(16);
  });
});
