import { describe, expect, it } from 'vitest';
import { ANO, FAZENDA, montarCenarioDoPan, PEDIDO, VAQUEIRO } from '../../testes/cenarioDoPan.ts';

function cabecasGuardadas(cenario: ReturnType<typeof montarCenarioDoPan>, categoria: string, mes: number) {
  return cenario.repositorio
    .documento(FAZENDA, ANO)
    ?.rascunho?.conteudo.celulas.find((celula) => celula.categoria === categoria && celula.mes === mes)?.cabecas;
}

describe('D-319 suspensa no núcleo · spec 0006 (P-01) · editar as cabeças planejadas', () => {
  it('o consultor ajusta as cabeças mês a mês', async () => {
    const cenario = montarCenarioDoPan();
    await cenario.criarRascunhoDoPan(PEDIDO);

    const editado = await cenario.editarCabecasPlanejadas({ ...PEDIDO, categoria: 'garrote', mes: 6, cabecas: 0 });

    expect(editado.ok).toBe(true);
    expect(cabecasGuardadas(cenario, 'garrote', 6)).toBe(0);
    expect(cabecasGuardadas(cenario, 'garrote', 5)).toBe(250);
  });

  it('recusa cabeças negativas ou quebradas', async () => {
    const cenario = montarCenarioDoPan();
    await cenario.criarRascunhoDoPan(PEDIDO);

    expect(await cenario.editarCabecasPlanejadas({ ...PEDIDO, categoria: 'garrote', mes: 6, cabecas: -1 })).toEqual({
      ok: false,
      erro: { codigo: 'cabecas_invalidas', informado: -1 },
    });
    expect(cabecasGuardadas(cenario, 'garrote', 6)).toBe(250);
  });

  it('recusa mês fora de 1 a 12', async () => {
    const cenario = montarCenarioDoPan();
    await cenario.criarRascunhoDoPan(PEDIDO);

    expect(await cenario.editarCabecasPlanejadas({ ...PEDIDO, categoria: 'garrote', mes: 0, cabecas: 10 })).toEqual({
      ok: false,
      erro: { codigo: 'mes_do_ano_invalido', informado: 0 },
    });
  });

  it('D-714: quem não pode editar o PAN não muda as cabeças', async () => {
    const cenario = montarCenarioDoPan();
    await cenario.criarRascunhoDoPan(PEDIDO);

    const editado = await cenario.editarCabecasPlanejadas({
      ...PEDIDO,
      usuario: VAQUEIRO,
      categoria: 'garrote',
      mes: 6,
      cabecas: 0,
    });

    expect(editado.ok).toBe(false);
    expect(cabecasGuardadas(cenario, 'garrote', 6)).toBe(250);
  });
});
