import type {
  DadosDosTratosDaTelaDePastagem,
  OperacaoDeTratoDaTelaDePastagem,
  PedidoDePublicarTratos,
  PedidoDoRascunhoDosTratos,
} from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';
import { paginaDoClienteDeExemplo } from '../../../app/composicaoDeExemplo';

const CALAGEM: OperacaoDeTratoDaTelaDePastagem = {
  id: 'op-1',
  nome: 'Calagem',
  produto: 'Calcário · 1200 kg/ha',
  mes: 'out',
  mesNumero: 10,
  pastos: 1,
  areaPlanejadaHa: 48.5,
  quantidadePlanejada: 58200,
  unidade: 'kg',
  insumoId: 'i1',
  doseKgHa: 1200,
  atrasada: 'nao',
  pastosDoPlano: [{ pastoId: 'p1', nome: 'Mangueiro', areaHa: 48.5 }],
  execucoes: [],
};

const PLANO: DadosDosTratosDaTelaDePastagem = {
  safra: 'Safra 2026/27',
  ano: 2027,
  mesAtual: 12,
  revisao: 3,
  emRascunho: 'nao',
  plano: { titulo: 'Plano de tratos 2026/27', versao: 2, vigencia: 'vigente desde 30/11' },
  insumos: [{ id: 'i1', nome: 'Calcário', unidade: 'kg' }],
  pastos: [{ pastoId: 'p1', nome: 'Mangueiro', areaHa: 48.5 }],
  operacoes: [CALAGEM],
};

function abrirComGravador(recusa?: string) {
  const salvos: PedidoDoRascunhoDosTratos[] = [];
  const publicados: PedidoDePublicarTratos[] = [];
  const resposta = () => Promise.resolve(recusa === undefined ? sucesso(null) : falha({ codigo: recusa }));
  const paginaDoCliente = {
    ...paginaDoClienteDeExemplo,
    pastagem: {
      ...paginaDoClienteDeExemplo.pastagem,
      tratos: () => Promise.resolve(sucesso({ origem: 'real' as const, conteudo: PLANO })),
      gravacaoDosTratos: {
        salvarRascunho: (pedido: PedidoDoRascunhoDosTratos) => {
          salvos.push(pedido);
          return resposta();
        },
        publicar: (pedido: PedidoDePublicarTratos) => {
          publicados.push(pedido);
          return resposta();
        },
      },
    },
  };
  abrirComoPapel('consultor', '/fazendas/fazenda-exemplo/tratos', { paginaDoCliente });
  return { salvos, publicados };
}

async function adicionarOperacao() {
  fireEvent.click(await screen.findByRole('button', { name: 'Nova operação' }));
  const dialogo = await screen.findByRole('dialog');
  fireEvent.change(within(dialogo).getByLabelText('Operação'), { target: { value: 'Gessagem nov/26' } });
  fireEvent.change(within(dialogo).getByLabelText('Dose'), { target: { value: '900' } });
  fireEvent.change(within(dialogo).getByLabelText('Mês'), { target: { value: '11' } });
  fireEvent.click(within(dialogo).getByRole('checkbox', { name: /Mangueiro/ }));
  fireEvent.click(within(dialogo).getByRole('button', { name: 'Aplicar ao rascunho' }));
}

describe('T-233 · tratos culturais com o Núcleo', () => {
  it('operação nova entra no rascunho e salvar manda o plano inteiro, com id nulo para a nova', async () => {
    const { salvos } = abrirComGravador();
    await adicionarOperacao();
    expect(screen.getByText('Rascunho · 1 alteração')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    expect(await screen.findByText('Rascunho salvo.')).toBeTruthy();
    expect(salvos).toEqual([
      {
        fazendaId: 'fazenda-exemplo',
        ano: 2027,
        revisao: 3,
        operacoes: [
          {
            id: 'op-1',
            nome: 'Calagem',
            insumoId: 'i1',
            doseKgHa: 1200,
            mes: 10,
            pastos: [{ pastoId: 'p1', areaHa: 48.5 }],
          },
          {
            id: null,
            nome: 'Gessagem nov/26',
            insumoId: 'i1',
            doseKgHa: 900,
            mes: 11,
            pastos: [{ pastoId: 'p1', areaHa: 48.5 }],
          },
        ],
      },
    ]);
  });

  it('editar a operação existente mantém o id e salva a dose nova', async () => {
    const { salvos } = abrirComGravador();
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Calagem' }));
    const dialogo = await screen.findByRole('dialog');
    expect(within(dialogo).getByLabelText<HTMLInputElement>('Operação').value).toBe('Calagem');
    fireEvent.change(within(dialogo).getByLabelText('Dose'), { target: { value: '1500' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Aplicar ao rascunho' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    expect(await screen.findByText('Rascunho salvo.')).toBeTruthy();
    expect(salvos[0]?.operacoes).toEqual([
      {
        id: 'op-1',
        nome: 'Calagem',
        insumoId: 'i1',
        doseKgHa: 1500,
        mes: 10,
        pastos: [{ pastoId: 'p1', areaHa: 48.5 }],
      },
    ]);
  });

  it('publicar salva o rascunho e publica com a versão que a tela leu', async () => {
    const { publicados } = abrirComGravador();
    await adicionarOperacao();
    fireEvent.click(screen.getByRole('button', { name: 'Publicar v3' }));
    expect(await screen.findByText('Plano de tratos v3 publicado.')).toBeTruthy();
    expect(publicados).toEqual([{ fazendaId: 'fazenda-exemplo', ano: 2027, versaoEsperada: 2 }]);
  });

  it('sem permissão, a tela diz por que não gravou', async () => {
    abrirComGravador('sem_permissao');
    await adicionarOperacao();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    expect(await screen.findByText('Você não tem permissão para mudar os tratos desta fazenda.')).toBeTruthy();
  });

  it('dose vazia não entra no rascunho', async () => {
    abrirComGravador();
    fireEvent.click(await screen.findByRole('button', { name: 'Nova operação' }));
    const dialogo = await screen.findByRole('dialog');
    fireEvent.change(within(dialogo).getByLabelText('Operação'), { target: { value: 'Roçada' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Aplicar ao rascunho' }));
    expect(within(dialogo).getByRole('alert').textContent).toBe('Informe a dose em kg por hectare (maior que zero).');
  });
});
