import { describe, expect, it } from 'vitest';
import { HOJE_NO_CAMPO, IDS_DO_CAMPO as I, lancamentoDeTeste, pacoteDoCampoDeTeste } from '../testes/index.ts';
import { aplicarLancamento } from './aplicarLancamento.ts';
import { cabecasDoLote } from './apoio.ts';
import type { FatoDoCampo, LinhaQueEntra, PayloadsDoCampo } from './lancamento.ts';
import type { LoteDoCampo, PacoteDoCampo } from './pacoteDoCampo.ts';

type LinhaDeNascimento = PayloadsDoCampo['nascimento']['linhas'][number];
type LinhaDePesagem = PayloadsDoCampo['pesagem']['linhas'][number];
type LinhaDeMudanca = PayloadsDoCampo['mudanca_categoria']['linhas'][number];

const LINHA_NASCIMENTO: LinhaDeNascimento = {
  sexo: 'femea',
  racaId: I.nelore,
  racaFazendaId: null,
  cabecas: 1,
};

const NASCIMENTO: PayloadsDoCampo['nascimento'] = {
  loteId: I.loteVacas,
  linhas: [LINHA_NASCIMENTO],
  observacao: null,
};

const MORTE: PayloadsDoCampo['morte'] = {
  loteId: I.loteGarrotes,
  composicaoId: I.linhaGarrotes,
  cabecas: 1,
  causaId: I.raiva,
  descricao: null,
  observacao: null,
};

const LINHA_PESAGEM: LinhaDePesagem = {
  composicaoId: I.linhaGarrotes,
  pesoMedioKg: 300,
  animaisPesados: 1,
};

const PESAGEM: PayloadsDoCampo['pesagem'] = {
  loteId: I.loteGarrotes,
  linhas: [LINHA_PESAGEM],
};

const LINHA_MUDANCA: LinhaDeMudanca = {
  composicaoId: I.linhaGarrotes,
  cabecas: 1,
  categoriaParaId: I.boiMagro,
};

const MUDANCA: PayloadsDoCampo['mudanca_categoria'] = {
  loteId: I.loteGarrotes,
  linhas: [LINHA_MUDANCA],
};

const LINHA_COMPRADA: LinhaQueEntra = {
  categoriaId: I.garrote,
  sexo: 'macho',
  era: '2025-07-01',
  racaId: null,
  racaFazendaId: null,
  cabecas: 20,
  pesoMedioKg: 220,
};

const COMPRA: PayloadsDoCampo['compra'] = {
  loteId: null,
  novoNome: 'Comprados',
  pastoId: I.pastoIpe,
  linhas: [LINHA_COMPRADA],
  gta: null,
};

function aplicar(fato: FatoDoCampo, pacote = pacoteDoCampoDeTeste()) {
  return aplicarLancamento(pacote, lancamentoDeTeste(fato), HOJE_NO_CAMPO);
}

function codigo(fato: FatoDoCampo, pacote = pacoteDoCampoDeTeste()): string {
  const aplicado = aplicar(fato, pacote);
  return aplicado.ok ? 'aceito' : aplicado.erro.codigo;
}

function depois(fato: FatoDoCampo, pacote = pacoteDoCampoDeTeste()): PacoteDoCampo {
  const aplicado = aplicar(fato, pacote);
  if (!aplicado.ok) throw new Error(aplicado.erro.codigo);
  return aplicado.valor;
}

function lote(pacote: PacoteDoCampo, id: string): LoteDoCampo {
  const achado = pacote.lotes.find((atual) => atual.id === id);
  if (achado === undefined) throw new Error('lote_ausente');
  return achado;
}

