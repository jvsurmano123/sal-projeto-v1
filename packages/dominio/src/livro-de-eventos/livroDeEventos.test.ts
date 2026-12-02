import { describe, expect, it } from 'vitest';
import type { IdDeEvento } from '../compartilhado/ids.ts';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { diaDeTeste, idDeEventoDeTeste, instanteDeTeste } from '../testes/index.ts';
import {
  anularLancamento,
  corrigirLancamento,
  fatosQueContam,
  LIVRO_VAZIO,
  refazerFoto,
  registrarFato,
  VERSAO_REGRA_DO_LIVRO_DE_EVENTOS,
  type CabecalhoDoEvento,
  type LancamentoNoLivro,
  type LivroDeEventos,
} from './livroDeEventos.ts';

type Fato = { readonly valor: number };

type ErroDeTeste = { readonly codigo: 'valor_recusado'; readonly valor: number };

function cabecalho(numero: number, dia: string): CabecalhoDoEvento {
  return {
    id: idDeEventoDeTeste(numero),
    diaDoFato: diaDeTeste(dia),
    registradoEm: instanteDeTeste('2026-12-02T10:00:00-03:00'),
    autorId: 'suplementador-1',
  };
}

function valorDe<T>(resultado: Resultado<T, unknown>): T {
  if (!resultado.ok) {
    throw new ErroInterno('esperava sucesso');
  }
  return resultado.valor;
}

function comFatos(...fatos: ReadonlyArray<readonly [number, string, number]>): LivroDeEventos<Fato> {
  return fatos.reduce<LivroDeEventos<Fato>>(
    (livro, [numero, dia, valor]) => registrarFato(livro, { cabecalho: cabecalho(numero, dia), fato: { valor } }),
    LIVRO_VAZIO,
  );
}

function valoresQueContam(livro: LivroDeEventos<Fato>): ReadonlyArray<number> {
  return fatosQueContam(livro).map(({ fato }) => fato.valor);
}

function anotar(foto: ReadonlyArray<number>, fato: Fato): Resultado<ReadonlyArray<number>, ErroDeTeste> {
  if (fato.valor < 0) {
    return falha({ codigo: 'valor_recusado', valor: fato.valor });
  }
  return sucesso([...foto, fato.valor]);
}

function permutacoes<T>(itens: ReadonlyArray<T>): ReadonlyArray<ReadonlyArray<T>> {
  if (itens.length <= 1) {
    return [itens];
  }
  return itens.flatMap((item, indice) =>
    permutacoes([...itens.slice(0, indice), ...itens.slice(indice + 1)]).map((resto) => [item, ...resto]),
  );
}

function idDe(lancamento: LancamentoNoLivro<Fato>): IdDeEvento {
  return lancamento.cabecalho.id;
}

describe('ENG-096 · D-707 · ordem determinística: a mesma lista, em qualquer ordem, dá a mesma foto atual', () => {
  const ORIGINAL = comFatos([1, '2026-12-01', 10], [2, '2026-12-01', 20], [3, '2026-11-30', 30]);
  const COM_CORRECAO = valorDe(
    corrigirLancamento(ORIGINAL, {
      cabecalho: cabecalho(4, '2026-12-02'),
      corrige: idDeEventoDeTeste(1),
      fato: { valor: 11 },
    }),
  );
  const LANCAMENTOS = valorDe(
    anularLancamento(COM_CORRECAO, { cabecalho: cabecalho(5, '2026-12-02'), anula: idDeEventoDeTeste(2) }),
  );

  it('as 120 ordens possíveis de 5 lançamentos (fatos, correção e anulação) dão a mesma foto', () => {
    const fotos = permutacoes(LANCAMENTOS).map((ordem) => refazerFoto(ordem, [], anotar).foto);

    expect(fotos).toHaveLength(120);
    expect(new Set(fotos.map((foto) => foto.join(',')))).toEqual(new Set(['30,11']));
  });

  it('ordena pelo dia do fato e, no mesmo dia, pelo id (uuid v7)', () => {
    expect(valoresQueContam(comFatos([9, '2026-12-01', 90], [7, '2026-12-01', 70], [8, '2026-11-30', 80]))).toEqual([
      80, 70, 90,
    ]);
  });

  it('a foto registra a versão da regra do livro (ENG-027)', () => {
    expect(refazerFoto(LIVRO_VAZIO, [], anotar)).toEqual({
      foto: [],
      recusados: [],
      versaoDaRegra: VERSAO_REGRA_DO_LIVRO_DE_EVENTOS,
    });
  });
});

