import { describe, expect, it } from 'vitest';
import {
  validarCalendarioSanitario,
  type CadastroDoCalendarioSanitario,
  type ItemInformadoDoCalendarioSanitario,
} from './calendarioSanitario.ts';

const VACA = 'categoria-vaca';
const BEZERRA = 'categoria-bezerra';
const AFTOSA = 'vacina-aftosa';
const B19 = 'vacina-b19';
const ADUBO = 'adubo-npk';

const CADASTRO: CadastroDoCalendarioSanitario = { categorias: [VACA, BEZERRA], produtosSanitarios: [AFTOSA, B19] };

const AFTOSA_NAS_VACAS: ItemInformadoDoCalendarioSanitario = {
  categoriaId: VACA,
  mes: 5,
  produtoId: AFTOSA,
  dose: 2,
  unidadeDose: 'ml',
  obrigatorio: true,
};

const B19_NAS_BEZERRAS: ItemInformadoDoCalendarioSanitario = {
  categoriaId: BEZERRA,
  mes: 3,
  produtoId: B19,
  dose: 1,
  unidadeDose: 'dose',
  obrigatorio: true,
};

function validar(...itens: ReadonlyArray<ItemInformadoDoCalendarioSanitario>) {
  return validarCalendarioSanitario({ itens }, CADASTRO);
}

describe('D-353 · D-132 · calendário sanitário: um produto por categoria × mês, da fazenda e do padrão', () => {
  it('aceita os itens com categoria do padrão, produto sanitário da fazenda, dose positiva e unidade conhecida', () => {
    expect(validar(AFTOSA_NAS_VACAS, B19_NAS_BEZERRAS)).toEqual({
      ok: true,
      valor: { itens: [AFTOSA_NAS_VACAS, B19_NAS_BEZERRAS] },
    });
  });

  it('calendário vazio é válido: o consultor começa em branco', () => {
    expect(validar().ok).toBe(true);
  });

  it('dois produtos diferentes na mesma categoria e mês são aceitos', () => {
    expect(validar(AFTOSA_NAS_VACAS, { ...AFTOSA_NAS_VACAS, produtoId: B19 }).ok).toBe(true);
  });

  it('o mesmo produto repetido na mesma categoria e mês é recusado no item repetido', () => {
    expect(validar(AFTOSA_NAS_VACAS, B19_NAS_BEZERRAS, { ...AFTOSA_NAS_VACAS, dose: 3 })).toEqual({
      ok: false,
      erro: { codigo: 'item_repetido', campo: 'itens.2' },
    });
  });

  it.each([0, 13, 2.5])('mês %d fora de 1 a 12 é recusado', (mes) => {
    expect(validar({ ...AFTOSA_NAS_VACAS, mes })).toEqual({
      ok: false,
      erro: { codigo: 'mes_do_ano_invalido', campo: 'itens.0.mes', informado: mes },
    });
  });

  it.each([0, -1, Number.NaN])('dose %d não é positiva e é recusada', (dose) => {
    expect(validar({ ...AFTOSA_NAS_VACAS, dose })).toEqual({
      ok: false,
      erro: { codigo: 'dose_invalida', campo: 'itens.0.dose', informado: dose },
    });
  });

  it('categoria fora do padrão de categorias vigente é recusada', () => {
    expect(validar({ ...AFTOSA_NAS_VACAS, categoriaId: 'categoria-de-outro-padrao' })).toEqual({
      ok: false,
      erro: {
        codigo: 'categoria_fora_do_padrao',
        campo: 'itens.0.categoriaId',
        categoriaId: 'categoria-de-outro-padrao',
      },
    });
  });

  it('produto que não é insumo sanitário ativo da fazenda é recusado', () => {
    expect(validar(B19_NAS_BEZERRAS, { ...AFTOSA_NAS_VACAS, produtoId: ADUBO })).toEqual({
      ok: false,
      erro: { codigo: 'produto_sanitario_fora_da_fazenda', campo: 'itens.1.produtoId', produtoId: ADUBO },
    });
  });
});