describe('D-333 · o nascimento no campo valida lote, categoria, cabeças e raça', () => {
  it('recusa lote inexistente e lote sem linhas', () => {
    expect(codigo({ tipo: 'nascimento', payload: { ...NASCIMENTO, loteId: 'x' } })).toBe('lote_nao_encontrado');
    expect(codigo({ tipo: 'nascimento', payload: { ...NASCIMENTO, linhas: [] } })).toBe('sem_itens');
  });

  it('recusa sexo sem categoria e cabeças inválidas', () => {
    const categorias = pacoteDoCampoDeTeste().categorias.filter(({ id }) => id !== I.bezerra);
    expect(codigo({ tipo: 'nascimento', payload: NASCIMENTO }, pacoteDoCampoDeTeste({ categorias }))).toBe(
      'categoria_nao_encontrada',
    );
    const semCabecas = { ...NASCIMENTO, linhas: [{ ...LINHA_NASCIMENTO, cabecas: 0 }] };
    expect(codigo({ tipo: 'nascimento', payload: semCabecas })).toBe('cabecas_invalidas');
  });

  it('recusa raça que o aparelho não conhece', () => {
    const semRaca = { ...NASCIMENTO, linhas: [{ ...LINHA_NASCIMENTO, racaId: 'x' }] };
    expect(codigo({ tipo: 'nascimento', payload: semRaca })).toBe('raca_nao_encontrada');
  });
});

describe('D-334 · a morte e a pesagem validam o que sai e o que é medido', () => {
  it('recusa causa desconhecida', () => {
    expect(codigo({ tipo: 'morte', payload: { ...MORTE, causaId: 'x' } })).toBe('causa_nao_encontrada');
  });

  it('recusa pesagem de lote inexistente, sem linhas, com peso zero ou amostra vazia', () => {
    expect(codigo({ tipo: 'pesagem', payload: { ...PESAGEM, loteId: 'x' } })).toBe('lote_nao_encontrado');
    expect(codigo({ tipo: 'pesagem', payload: { ...PESAGEM, linhas: [] } })).toBe('sem_itens');
    const zero = { ...PESAGEM, linhas: [{ ...LINHA_PESAGEM, pesoMedioKg: 0 }] };
    expect(codigo({ tipo: 'pesagem', payload: zero })).toBe('peso_invalido');
    const semAnimais = { ...PESAGEM, linhas: [{ ...LINHA_PESAGEM, animaisPesados: 0 }] };
    expect(codigo({ tipo: 'pesagem', payload: semAnimais })).toBe('cabecas_invalidas');
  });

  it('recusa linha desconhecida e não retrocede a pesagem já registrada', () => {
    const desconhecida = { ...PESAGEM, linhas: [{ ...LINHA_PESAGEM, composicaoId: 'x' }] };
    expect(codigo({ tipo: 'pesagem', payload: desconhecida })).toBe('linha_nao_encontrada');
    const base = pacoteDoCampoDeTeste();
    const lotes = base.lotes.map((atual) =>
      atual.id === I.loteSul
        ? {
            ...atual,
            composicao: atual.composicao.map((linha) => ({
              ...linha,
              pesoMedioKg: 250,
              pesoDia: '2026-12-10',
            })),
          }
        : atual,
    );
    const pacote = depois(
      {
        tipo: 'pesagem',
        payload: { loteId: I.loteSul, linhas: [{ composicaoId: I.linhaSul, pesoMedioKg: 300, animaisPesados: 1 }] },
      },
      pacoteDoCampoDeTeste({ lotes }),
    );
    expect(lote(pacote, I.loteSul).composicao[0]).toMatchObject({ pesoMedioKg: 250, pesoDia: '2026-12-10' });
  });
});

