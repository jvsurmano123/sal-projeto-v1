import { describe, expect, it } from 'vitest';
import { cabecasDeTeste, fracaoDeTeste, pesoMedioDeTeste, tamanhoMaximoDeLoteDeTeste } from '../testes/index.ts';
import type { CategoriaAnimal, CategoriaDoLote } from './categoriaAnimal.ts';
import type { ComposicaoDoLote, LinhaDaComposicao } from './composicaoDoLote.ts';
import { avaliarTamanhoDoLote, classeDoLote, percentualDeLotesAdequados } from './tamanhoDoLote.ts';
import type { ClasseDeTamanhoDeLote } from './tamanhoMaximoDeLote.ts';

const TAMANHO_MAXIMO_DA_VERSAO_1 = tamanhoMaximoDeLoteDeTeste({
  bezerros: 240,
  garrotes: 120,
  engorda: 80,
  bezerras: 360,
  novilhas_vacas: 180,
});

const META_DE_LOTES_ADEQUADOS = fracaoDeTeste(0.97);

function linha(categoria: CategoriaDoLote, cabecas: number): LinhaDaComposicao {
  return { categoria, cabecas: cabecasDeTeste(cabecas) };
}

function lote(categoria: CategoriaDoLote, cabecas: number): ComposicaoDoLote {
  return [linha(categoria, cabecas)];
}

describe('D-918 · classeDoLote pela categoria do próprio lote (mapeamento proposto, confirmado pelo dono no PR)', () => {
  it.each<[CategoriaAnimal, ClasseDeTamanhoDeLote]>([
    ['bezerro_mamando', 'bezerros'],
    ['bezerro_desmamado', 'bezerros'],
    ['garrote', 'garrotes'],
    ['tourinho', 'garrotes'],
    ['boi_magro', 'engorda'],
    ['boi_terminacao', 'engorda'],
    ['touro', 'engorda'],
    ['touro_descarte', 'engorda'],
    ['rufiao', 'engorda'],
    ['bezerra_mamando', 'bezerras'],
    ['bezerra_desmamada', 'bezerras'],
    ['novilha', 'novilhas_vacas'],
    ['novilha_erada', 'novilhas_vacas'],
    ['vaca_solteira', 'novilhas_vacas'],
    ['vaca_prenhe', 'novilhas_vacas'],
    ['vaca_com_cria', 'novilhas_vacas'],
    ['primipara', 'novilhas_vacas'],
    ['vaca_descarte', 'novilhas_vacas'],
  ])('%s → %s', (categoria, classe) => {
    expect(classeDoLote(lote(categoria, 50))).toEqual({ classe, avisos: [] });
  });

  it('não usa o peso (corrige P-12): garrotes pesados de 420 kg continuam garrotes', () => {
    expect(classeDoLote([{ ...linha('garrote', 60), pesoMedio: pesoMedioDeTeste(420, 'pesagem') }])).toEqual({
      classe: 'garrotes',
      avisos: [],
    });
  });

  it('lote com várias categorias usa a de mais cabeças, somando as linhas da mesma categoria', () => {
    expect(classeDoLote([linha('boi_magro', 50), linha('garrote', 40), linha('garrote', 30)])).toEqual({
      classe: 'garrotes',
      avisos: [],
    });
  });

  it('a soma é por categoria, não por classe: 50 bois magros vencem 40 garrotes + 30 tourinhos', () => {
    expect(classeDoLote([linha('garrote', 40), linha('tourinho', 30), linha('boi_magro', 50)])).toEqual({
      classe: 'engorda',
      avisos: [],
    });
  });

  it('empate de cabeças fica com a categoria que aparece primeiro na composição', () => {
    expect(classeDoLote([linha('vaca_com_cria', 40), linha('bezerro_mamando', 40)])).toEqual({
      classe: 'novilhas_vacas',
      avisos: [],
    });
  });

  it('composição vazia não tem classe', () => {
    expect(classeDoLote([])).toEqual({ classe: 'sem_classe', avisos: [] });
  });
});

describe('D-906 · D-918 · categoria técnica a_revisar não tem classe', () => {
  it('lote só com a_revisar fica sem classe e devolve o aviso', () => {
    expect(classeDoLote(lote('a_revisar', 90))).toEqual({
      classe: 'sem_classe',
      avisos: [{ codigo: 'categoria_a_revisar', cabecas: 90 }],
    });
  });

  it('a_revisar com mais cabeças deixa o lote sem classe', () => {
    expect(classeDoLote([linha('a_revisar', 90), linha('garrote', 10)])).toEqual({
      classe: 'sem_classe',
      avisos: [{ codigo: 'categoria_a_revisar', cabecas: 90 }],
    });
  });

  it('a_revisar com menos cabeças não muda a classe, mas o aviso aparece', () => {
    expect(classeDoLote([linha('a_revisar', 5), linha('garrote', 100)])).toEqual({
      classe: 'garrotes',
      avisos: [{ codigo: 'categoria_a_revisar', cabecas: 5 }],
    });
  });
});