describe('D-093 · evento atrasado com dia do fato anterior refaz a foto na ordem certa', () => {
  it('o evento do dia 28 que chega depois do evento do dia 30 entra antes dele', () => {
    const antes = comFatos([1, '2026-11-30', 30]);
    const depois = registrarFato(antes, { cabecalho: cabecalho(2, '2026-11-28'), fato: { valor: 28 } });

    expect(refazerFoto(antes, [], anotar).foto).toEqual([30]);
    expect(refazerFoto(depois, [], anotar).foto).toEqual([28, 30]);
  });
});

describe('ENG-090 · o id do evento é a chave de idempotência', () => {
  it('registrar o mesmo evento duas vezes não duplica', () => {
    const uma = comFatos([1, '2026-12-01', 10]);

    expect(registrarFato(uma, { cabecalho: cabecalho(1, '2026-12-01'), fato: { valor: 10 } })).toBe(uma);
  });

  it('reenviar a mesma correção ou a mesma anulação não muda o livro', () => {
    const correcao = { cabecalho: cabecalho(2, '2026-12-01'), corrige: idDeEventoDeTeste(1), fato: { valor: 12 } };
    const corrigido = valorDe(corrigirLancamento(comFatos([1, '2026-12-01', 10]), correcao));
    const anulacao = { cabecalho: cabecalho(3, '2026-12-01'), anula: idDeEventoDeTeste(1) };
    const anulado = valorDe(anularLancamento(corrigido, anulacao));

    expect(corrigirLancamento(corrigido, correcao)).toEqual({ ok: true, valor: corrigido });
    expect(anularLancamento(anulado, anulacao)).toEqual({ ok: true, valor: anulado });
  });
});

describe('D-709 · correção cria evento novo que substitui o original', () => {
  const LIVRO = comFatos([1, '2026-12-01', 10], [2, '2026-12-01', 20]);

  it('a correção substitui o original nas contas e o original continua no livro', () => {
    const corrigido = valorDe(
      corrigirLancamento(LIVRO, {
        cabecalho: cabecalho(3, '2026-12-01'),
        corrige: idDeEventoDeTeste(1),
        fato: { valor: 12 },
      }),
    );

    expect(valoresQueContam(corrigido)).toEqual([20, 12]);
    expect(corrigido.map(idDe)).toEqual([1, 2, 3].map(idDeEventoDeTeste));
  });

  it('a correção pode mudar o dia do fato, e a foto segue o dia corrigido', () => {
    const corrigido = valorDe(
      corrigirLancamento(LIVRO, {
        cabecalho: cabecalho(3, '2026-11-20'),
        corrige: idDeEventoDeTeste(2),
        fato: { valor: 21 },
      }),
    );

    expect(valoresQueContam(corrigido)).toEqual([21, 10]);
  });

  it('corrigir de novo vale a última correção, apontando para o original ou para a correção anterior', () => {
    const primeira = valorDe(
      corrigirLancamento(LIVRO, {
        cabecalho: cabecalho(3, '2026-12-01'),
        corrige: idDeEventoDeTeste(1),
        fato: { valor: 12 },
      }),
    );
    const segunda = valorDe(
      corrigirLancamento(primeira, {
        cabecalho: cabecalho(4, '2026-12-01'),
        corrige: idDeEventoDeTeste(3),
        fato: { valor: 13 },
      }),
    );
    const terceira = valorDe(
      corrigirLancamento(segunda, {
        cabecalho: cabecalho(5, '2026-12-01'),
        corrige: idDeEventoDeTeste(1),
        fato: { valor: 14 },
      }),
    );

    expect(valoresQueContam(segunda)).toEqual([20, 13]);
    expect(valoresQueContam(terceira)).toEqual([20, 14]);
    expect(fatosQueContam(terceira).map(({ lancamentoId }) => lancamentoId)).toEqual([2, 1].map(idDeEventoDeTeste));
  });

  it('corrigir um lançamento que não está no livro é recusado', () => {
    expect(
      corrigirLancamento(LIVRO, {
        cabecalho: cabecalho(3, '2026-12-01'),
        corrige: idDeEventoDeTeste(99),
        fato: { valor: 1 },
      }),
    ).toEqual({ ok: false, erro: { codigo: 'lancamento_nao_encontrado', id: idDeEventoDeTeste(99) } });
  });
});

