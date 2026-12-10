import type { DadosDasMetasDaTelaDePlanos } from '@central/aplicacao';
import { sucesso } from '@central/dominio';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';
import { paginaDoClienteDeExemplo } from '../../../app/composicaoDeExemplo';

const METAS: DadosDasMetasDaTelaDePlanos = {
  titulo: 'Metas 2027',
  estado: 'Acordada',
  descricao: 'Padrão Máxima de metas v1 · versão da fazenda v1',
  anoRealizado: 2026,
  anoAcordado: 2027,
  faixas: { ok: 100, atencao: 80 },
  observacao: 'Faixas do semáforo vêm do Padrão Máxima (D-151, D-154).',
  indicadores: [
    {
      id: 'gmd',
      nome: 'GMD (kg/cab/dia)',
      tipo: 'núcleo',
      realizado: '0,41',
      realizadoEstimado: 'sim',
      sugestao: '0,48',
      acordado: '0,45',
      situacao: { estado: 'danger', palavra: 'Crítico' },
      serie: {
        meta: 0.45,
        unidade: 'kg/cab/dia',
        mesAtual: 12,
        meses: [0.62, 0.58, null, 0.44, 0.31, 0.22, 0.19, 0.24, 0.4, 0.55, null, null],
      },
    },
    {
      id: 'mortalidade',
      nome: 'Mortalidade (% ao ano)',
      tipo: 'núcleo',
      realizado: 'sem base',
      realizadoEstimado: 'nao',
      sugestao: '—',
      acordado: null,
      situacao: { estado: 'estimated', palavra: 'Sem base para o semáforo' },
      serie: {
        meta: 2,
        unidade: '% ao ano',
        mesAtual: 12,
        meses: Array.from({ length: 12 }, () => null),
      },
    },
  ],
  opcionaisDisponiveis: [],
};

function abrirComMetasReais() {
  const paginaDoCliente = {
    ...paginaDoClienteDeExemplo,
    planos: {
      ...paginaDoClienteDeExemplo.planos,
      metas: () => Promise.resolve(sucesso({ origem: 'real' as const, conteudo: METAS })),
    },
  };
  abrirComoPapel('consultor', '/fazendas/fazenda-exemplo/metas', { paginaDoCliente });
}

describe('T-242 · metas com realizado real (D-152, D-154)', () => {
  it('não marca a tela como exemplo e mostra a série mês a mês do indicador com base', async () => {
    abrirComMetasReais();
    expect(await screen.findByRole('heading', { level: 2, name: 'Metas' })).toBeTruthy();
    expect(screen.queryByText(/dados de exemplo/i)).toBeNull();
    expect(await screen.findByRole('list', { name: 'Série mensal' })).toBeTruthy();
  });

  it('o indicador sem dado no período aparece como sem base, nunca como zero', async () => {
    abrirComMetasReais();
    const linha = await screen.findByRole('row', { name: /Mortalidade/ });
    expect(within(linha).getByText('sem base')).toBeTruthy();
    expect(within(linha).getByText('Sem base para o semáforo')).toBeTruthy();
    expect(within(linha).queryByText('0,00')).toBeNull();
  });
});
