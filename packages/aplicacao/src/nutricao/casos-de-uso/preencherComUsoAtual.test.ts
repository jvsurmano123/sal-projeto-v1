import { describe, expect, it } from 'vitest';
import { gramasPorCabecaDiaDeTeste } from '@central/dominio/testes';
import { ANO, FAZENDA, montarCenarioDoPan, PEDIDO, VAQUEIRO } from '../../testes/cenarioDoPan.ts';

const MINERAL_COM_REFERENCIA = {
  tipo: 'suplemento',
  suplemento: 'mineral-m',
  consumo: gramasPorCabecaDiaDeTeste(100),
} as const;

describe('D-300 · spec 0006 (P-02) · preencher com o uso atual atrás da flag', () => {
  it('desligado até o OK do dono: recusa e não muda o rascunho', async () => {
    const cenario = montarCenarioDoPan();
    await cenario.criarRascunhoDoPan(PEDIDO);

    expect(await cenario.preencherComUsoAtual(PEDIDO)).toEqual({
      ok: false,
      erro: { codigo: 'preencher_com_uso_atual_desligado' },
    });
    const celulas = cenario.repositorio.documento(FAZENDA, ANO)?.rascunho?.conteudo.celulas ?? [];
    expect(celulas.every(({ celula }) => celula.tipo === 'vazia')).toBe(true);
  });

  it('ligado: cada categoria recebe o suplemento que os lotes usam hoje, com o consumo de referência, nos 12 meses', async () => {
    const cenario = montarCenarioDoPan({ preencherComUsoAtualLigado: true });
    await cenario.criarRascunhoDoPan(PEDIDO);

    const preenchido = await cenario.preencherComUsoAtual(PEDIDO);

    expect(preenchido.ok).toBe(true);
    const celulas = cenario.repositorio.documento(FAZENDA, ANO)?.rascunho?.conteudo.celulas ?? [];
    const daCategoria = (categoria: string) =>
      celulas.filter((celula) => celula.categoria === categoria).map(({ celula }) => celula);
    expect(daCategoria('garrote')).toEqual(Array.from({ length: 12 }, () => MINERAL_COM_REFERENCIA));
    expect(daCategoria('vaca_com_cria')).toEqual(Array.from({ length: 12 }, () => MINERAL_COM_REFERENCIA));
    expect(daCategoria('bezerro_mamando').every(({ tipo }) => tipo === 'vazia')).toBe(true);
  });

  it('só no primeiro PAN da fazenda: recusa quando já existe PAN de outro ano', async () => {
    const cenario = montarCenarioDoPan({ preencherComUsoAtualLigado: true });
    await cenario.criarRascunhoDoPan({ ...PEDIDO, ano: ANO - 1 });
    await cenario.criarRascunhoDoPan(PEDIDO);

    expect(await cenario.preencherComUsoAtual(PEDIDO)).toEqual({
      ok: false,
      erro: { codigo: 'so_no_primeiro_pan_da_fazenda' },
    });
  });

  it('recusa quando o PAN do ano ainda não foi criado', async () => {
    const cenario = montarCenarioDoPan({ preencherComUsoAtualLigado: true });

    expect(await cenario.preencherComUsoAtual(PEDIDO)).toEqual({
      ok: false,
      erro: { codigo: 'pan_nao_encontrado', fazendaId: FAZENDA, ano: ANO },
    });
  });

  it('D-714: quem não pode editar o PAN não preenche', async () => {
    const cenario = montarCenarioDoPan({ preencherComUsoAtualLigado: true });
    await cenario.criarRascunhoDoPan(PEDIDO);

    expect((await cenario.preencherComUsoAtual({ ...PEDIDO, usuario: VAQUEIRO })).ok).toBe(false);
  });
});
