import type { DadosDasFormulasDaTelaDeNutricao, SuplementoDaTelaDeNutricao } from '@central/aplicacao';
import { sucesso } from '@central/dominio';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';
import { paginaDoClienteDeExemplo } from '../../../app/composicaoDeExemplo';

const duplo = vi.hoisted<{ salvos: Array<Record<string, unknown>>; recusa: string | null }>(() => ({
  salvos: [],
  recusa: null,
}));

vi.mock('../../../plataforma/leitura/formulaDaFazenda', () => ({
  salvarFormula: (pedido: Record<string, unknown>) => {
    duplo.salvos.push(pedido);
    return Promise.resolve(
      duplo.recusa === null ? { ok: true, valor: null } : { ok: false, erro: { codigo: duplo.recusa } },
    );
  },
  publicarFechamento: () => Promise.resolve({ ok: true, valor: null }),
}));

const SUPLEMENTO: SuplementoDaTelaDeNutricao = {
  id: 'suplemento-recria',
  nome: 'Recria 150 g',
  referenciaGramas: 150,
  versao: 3,
  valeDesde: '01/11',
  lotes: ['L01 Garrotes'],
  usadoEmPanPublicado: 'nao',
  ingredientes: [
    { insumoFazendaId: 'insumo-milho', nome: 'Milho moído', origem: 'estoque', kgPorT: 400 },
    { insumoFazendaId: 'insumo-nucleo', nome: 'Núcleo mineral', origem: 'catalogo', kgPorT: 600 },
  ],
  versoes: [{ versao: 3, quando: '01/11', motivo: 'manual', vigente: 'sim' }],
};

function conteudoDasFormulas(usadoEmPanPublicado: 'sim' | 'nao' = 'nao'): DadosDasFormulasDaTelaDeNutricao {
  return {
    consumoPadraoGramas: 150,
    suplementos: [{ ...SUPLEMENTO, usadoEmPanPublicado }],
    lotesDaFazenda: [
      { id: 'lote-garrotes', nome: 'L01 Garrotes' },
      { id: 'lote-vacas', nome: 'L02 Vacas' },
    ],
  };
}

function abrirFormulas(conteudo: DadosDasFormulasDaTelaDeNutricao) {
  abrirComoPapel('consultor', '/fazendas/fazenda-exemplo/formulas', {
    paginaDoCliente: {
      ...paginaDoClienteDeExemplo,
      nutricao: {
        ...paginaDoClienteDeExemplo.nutricao,
        formulas: () => Promise.resolve(sucesso({ origem: 'real' as const, conteudo })),
      },
    },
  });
}

describe('T-222 · D-084 · criar suplemento grava a fórmula com os lotes escolhidos', () => {
  it('manda nome, consumo, ingredientes em inclusão e os lotes que usam', async () => {
    duplo.salvos = [];
    abrirFormulas(conteudoDasFormulas());

    const formulario = await screen.findByRole('form', { name: 'Novo suplemento' });
    fireEvent.change(within(formulario).getByLabelText('Nome do suplemento'), { target: { value: 'Cria 200 g' } });
    fireEvent.change(within(formulario).getByLabelText('Consumo de referência'), { target: { value: '200' } });
    fireEvent.click(within(formulario).getByRole('button', { name: '+ Criar' }));

    await waitFor(() => {
      expect(duplo.salvos).toHaveLength(1);
    });
    expect(duplo.salvos[0]).toEqual({
      acao: 'criar',
      fazendaId: 'fazenda-exemplo',
      suplemento: { nome: 'Cria 200 g', tipo: 'mineral', consumoReferenciaGramas: 200 },
      ingredientes: [
        { insumoFazendaId: 'insumo-milho', inclusao: 0.4 },
        { insumoFazendaId: 'insumo-nucleo', inclusao: 0.6 },
      ],
      lotes: ['lote-garrotes'],
    });
  });

  it('sem nome não chama a função e explica o que falta', async () => {
    duplo.salvos = [];
    abrirFormulas(conteudoDasFormulas());

    const formulario = await screen.findByRole('form', { name: 'Novo suplemento' });
    fireEvent.click(within(formulario).getByRole('button', { name: '+ Criar' }));

    expect(within(formulario).getByText('Dê um nome ao suplemento.')).toBeTruthy();
    expect(duplo.salvos).toEqual([]);
  });
});

describe('T-222 · D-085 · salvar como vN grava a próxima versão da fórmula', () => {
  it('manda a versão esperada e o motivo manual com os ingredientes do painel', async () => {
    duplo.salvos = [];
    abrirFormulas(conteudoDasFormulas());

    fireEvent.click(await screen.findByRole('button', { name: 'Salvar como v4' }));

    await waitFor(() => {
      expect(duplo.salvos).toHaveLength(1);
    });
    expect(duplo.salvos[0]).toEqual({
      acao: 'versao',
      fazendaId: 'fazenda-exemplo',
      suplementoId: 'suplemento-recria',
      ingredientes: [
        { insumoFazendaId: 'insumo-milho', inclusao: 0.4 },
        { insumoFazendaId: 'insumo-nucleo', inclusao: 0.6 },
      ],
      motivo: 'manual',
      versaoEsperada: 4,
    });
  });
});

describe('T-222 · D-085 · escolher lotes grava os lotes da fórmula', () => {
  it('manda o suplemento e o lote que o consultor escolheu', async () => {
    duplo.salvos = [];
    abrirFormulas(conteudoDasFormulas());

    fireEvent.click(await screen.findByRole('button', { name: 'Escolher lotes →' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar lotes' }));

    await waitFor(() => {
      expect(duplo.salvos).toHaveLength(1);
    });
    expect(duplo.salvos[0]).toEqual({
      acao: 'lotes',
      fazendaId: 'fazenda-exemplo',
      suplementoId: 'suplemento-recria',
      lotes: ['lote-garrotes'],
    });
  });
});

describe('T-222 · excluir suplemento respeita o PAN publicado', () => {
  it('exclui quando nenhum PAN publicado usa o suplemento', async () => {
    duplo.salvos = [];
    abrirFormulas(conteudoDasFormulas('nao'));

    fireEvent.click(await screen.findByRole('button', { name: 'Mais ações de Recria 150 g' }));
    fireEvent.click(screen.getByRole('button', { name: 'Excluir suplemento' }));

    await waitFor(() => {
      expect(duplo.salvos).toHaveLength(1);
    });
    expect(duplo.salvos[0]).toEqual({
      acao: 'excluir',
      fazendaId: 'fazenda-exemplo',
      suplementoId: 'suplemento-recria',
    });
  });

  it('bloqueia a exclusão quando um PAN publicado usa o suplemento', async () => {
    duplo.salvos = [];
    abrirFormulas(conteudoDasFormulas('sim'));

    fireEvent.click(await screen.findByRole('button', { name: 'Mais ações de Recria 150 g' }));
    const excluir = screen.getByRole('button', { name: 'Excluir suplemento' });

    expect(excluir).toHaveProperty('disabled', true);
    fireEvent.click(excluir);
    expect(duplo.salvos).toEqual([]);
  });
});
