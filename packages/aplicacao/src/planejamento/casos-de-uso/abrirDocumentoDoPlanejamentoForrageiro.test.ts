import { describe, expect, it } from 'vitest';
import {
  ANO_DO_PLANEJAMENTO,
  BOIS_DO_EXEMPLO_DA_SPEC,
  SO_O_PASTO_01,
  montarCenarioDoPlanejamentoForrageiro,
  valorDe,
} from '../../testes/cenarioDoPlanejamentoForrageiro.ts';
import { CONSULTOR_DE_OUTRA_FAZENDA, CONSULTOR_RESPONSAVEL, FAZENDA_EXEMPLO } from '../../testes/fazendaExemplo.ts';

function montar() {
  return montarCenarioDoPlanejamentoForrageiro({ pastagem: SO_O_PASTO_01, lotes: [BOIS_DO_EXEMPLO_DA_SPEC] });
}

describe('D-722 · D-724 · abrirDocumentoDoPlanejamentoForrageiro: rascunho e versões do ano para a barra do documento', () => {
  it('fazenda sem planejamento no ano devolve documento vazio', async () => {
    const { abrirDocumentoDoPlanejamentoForrageiro } = montar();

    const documento = valorDe(
      await abrirDocumentoDoPlanejamentoForrageiro({
        usuario: CONSULTOR_RESPONSAVEL,
        fazenda: FAZENDA_EXEMPLO,
        ano: ANO_DO_PLANEJAMENTO,
      }),
    );

    expect(documento).toBeUndefined();
  });

  it('devolve o rascunho salvo com a recomendação do consultor', async () => {
    const cenario = montar();
    const pedido = { usuario: CONSULTOR_RESPONSAVEL, fazenda: FAZENDA_EXEMPLO, ano: ANO_DO_PLANEJAMENTO };
    await cenario.salvarRascunhoDoPlanejamentoForrageiro({
      ...pedido,
      premissas: [],
      recomendacao: 'Vender em abril.',
    });

    const documento = valorDe(await cenario.abrirDocumentoDoPlanejamentoForrageiro(pedido));

    expect(documento?.rascunho?.conteudo.recomendacao).toBe('Vender em abril.');
  });

  it('D-715 · consultor de outra fazenda é recusado', async () => {
    const { abrirDocumentoDoPlanejamentoForrageiro } = montar();

    const resultado = await abrirDocumentoDoPlanejamentoForrageiro({
      usuario: CONSULTOR_DE_OUTRA_FAZENDA,
      fazenda: FAZENDA_EXEMPLO,
      ano: ANO_DO_PLANEJAMENTO,
    });

    expect(resultado).toMatchObject({ ok: false, erro: { codigo: 'sem_vinculo_com_a_fazenda' } });
  });
});
