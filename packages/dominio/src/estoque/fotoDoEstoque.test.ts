import { describe, expect, expectTypeOf, it } from 'vitest';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import type { Resultado } from '../compartilhado/resultado.ts';
import {
  anularEvento,
  corrigirEvento,
  LIVRO_VAZIO,
  refazerFoto,
  registrarEvento,
  type CabecalhoDoEvento,
  type LivroDeEventos,
} from '../livro-de-eventos/index.ts';
import { criarSacos, SEM_PLANO, type Sacos } from '../nutricao/index.ts';
import {
  diaDeTeste,
  idDeEventoDeTeste,
  instanteDeTeste,
  pesoDoSacoDeTeste,
  quilosDeTeste,
  reaisPorKgDeTeste,
} from '../testes/index.ts';
import type { VersaoDaFormula } from './batida.ts';
import { contarEstoque } from './contagem.ts';
import {
  aplicarEventoDoEstoque,
  FOTO_DO_ESTOQUE_VAZIA,
  type EventoDoEstoque,
  type FotoDoEstoque,
} from './fotoDoEstoque.ts';
import { custoMedio, PRECO_PENDENTE, SALDO_VAZIO } from './saldoDoInsumo.ts';

function valorDe<T>(resultado: Resultado<T, unknown>): T {
  if (!resultado.ok) {
    throw new ErroInterno('esperava sucesso');
  }
  return resultado.valor;
}

function sacos(quantidade: number): Sacos {
  return valorDe(criarSacos(quantidade));
}

function cabecalho(numero: number, dia: string): CabecalhoDoEvento {
  return {
    id: idDeEventoDeTeste(numero),
    diaDoFato: diaDeTeste(dia),
    registradoEm: instanteDeTeste('2026-12-02T10:00:00-03:00'),
    autorId: 'suplementador-1',
  };
}

function entradaEmKg(insumoId: string, quilos: number, numero: number): EventoDoEstoque {
  return {
    tipo: 'entrada_de_estoque',
    payloadVersao: 1,
    insumoId,
    entrada: {
      entradaId: idDeEventoDeTeste(numero),
      embalagens: quilos,
      embalagem: { nome: 'kg', peso: pesoDoSacoDeTeste(1) },
      preco: reaisPorKgDeTeste(2),
    },
  };
}

function livroCom(
  ...eventos: ReadonlyArray<readonly [number, string, EventoDoEstoque]>
): LivroDeEventos<EventoDoEstoque> {
  return eventos.reduce<LivroDeEventos<EventoDoEstoque>>(
    (livro, [numero, dia, fato]) => registrarEvento(livro, { cabecalho: cabecalho(numero, dia), fato }),
    LIVRO_VAZIO,
  );
}

function fotoDe(livro: LivroDeEventos<EventoDoEstoque>): FotoDoEstoque {
  return refazerFoto(livro, FOTO_DO_ESTOQUE_VAZIA, aplicarEventoDoEstoque).foto;
}

const FORMULA = (versao: number, quilosDeNucleo: number): VersaoDaFormula => ({
  versao,
  vigenteDesde: diaDeTeste('2026-11-01'),
  ingredientes: [{ insumoId: 'nucleo', quilosPorSaco: quilosDeTeste(quilosDeNucleo) }],
});

function batida(versao: number, quantidade: number): EventoDoEstoque {
  return {
    tipo: 'batida',
    payloadVersao: 1,
    suplemento: 'Mineral Máxima',
    formula: FORMULA(versao, 5),
    sacos: sacos(quantidade),
  };
}

const DISTRIBUICAO_DE_10_SACOS: EventoDoEstoque = {
  tipo: 'distribuicao',
  payloadVersao: 1,
  loteId: 'lote-garrotes',
  cochoId: 'cocho-12',
  suplemento: 'Mineral Máxima',
  sacos: sacos(10),
  sacosDaInstrucao: SEM_PLANO,
};

describe('D-707 · D-093 · a foto do estoque é refeita pelo livro de eventos, na ordem do dia do fato', () => {
  it('a entrada do dia 01 que chega depois da baixa do dia 03 entra antes: a baixa não é recusada e o saldo fica 220 kg', () => {
    const livro = livroCom(
      [
        2,
        '2026-12-03',
        {
          tipo: 'baixa_de_estoque',
          payloadVersao: 1,
          insumoId: 'sal',
          baixa: { quilos: quilosDeTeste(30), motivo: 'Saco rasgado' },
        },
      ],
      [1, '2026-12-01', entradaEmKg('sal', 250, 1)],
    );

    const refeita = refazerFoto(livro, FOTO_DO_ESTOQUE_VAZIA, aplicarEventoDoEstoque);

    expect(refeita.recusados).toEqual([]);
    expect(refeita.foto.insumos['sal']?.quilos).toBe(220);
  });

  it('a batida v2 atrasada vira a camada mais antiga e a distribuição consome dela primeiro (D-309)', () => {
    const livro = livroCom(
      [1, '2026-11-01', entradaEmKg('nucleo', 1000, 1)],
      [3, '2026-12-05', batida(3, 40)],
      [4, '2026-12-06', DISTRIBUICAO_DE_10_SACOS],
      [2, '2026-12-02', batida(2, 6)],
    );

    expect(fotoDe(livro).produtosProntos['Mineral Máxima']?.camadas).toEqual([
      { versaoDaFormula: 3, sacos: 36, produzidaEm: diaDeTeste('2026-12-05') },
    ]);
    expect(fotoDe(livro).insumos['nucleo']?.quilos).toBe(770);
  });

  it('distribuição sem produto pronto fica recusada com o motivo, sem derrubar o resto da foto', () => {
    const refeita = refazerFoto(
      livroCom([1, '2026-12-01', entradaEmKg('sal', 100, 1)], [2, '2026-12-02', DISTRIBUICAO_DE_10_SACOS]),
      FOTO_DO_ESTOQUE_VAZIA,
      aplicarEventoDoEstoque,
    );

    expect(refeita.foto.insumos['sal']?.quilos).toBe(100);
    expect(refeita.recusados).toEqual([
      { eventoId: idDeEventoDeTeste(2), erro: { codigo: 'produto_pronto_insuficiente', pedido: 10, disponivel: 0 } },
    ]);
  });
});

