import { describe, expect, it } from 'vitest';
import {
  criarDocumentoVersionado,
  editarRascunho,
  versaoVigente,
} from '../documento-versionado/documentoVersionado.ts';
import { diaDeTeste } from '../testes/index.ts';
import {
  codigoDaForrageira,
  errosDaTabelaDeForrageiras,
  parametrosPorForrageira,
  publicarTabelaDeForrageiras,
  tabelaDeForrageirasVigente,
  validarTabelaDeForrageiras,
  VERSAO_REGRA_DA_TABELA_DE_FORRAGEIRAS,
  type ForrageiraInformada,
  type TabelaDeForrageirasInformada,
} from './tabelaDeForrageiras.ts';

const BRAQUIARAO: ForrageiraInformada = {
  codigo: 'braquiarao',
  nome: 'Braquiarão',
  sigla: 'Bra',
  parametros: {
    producaoPotencial: 11_000,
    diferimento: 6_500,
    densidadeEmKgMsPorCm: 90,
    diasDeSafra: 150,
    alturas: { entradaEmCm: 45, saidaEmCm: 25 },
  },
};

const ANGOLA: ForrageiraInformada = {
  codigo: 'angola',
  nome: 'Angola',
  sigla: 'Ang',
  parametros: { ...BRAQUIARAO.parametros, producaoPotencial: 9_000, diferimento: 3_000, alturas: 'sem_altura' },
};

const TABELA_DA_V1: TabelaDeForrageirasInformada = { forrageiras: [BRAQUIARAO, ANGOLA] };

function comAngola(parametros: Partial<ForrageiraInformada['parametros']>): TabelaDeForrageirasInformada {
  return { forrageiras: [BRAQUIARAO, { ...ANGOLA, parametros: { ...ANGOLA.parametros, ...parametros } }] };
}

describe('D-913 · T-602 · validarTabelaDeForrageiras: cada linha com nome e ParametrosDaForrageira', () => {
  it('aceita a tabela da planilha com uma forrageira sem altura de manejo', () => {
    const validada = validarTabelaDeForrageiras(TABELA_DA_V1);

    expect(validada.ok && validada.valor.map((forrageira) => forrageira.codigo)).toEqual(['braquiarao', 'angola']);
  });

  it('D-913 · diferimento acima da produção potencial é inválido na linha da forrageira', () => {
    expect(validarTabelaDeForrageiras(comAngola({ diferimento: 9_500 }))).toEqual({
      ok: false,
      erro: {
        codigo: 'forrageira_invalida',
        forrageira: 'angola',
        motivo: { codigo: 'diferimento_acima_da_producao_potencial', diferimento: 9_500, producaoPotencial: 9_000 },
      },
    });
  });

  it('D-913 · diferimento igual à produção é o limite aceito', () => {
    expect(validarTabelaDeForrageiras(comAngola({ diferimento: 9_000 })).ok).toBe(true);
  });

  it('D-913 · altura de saída maior ou igual à de entrada é inválida', () => {
    const resultado = validarTabelaDeForrageiras(comAngola({ alturas: { entradaEmCm: 30, saidaEmCm: 30 } }));

    expect(resultado.ok || resultado.erro).toMatchObject({
      codigo: 'forrageira_invalida',
      motivo: { codigo: 'alturas_de_manejo_invalidas' },
    });
  });

  it.each([0, 364.5, 365])('D-913 · dias de safra fora de 1 a 364 (%s) são inválidos', (diasDeSafra) => {
    const resultado = validarTabelaDeForrageiras(comAngola({ diasDeSafra }));

    expect(resultado.ok || resultado.erro).toMatchObject({
      codigo: 'forrageira_invalida',
      motivo: { codigo: 'parametro_da_forrageira_invalido', campo: 'diasDeSafra' },
    });
  });

  it('T-602 · nome repetido, mesmo com acento e caixa diferentes, é recusado', () => {
    const repetida = { ...ANGOLA, codigo: 'braquiarao_2', nome: ' braquiarao ' };

    expect(validarTabelaDeForrageiras({ forrageiras: [BRAQUIARAO, repetida] })).toEqual({
      ok: false,
      erro: { codigo: 'nome_da_forrageira_repetido', forrageira: 'braquiarao_2', nome: ' braquiarao ' },
    });
  });

  it('T-602 · código repetido é recusado: o código liga o pasto à forrageira entre versões', () => {
    const resultado = validarTabelaDeForrageiras({ forrageiras: [BRAQUIARAO, { ...ANGOLA, codigo: 'braquiarao' }] });

    expect(resultado.ok || resultado.erro).toEqual({
      codigo: 'codigo_da_forrageira_repetido',
      forrageira: 'braquiarao',
    });
  });

  it.each([
    [{ nome: '  ' }, 'forrageira_sem_nome'],
    [{ sigla: '' }, 'forrageira_sem_sigla'],
    [{ codigo: 'Angola' }, 'codigo_da_forrageira_invalido'],
  ] as const)('sem dado: %o devolve %s', (mudanca, codigo) => {
    const resultado = validarTabelaDeForrageiras({ forrageiras: [{ ...ANGOLA, ...mudanca }] });

    expect(resultado.ok || resultado.erro.codigo).toBe(codigo);
  });

  it('tabela sem forrageira não publica', () => {
    expect(validarTabelaDeForrageiras({ forrageiras: [] })).toEqual({
      ok: false,
      erro: { codigo: 'tabela_de_forrageiras_vazia' },
    });
  });
});