describe('D-918 · CD-19 · avaliarTamanhoDoLote pela categoria: limite da classe e folga = limite − cabeças', () => {
  it.each<{
    categoria: CategoriaAnimal;
    cabecas: number;
    classe: ClasseDeTamanhoDeLote;
    limite: number;
    folga: number;
  }>([
    { categoria: 'garrote', cabecas: 126, classe: 'garrotes', limite: 120, folga: -6 },
    { categoria: 'bezerro_desmamado', cabecas: 111, classe: 'bezerros', limite: 240, folga: 129 },
    { categoria: 'garrote', cabecas: 75, classe: 'garrotes', limite: 120, folga: 45 },
    { categoria: 'boi_terminacao', cabecas: 87, classe: 'engorda', limite: 80, folga: -7 },
  ])('$cabecas $categoria → limite $limite, folga $folga', ({ categoria, cabecas, classe, limite, folga }) => {
    expect(avaliarTamanhoDoLote(lote(categoria, cabecas), TAMANHO_MAXIMO_DA_VERSAO_1)).toEqual({
      situacao: 'avaliado',
      classe,
      cabecas,
      limite,
      folga,
      acimaDoLimite: folga < 0,
      avisos: [],
    });
  });

  it('lote exatamente no limite não está acima: 120 garrotes, folga 0', () => {
    expect(avaliarTamanhoDoLote(lote('garrote', 120), TAMANHO_MAXIMO_DA_VERSAO_1)).toMatchObject({
      folga: 0,
      acimaDoLimite: false,
    });
  });

  it('as cabeças são as do lote inteiro, não só as da categoria dominante', () => {
    expect(
      avaliarTamanhoDoLote([linha('boi_magro', 60), linha('garrote', 30)], TAMANHO_MAXIMO_DA_VERSAO_1),
    ).toMatchObject({ classe: 'engorda', cabecas: 90, limite: 80, folga: -10, acimaDoLimite: true });
  });

  it('D-048 · usa o tamanho máximo recebido: garrotes ajustado para 150 deixa 126 garrotes com folga +24', () => {
    const ajustado = tamanhoMaximoDeLoteDeTeste({ ...TAMANHO_MAXIMO_DA_VERSAO_1, garrotes: 150 });

    expect(avaliarTamanhoDoLote(lote('garrote', 126), ajustado)).toMatchObject({
      limite: 150,
      folga: 24,
      acimaDoLimite: false,
    });
  });

  it('lote sem classe não é avaliado e leva o aviso', () => {
    expect(avaliarTamanhoDoLote(lote('a_revisar', 90), TAMANHO_MAXIMO_DA_VERSAO_1)).toEqual({
      situacao: 'sem_classe',
      cabecas: 90,
      avisos: [{ codigo: 'categoria_a_revisar', cabecas: 90 }],
    });
  });
});

describe('D-918 · CD-20 · percentualDeLotesAdequados = 1 − lotes acima do limite ÷ lotes avaliados', () => {
  const LOTES_DA_COPIA = [
    lote('garrote', 126),
    lote('garrote', 20),
    lote('bezerro_desmamado', 111),
    lote('bezerra_desmamada', 20),
    lote('novilha', 8),
    lote('garrote', 75),
    lote('boi_terminacao', 87),
  ].map((composicao) => avaliarTamanhoDoLote(composicao, TAMANHO_MAXIMO_DA_VERSAO_1));

  it('2 de 7 acima do limite → 71,4%, abaixo da meta de 97%', () => {
    const resultado = percentualDeLotesAdequados(LOTES_DA_COPIA, META_DE_LOTES_ADEQUADOS);

    expect(resultado).toMatchObject({
      ok: true,
      valor: { abaixoDaMeta: true, lotesAvaliados: 7, lotesAcimaDoLimite: 2, lotesSemClasse: 0 },
    });
    expect(resultado.ok && resultado.valor.percentual).toBeCloseTo(0.714286, 6);
  });

  it('todos dentro do limite → 100%, na meta', () => {
    const lotes = [lote('garrote', 100), lote('novilha', 180)].map((composicao) =>
      avaliarTamanhoDoLote(composicao, TAMANHO_MAXIMO_DA_VERSAO_1),
    );

    expect(percentualDeLotesAdequados(lotes, META_DE_LOTES_ADEQUADOS)).toMatchObject({
      ok: true,
      valor: { percentual: 1, abaixoDaMeta: false },
    });
  });

  it('percentual igual à meta não fica abaixo dela', () => {
    expect(percentualDeLotesAdequados(LOTES_DA_COPIA, fracaoDeTeste(5 / 7))).toMatchObject({
      valor: { abaixoDaMeta: false },
    });
  });

  it('lote sem classe fica fora da conta e é contado à parte', () => {
    const comLoteARevisar = [
      ...LOTES_DA_COPIA,
      avaliarTamanhoDoLote(lote('a_revisar', 300), TAMANHO_MAXIMO_DA_VERSAO_1),
    ];

    expect(percentualDeLotesAdequados(comLoteARevisar, META_DE_LOTES_ADEQUADOS)).toMatchObject({
      ok: true,
      valor: { lotesAvaliados: 7, lotesAcimaDoLimite: 2, lotesSemClasse: 1 },
    });
  });

  it('ENG-031 · sem lote avaliado não há percentual', () => {
    const soARevisar = [avaliarTamanhoDoLote(lote('a_revisar', 30), TAMANHO_MAXIMO_DA_VERSAO_1)];

    expect(percentualDeLotesAdequados(soARevisar, META_DE_LOTES_ADEQUADOS)).toEqual({
      ok: false,
      erro: { codigo: 'sem_lotes_avaliados', lotesSemClasse: 1 },
    });
    expect(percentualDeLotesAdequados([], META_DE_LOTES_ADEQUADOS)).toEqual({
      ok: false,
      erro: { codigo: 'sem_lotes_avaliados', lotesSemClasse: 0 },
    });
  });
});
