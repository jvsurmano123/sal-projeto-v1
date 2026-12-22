import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { FatoDoCampo } from '@central/dominio';
import { CAUSAS_DA_REVISAO, motivoDaRecusa, textoDaRevisao } from '../componentes/motivosDaRecusa.ts';
import { abrirPendencias, novoItem } from './aparelhoComPendencias.tsx';
import { IDS_DO_CAMPO as I } from './renderizarNoCampo.tsx';

const NEUTRO = 'Foi para a revisão. O gerente vai decidir. Não precisa lançar de novo.';
const ESPERA = /Está esperando a correção do lançamento anterior, que foi recusado/;

function correcaoDe(corrigeLancamentoId: string): FatoDoCampo {
  return {
    tipo: 'distribuicao',
    payload: {
      cochoId: I.cochoBuriti,
      loteId: I.loteGarrotes,
      suplementoId: I.mineral,
      sacos: 2,
      instrucaoSacos: 1,
      modo: 'hoje',
      detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
      corrigeLancamentoId,
    },
  };
}

describe('SAA-263 · item em revisão diz a causa', () => {
  it.each(Object.keys(CAUSAS_DA_REVISAO))('%s: conta a causa e não manda descartar nem lançar de novo', (codigo) => {
    const texto = textoDaRevisao(codigo);
    expect(texto).toMatch(/^[A-ZÀ-Ú].+\. Foi para a revisão\./);
    expect(texto.endsWith(NEUTRO)).toBe(true);
    expect(texto).not.toMatch(/descart|corrija|_/i);
  });

  it.each([undefined, 'codigo_novo', 'constructor'])('sem causa conhecida fica o texto neutro: %s', (codigo) => {
    expect(textoDaRevisao(codigo)).toBe(NEUTRO);
  });

  it('a causa aparece no cartão', async () => {
    const erro = { codigo: 'produto_pronto_insuficiente', campo: 'sacos' };
    await abrirPendencias({ itens: [novoItem({ situacao: 'em_revisao', erro })] });
    expect(await screen.findByText(`Não havia sacos prontos suficientes no estoque. ${NEUTRO}`)).toBeTruthy();
  });
});

describe('SAA-263 · correção que espera um lançamento recusado', () => {
  it.each(['recusado', 'rejeitado'] as const)('com o anterior %s, o cartão diz o que ela espera', async (situacao) => {
    const anterior = novoItem({ situacao });
    await abrirPendencias({ itens: [anterior, novoItem({}, correcaoDe(anterior.lancamento.id))] });
    expect(await screen.findAllByText(ESPERA)).toHaveLength(1);
  });

  it('com o anterior na fila, não diz que espera', async () => {
    const anterior = novoItem();
    await abrirPendencias({ itens: [anterior, novoItem({}, correcaoDe(anterior.lancamento.id))] });
    expect(await screen.findAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByText(ESPERA)).toBeNull();
  });

  it('com o anterior descartado, oferece aproveitar a correção', () => {
    const texto = motivoDaRecusa({ codigo: 'lancamento_anterior_nao_encontrado' });
    expect(texto).toMatch(/não vale mais.*Tentar de novo.*corrija ou descarte/);
    expect(texto).not.toMatch(/abra o cocho/);
  });
});