describe('T-602 · errosDaTabelaDeForrageiras: um erro por linha inválida, para a tela marcar cada célula', () => {
  it('lista as linhas inválidas e deixa as válidas de fora', () => {
    const tabela = {
      forrageiras: [BRAQUIARAO, { ...ANGOLA, parametros: { ...ANGOLA.parametros, diferimento: 9_500 } }, BRAQUIARAO],
    };

    expect(errosDaTabelaDeForrageiras(tabela).map(({ indice, erro }) => [indice, erro.codigo])).toEqual([
      [1, 'forrageira_invalida'],
      [2, 'codigo_da_forrageira_repetido'],
    ]);
  });
});

describe('T-602 · codigoDaForrageira: código estável da forrageira nova, a partir do nome', () => {
  it.each([
    ['Braquiarão + decumbens', 'braquiarao_decumbens'],
    ['MG-5 + colonião', 'mg_5_coloniao'],
    ['  Tifton 85 ', 'tifton_85'],
    ['85', 'forrageira_85'],
    ['', 'forrageira'],
  ])('%s vira %s', (nome, codigo) => {
    expect(codigoDaForrageira(nome)).toBe(codigo);
  });
});

describe('D-047 · D-046 · publicarTabelaDeForrageiras: nova versão, a publicada não muda', () => {
  it('publica o rascunho como v1 com a vigência do dia e a versão da regra', () => {
    const publicado = publicarTabelaDeForrageiras(criarDocumentoVersionado(TABELA_DA_V1), diaDeTeste('2026-07-15'));

    expect(publicado.ok && versaoVigente(publicado.valor)).toEqual({
      numero: 1,
      conteudo: TABELA_DA_V1,
      vigenteDesde: '2026-07-15',
      versoesUsadas: { padroes: [], regra: VERSAO_REGRA_DA_TABELA_DE_FORRAGEIRAS },
    });
  });

  it('D-047 · publicar a v2 mantém a v1 igual e a v2 passa a valer', () => {
    const v1 = publicarTabelaDeForrageiras(criarDocumentoVersionado(TABELA_DA_V1), diaDeTeste('2026-07-15'));
    if (!v1.ok) throw new Error('v1 não publicou');
    const tabelaDaV2 = comAngola({ producaoPotencial: 9_500 });

    const v2 = publicarTabelaDeForrageiras(editarRascunho(v1.valor, tabelaDaV2), diaDeTeste('2026-12-02'));

    expect(v2.ok && v2.valor.versoes.map((versao) => [versao.numero, versao.conteudo])).toEqual([
      [1, TABELA_DA_V1],
      [2, tabelaDaV2],
    ]);
    expect(v2.ok && v2.valor.rascunho).toBeNull();
  });

  it('não publica rascunho com célula inválida', () => {
    const publicado = publicarTabelaDeForrageiras(
      criarDocumentoVersionado(comAngola({ diferimento: 9_500 })),
      diaDeTeste('2026-12-02'),
    );

    expect(publicado.ok || publicado.erro.codigo).toBe('conteudo_invalido');
  });
});

describe('D-047 · tabelaDeForrageirasVigente: o cálculo vivo usa a última versão publicada', () => {
  it('sem versão publicada não há tabela vigente', () => {
    expect(tabelaDeForrageirasVigente(criarDocumentoVersionado(TABELA_DA_V1))).toBeUndefined();
  });

  it('devolve os parâmetros por código e a versão usada', () => {
    const publicado = publicarTabelaDeForrageiras(criarDocumentoVersionado(TABELA_DA_V1), diaDeTeste('2026-07-15'));
    const vigente = publicado.ok ? tabelaDeForrageirasVigente(publicado.valor) : undefined;

    expect(vigente?.versao).toEqual({ tipo: 'forrageiras', numero: 1 });
    expect(vigente && parametrosPorForrageira(vigente).get('angola')?.producaoPotencial).toBe(9_000);
  });
});
