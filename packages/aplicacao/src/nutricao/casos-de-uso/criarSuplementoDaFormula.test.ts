import { describe, expect, it } from 'vitest';
import type { UsuarioParaAutorizar } from '@central/dominio';
import { criarCriarSuplementoDaFormula } from './criarSuplementoDaFormula.ts';
import { criarRepositorioDasFormulasEmMemoria } from '../../testes/repositorioDasFormulasEmMemoria.ts';

const FAZENDA = 'fazenda-boa-vista';
const INSUMOS = [
  { insumoFazendaId: 'insumo-nucleo', inclusao: 0.6 },
  { insumoFazendaId: 'insumo-sal', inclusao: 0.4 },
];

const CONSULTOR: UsuarioParaAutorizar = {
  id: 'bruno',
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA }],
  equipeMaxima: ['consultor'],
};

const ADMIN: UsuarioParaAutorizar = {
  id: 'dani',
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'admin', retiros: [] }],
  equipeMaxima: [],
};

function comando(usuario: UsuarioParaAutorizar) {
  return {
    usuario,
    fazendaId: FAZENDA,
    suplemento: { nome: 'Mineral 80', tipo: 'mineral', consumoReferenciaGramas: 80 },
    ingredientes: INSUMOS,
    lotes: ['lote-1'],
  };
}

describe('D-084 · D-085 · criar suplemento e fórmula', () => {
  it('o consultor da fazenda cria o suplemento com a v1 da fórmula', async () => {
    const formulas = criarRepositorioDasFormulasEmMemoria();
    const criar = criarCriarSuplementoDaFormula({ formulas });

    const resultado = await criar(comando(CONSULTOR));

    expect(resultado).toMatchObject({ ok: true, valor: { versao: 1 } });
    expect(formulas.atuais()).toHaveLength(1);
    expect(formulas.atuais()[0]?.lotes).toEqual(['lote-1']);
  });

  it('o admin da fazenda não cria fórmula (D-085)', async () => {
    const formulas = criarRepositorioDasFormulasEmMemoria();
    const criar = criarCriarSuplementoDaFormula({ formulas });

    expect(await criar(comando(ADMIN))).toEqual({ ok: false, erro: { codigo: 'sem_permissao' } });
    expect(formulas.atuais()).toEqual([]);
  });

  it('fórmula que não soma 100% não é gravada', async () => {
    const formulas = criarRepositorioDasFormulasEmMemoria();
    const criar = criarCriarSuplementoDaFormula({ formulas });

    const resultado = await criar({
      ...comando(CONSULTOR),
      ingredientes: [{ insumoFazendaId: 'insumo-nucleo', inclusao: 0.6 }],
    });

    expect(resultado.ok).toBe(false);
    expect(formulas.atuais()).toEqual([]);
  });

  it('suplemento sem lote escolhido não é gravado', async () => {
    const formulas = criarRepositorioDasFormulasEmMemoria();
    const criar = criarCriarSuplementoDaFormula({ formulas });

    expect(await criar({ ...comando(CONSULTOR), lotes: [] })).toEqual({ ok: false, erro: { codigo: 'sem_lotes' } });
  });
});