describe('D-070 · a mudança de categoria valida lote, destino, linha e categoria', () => {
  it('recusa lote inexistente e destino inexistente', () => {
    expect(codigo({ tipo: 'mudanca_categoria', payload: { ...MUDANCA, loteId: 'x' } })).toBe('lote_nao_encontrado');
    expect(
      codigo({ tipo: 'desmama', payload: { ...MUDANCA, loteDestinoId: 'x', novoNome: null } }),
    ).toBe('destino_invalido');
  });

  it('recusa cabeças acima do lote, linha desconhecida e categoria desconhecida', () => {
    const acima = { ...MUDANCA, linhas: [{ ...LINHA_MUDANCA, cabecas: 101 }] };
    expect(codigo({ tipo: 'mudanca_categoria', payload: acima })).toBe('cabecas_acima_do_lote');
    const semLinha = { ...MUDANCA, linhas: [{ ...LINHA_MUDANCA, composicaoId: 'x' }] };
    expect(codigo({ tipo: 'mudanca_categoria', payload: semLinha })).toBe('linha_nao_encontrada');
    const semCategoria = { ...MUDANCA, linhas: [{ ...LINHA_MUDANCA, categoriaParaId: 'x' }] };
    expect(codigo({ tipo: 'mudanca_categoria', payload: semCategoria })).toBe('categoria_nao_encontrada');
  });
});

describe('D-071 · a compra valida pasto, linha, categoria, sexo, cabeças, peso e raça', () => {
  it.each([
    [{ pastoId: 'x' }, 'pasto_nao_encontrado'],
    [{ linhas: [] }, 'sem_itens'],
    [{ linhas: [{ ...LINHA_COMPRADA, categoriaId: 'x' }] }, 'categoria_nao_encontrada'],
    [{ linhas: [{ ...LINHA_COMPRADA, sexo: 'femea' as const }] }, 'sexo_nao_confere'],
    [{ linhas: [{ ...LINHA_COMPRADA, cabecas: 0 }] }, 'cabecas_invalidas'],
    [{ linhas: [{ ...LINHA_COMPRADA, pesoMedioKg: 0 }] }, 'peso_invalido'],
    [{ linhas: [{ ...LINHA_COMPRADA, racaId: 'x' }] }, 'raca_nao_encontrada'],
  ])('recusa %j com %s', (mudanca, esperado) => {
    expect(codigo({ tipo: 'compra', payload: { ...COMPRA, ...mudanca } })).toBe(esperado);
  });

  it('soma no lote existente e recusa lote inexistente', () => {
    const pacote = depois({ tipo: 'compra', payload: { ...COMPRA, loteId: I.loteSul } });
    expect(cabecasDoLote(lote(pacote, I.loteSul))).toBe(70);
    expect(codigo({ tipo: 'compra', payload: { ...COMPRA, loteId: 'x' } })).toBe('lote_nao_encontrado');
  });

  it('exige nome do lote novo e guarda o peso sem dia quando não foi pesado', () => {
    expect(codigo({ tipo: 'compra', payload: { ...COMPRA, novoNome: ' ' } })).toBe('nome_obrigatorio');
    const pacote = depois({
      tipo: 'compra',
      payload: { ...COMPRA, linhas: [{ ...LINHA_COMPRADA, pesoMedioKg: null }] },
    });
    expect(pacote.lotes.at(-1)?.composicao[0]).toMatchObject({ pesoMedioKg: null, pesoDia: null });
  });
});

describe('D-073 · venda e abate recusam peso inválido e lote inexistente', () => {
  const LINHAS = [{ composicaoId: I.linhaGarrotes, cabecas: 1 }];

  it('recusa abate com peso vivo zero ou negativo', () => {
    const abate = { loteId: I.loteGarrotes, linhas: LINHAS, pesoCarcacaKg: 1, gta: null };
    expect(codigo({ tipo: 'abate', payload: { ...abate, pesoVivoKg: 0 } })).toBe('peso_invalido');
    expect(codigo({ tipo: 'abate', payload: { ...abate, pesoVivoKg: -1 } })).toBe('peso_invalido');
  });

  it('recusa venda com peso inválido e lote inexistente', () => {
    expect(
      codigo({ tipo: 'venda', payload: { loteId: I.loteGarrotes, linhas: LINHAS, pesoVivoKg: -1, gta: null } }),
    ).toBe('peso_invalido');
    expect(
      codigo({ tipo: 'venda', payload: { loteId: 'x', linhas: LINHAS, pesoVivoKg: null, gta: null } }),
    ).toBe('lote_nao_encontrado');
  });
});