describe('D-709 · D-336 · anulação tira o evento das contas, mas ele continua no histórico', () => {
  const LIVRO = comFatos([1, '2026-12-01', 10], [2, '2026-12-01', 20]);
  const ANULADO = valorDe(
    anularLancamento(LIVRO, { cabecalho: cabecalho(3, '2026-12-02'), anula: idDeEventoDeTeste(1) }),
  );

  it('o anulado sai das contas e o livro guarda o original e a anulação', () => {
    expect(valoresQueContam(ANULADO)).toEqual([20]);
    expect(ANULADO.map(idDe)).toEqual([1, 2, 3].map(idDeEventoDeTeste));
  });

  it('anular uma correção tira o lançamento inteiro, com o original', () => {
    const corrigido = valorDe(
      corrigirLancamento(LIVRO, {
        cabecalho: cabecalho(3, '2026-12-01'),
        corrige: idDeEventoDeTeste(1),
        fato: { valor: 12 },
      }),
    );
    const anulado = valorDe(
      anularLancamento(corrigido, { cabecalho: cabecalho(4, '2026-12-02'), anula: idDeEventoDeTeste(3) }),
    );

    expect(valoresQueContam(anulado)).toEqual([20]);
  });

  it('corrigir ou anular de novo um lançamento anulado é recusado', () => {
    const erro = { ok: false, erro: { codigo: 'lancamento_anulado', id: idDeEventoDeTeste(1) } };

    expect(
      corrigirLancamento(ANULADO, {
        cabecalho: cabecalho(4, '2026-12-02'),
        corrige: idDeEventoDeTeste(1),
        fato: { valor: 1 },
      }),
    ).toEqual(erro);
    expect(anularLancamento(ANULADO, { cabecalho: cabecalho(4, '2026-12-02'), anula: idDeEventoDeTeste(1) })).toEqual(
      erro,
    );
  });

  it('anular algo que não é lançamento do livro (nem a própria anulação) é recusado', () => {
    expect(anularLancamento(ANULADO, { cabecalho: cabecalho(4, '2026-12-02'), anula: idDeEventoDeTeste(3) })).toEqual({
      ok: false,
      erro: { codigo: 'lancamento_nao_encontrado', id: idDeEventoDeTeste(3) },
    });
  });
});

describe('D-206 · evento que a regra recusa não derruba a foto: fica separado, com o motivo', () => {
  it('o recusado sai da foto, vai para a lista com o erro e os outros continuam valendo', () => {
    const livro = comFatos([1, '2026-12-01', 10], [2, '2026-12-02', -5], [3, '2026-12-03', 30]);

    expect(refazerFoto(livro, [], anotar)).toEqual({
      foto: [10, 30],
      recusados: [{ eventoId: idDeEventoDeTeste(2), erro: { codigo: 'valor_recusado', valor: -5 } }],
      versaoDaRegra: VERSAO_REGRA_DO_LIVRO_DE_EVENTOS,
    });
  });
});
