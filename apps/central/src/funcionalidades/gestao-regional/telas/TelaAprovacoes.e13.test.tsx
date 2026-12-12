import type { CanalDaGestao } from '@central/aplicacao';
import { sucesso } from '@central/dominio';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import type { AprovacoesDeExemplo, EntregaParaAprovar } from '../tiposDasAprovacoes.ts';

type PedidoEnviado = Parameters<CanalDaGestao['enviarAprovacao']>[0];

const ENTREGA_DO_PAN: EntregaParaAprovar = {
  id: 'pedido-do-pan',
  titulo: 'PAN 2027 v3 · Fazenda Um',
  detalhe: 'Consultora Um · enviado 01/12 · Ajuste da seca',
  quando: 'ontem',
  estado: 'Aguardando aprovação',
  baseadoEm: 'v2',
  celulasAlteradas: null,
  nucleoPrevistoEmToneladas: null,
  foraDaTolerancia: null,
  diferenca: [],
};

function filaDoBanco(entregas: ReadonlyArray<EntregaParaAprovar>): AprovacoesDeExemplo {
  return { origem: 'banco', regiao: 'Região Um', entregas, despesas: [] };
}

function abrirAFila() {
  const enviados: Array<PedidoEnviado> = [];
  let fila = filaDoBanco([ENTREGA_DO_PAN]);
  const regiao = { lerAprovacoes: () => Promise.resolve(sucesso(fila)) };
  const canalDaGestao = {
    enviarAprovacao: (pedido: PedidoEnviado) => {
      enviados.push(pedido);
      fila = filaDoBanco([]);
      return Promise.resolve(sucesso(null));
    },
  };
  abrirComoPapel('gestor', '/gestao/aprovacoes', { flags: CENTRAL_COMPLETA, regiao, canalDaGestao });
  return enviados;
}

describe('T-303 · entrega pedida pelo documento na fila do gestor (D-171, D-338)', () => {
  it('o pedido de entrega do documento aparece com a versão real em que se baseia, sem número inventado', async () => {
    abrirAFila();
    expect(await screen.findByRole('heading', { level: 2, name: 'PAN 2027 v3 · Fazenda Um' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Entregas (1)' })).toBeTruthy();
    expect(screen.getByText(/baseado na v2/)).toBeTruthy();
    expect(screen.getByText('Consultora Um · enviado 01/12 · Ajuste da seca')).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
    expect(screen.getAllByText('sem base').length).toBeGreaterThan(0);
  });

  it('aprovar envia a decisão do pedido e a entrega sai da fila', async () => {
    const enviados = abrirAFila();
    fireEvent.click(await screen.findByRole('button', { name: 'Aprovar' }));
    expect(await screen.findByText('Nenhuma entrega aguardando')).toBeTruthy();
    expect(enviados.map(({ id, comando }) => ({ id, comando }))).toEqual([
      { id: 'pedido-do-pan', comando: { tipo: 'aprovar' } },
    ]);
  });

  it('devolver envia o comentário como motivo e a entrega sai da fila', async () => {
    const enviados = abrirAFila();
    const devolver = await screen.findByRole('button', { name: 'Devolver com comentário' });
    fireEvent.change(screen.getByLabelText('Comentário para o consultor'), { target: { value: 'Rever a seca.' } });
    fireEvent.click(devolver);
    expect(await screen.findByText('Nenhuma entrega aguardando')).toBeTruthy();
    expect(enviados.map(({ id, comando }) => ({ id, comando }))).toEqual([
      { id: 'pedido-do-pan', comando: { tipo: 'rejeitar', motivo: 'Rever a seca.' } },
    ]);
  });
});