describe('D-113 · batida sem ingrediente no estoque fica recusada com o que falta', () => {
  it('batida de 40 sacos sem núcleo no estoque é recusada e não cria camada', () => {
    const refeita = refazerFoto(
      livroCom([1, '2026-12-02', batida(3, 40)]),
      FOTO_DO_ESTOQUE_VAZIA,
      aplicarEventoDoEstoque,
    );

    expect(refeita.foto).toEqual(FOTO_DO_ESTOQUE_VAZIA);
    expect(refeita.recusados).toEqual([
      {
        eventoId: idDeEventoDeTeste(1),
        erro: {
          codigo: 'ingrediente_insuficiente',
          faltas: [{ insumoId: 'nucleo', necessario: 200, disponivel: 0 }],
        },
      },
    ]);
  });
});

describe('D-709 · correção e anulação refazem o saldo', () => {
  const LIVRO = livroCom([1, '2026-12-01', entradaEmKg('sal', 250, 1)], [2, '2026-12-02', entradaEmKg('sal', 100, 2)]);

  it('corrigir a entrada de 100 kg para 50 kg deixa 300 kg', () => {
    const corrigido = valorDe(
      corrigirEvento(LIVRO, {
        cabecalho: cabecalho(3, '2026-12-02'),
        corrige: idDeEventoDeTeste(2),
        fato: entradaEmKg('sal', 50, 2),
      }),
    );

    expect(fotoDe(corrigido).insumos['sal']?.quilos).toBe(300);
  });

  it('anular a entrada de 100 kg deixa 250 kg', () => {
    const anulado = valorDe(
      anularEvento(LIVRO, { cabecalho: cabecalho(3, '2026-12-03'), anula: idDeEventoDeTeste(2) }),
    );

    expect(fotoDe(anulado).insumos['sal']?.quilos).toBe(250);
  });
});

describe('D-870 · D-326 · D-055 · preço completado e ajuste aprovado também são eventos', () => {
  it('a entrada sem preço fica pendente e o evento de preço completado entra no custo médio', () => {
    const semPreco: EventoDoEstoque = {
      tipo: 'entrada_de_estoque',
      payloadVersao: 1,
      insumoId: 'sal',
      entrada: {
        entradaId: idDeEventoDeTeste(1),
        embalagens: 100,
        embalagem: { nome: 'kg', peso: pesoDoSacoDeTeste(1) },
        preco: PRECO_PENDENTE,
      },
    };
    const livro = livroCom(
      [1, '2026-12-01', semPreco],
      [
        2,
        '2026-12-03',
        {
          tipo: 'preco_completado',
          payloadVersao: 1,
          insumoId: 'sal',
          entradaId: idDeEventoDeTeste(1),
          preco: reaisPorKgDeTeste(2.5),
        },
      ],
    );

    expect(custoMedio(fotoDe(livro).insumos['sal'] ?? SALDO_VAZIO)).toBe(2.5);
  });

  it('o ajuste aprovado aplica a diferença da contagem', () => {
    const saldoNoAparelho =
      fotoDe(livroCom([1, '2026-12-01', entradaEmKg('sal', 250, 1)])).insumos['sal'] ?? SALDO_VAZIO;
    const contagem = contarEstoque(saldoNoAparelho, {
      quilosContados: quilosDeTeste(240),
      contadoEm: diaDeTeste('2026-12-02'),
    });
    if (contagem.tipo !== 'ajuste') {
      throw new ErroInterno('esperava ajuste');
    }
    const livro = livroCom(
      [1, '2026-12-01', entradaEmKg('sal', 250, 1)],
      [2, '2026-12-02', { tipo: 'ajuste_aprovado', payloadVersao: 1, insumoId: 'sal', ajuste: contagem }],
    );

    expect(fotoDe(livro).insumos['sal']?.quilos).toBe(240);
  });

  it('baixa de um insumo sem saldo é recusada com o motivo', () => {
    const refeita = refazerFoto(
      livroCom([
        1,
        '2026-12-01',
        {
          tipo: 'baixa_de_estoque',
          payloadVersao: 1,
          insumoId: 'milho',
          baixa: { quilos: quilosDeTeste(1), motivo: 'Uso' },
        },
      ]),
      FOTO_DO_ESTOQUE_VAZIA,
      aplicarEventoDoEstoque,
    );

    expect(refeita.recusados).toEqual([
      { eventoId: idDeEventoDeTeste(1), erro: { codigo: 'baixa_maior_que_o_saldo', saldo: 0, pedido: 1 } },
    ]);
  });
});

describe('ENG-222 · ENG-022 · cada tipo de evento do estoque é tratado no switch exaustivo', () => {
  it('os tipos de evento do estoque são exatamente estes seis', () => {
    expectTypeOf<EventoDoEstoque['tipo']>().toEqualTypeOf<
      'entrada_de_estoque' | 'preco_completado' | 'baixa_de_estoque' | 'ajuste_aprovado' | 'batida' | 'distribuicao'
    >();
  });
});
