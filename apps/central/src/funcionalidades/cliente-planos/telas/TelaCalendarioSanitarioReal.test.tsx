import type {
  DadosDoCalendarioSanitarioDaTelaDePlanos,
  PedidoDePublicarCalendario,
  PedidoDoRascunhoDoCalendario,
} from '@central/aplicacao';
import { falha, sucesso } from '@central/dominio';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';
import { paginaDoClienteDeExemplo } from '../../../app/composicaoDeExemplo';

const CALENDARIO: DadosDoCalendarioSanitarioDaTelaDePlanos = {
  ano: 2027,
  revisao: 5,
  produtos: [{ id: 'p1', nome: 'Vacina aftosa' }],
  titulo: 'Calendário sanitário 2027',
  versaoPublicada: 1,
  modeloDeBase: 'próprio',
  substitui: 'v1',
  vigenteDesde: '03/12/2026',
  epocas: ['aguas', 'aguas', 'aguas', 'seca', 'seca', 'seca', 'seca', 'seca', 'seca', 'aguas', 'aguas', 'aguas'],
  categorias: [{ id: 'c1', nome: 'Garrotes', detalhe: '', celulas: Array.from({ length: 12 }, () => null) }],
  modelos: [],
};

function abrirComGravador(recusa?: string) {
  const salvos: PedidoDoRascunhoDoCalendario[] = [];
  const publicados: PedidoDePublicarCalendario[] = [];
  const resposta = () => Promise.resolve(recusa === undefined ? sucesso(null) : falha({ codigo: recusa }));
  const paginaDoCliente = {
    ...paginaDoClienteDeExemplo,
    planos: {
      ...paginaDoClienteDeExemplo.planos,
      calendarioSanitario: () => Promise.resolve(sucesso({ origem: 'real' as const, conteudo: CALENDARIO })),
      gravacaoDoCalendarioSanitario: {
        salvarRascunho: (pedido: PedidoDoRascunhoDoCalendario) => {
          salvos.push(pedido);
          return resposta();
        },
        publicar: (pedido: PedidoDePublicarCalendario) => {
          publicados.push(pedido);
          return resposta();
        },
      },
    },
  };
  abrirComoPapel('consultor', '/fazendas/fazenda-exemplo/calendario-sanitario', { paginaDoCliente });
  return { salvos, publicados };
}

async function preencherMarco() {
  fireEvent.click(await screen.findByRole('button', { name: 'Preencher Garrotes, mar' }));
  const dialogo = screen.getByRole('dialog');
  fireEvent.click(within(dialogo).getByRole('button', { name: 'Adicionar produto' }));
  fireEvent.change(within(dialogo).getByLabelText('Dose'), { target: { value: '2,5' } });
  fireEvent.click(within(dialogo).getByRole('checkbox'));
  fireEvent.click(within(dialogo).getByRole('button', { name: 'Aplicar no rascunho' }));
}

describe('T-241 · calendário sanitário com o Núcleo (D-353)', () => {
  it('a célula guarda produto, dose e unidade, e salvar manda o rascunho inteiro com a revisão lida', async () => {
    const { salvos } = abrirComGravador();
    await preencherMarco();
    expect(screen.getByRole('button', { name: /Garrotes, mar: Vacina aftosa · obrig\./ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    expect(await screen.findByText('Rascunho salvo.')).toBeTruthy();
    expect(salvos).toEqual([
      {
        fazendaId: 'fazenda-exemplo',
        ano: 2027,
        revisao: 5,
        itens: [{ categoriaId: 'c1', mes: 3, produtoId: 'p1', dose: 2.5, unidadeDose: 'ml', obrigatorio: true }],
      },
    ]);
  });

  it('categoria sem nenhum mês ainda abre as células para começar o calendário', async () => {
    abrirComGravador();
    expect(await screen.findByRole('button', { name: 'Preencher Garrotes, jan' })).toBeTruthy();
    expect(screen.queryByText('Sem calendário para esta categoria')).toBeNull();
  });

  it('dose vazia não entra no rascunho', async () => {
    abrirComGravador();
    fireEvent.click(await screen.findByRole('button', { name: 'Preencher Garrotes, mar' }));
    const dialogo = screen.getByRole('dialog');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Adicionar produto' }));
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Aplicar no rascunho' }));
    expect(within(dialogo).getByRole('alert').textContent).toBe('Informe a dose de cada produto (maior que zero).');
  });

  it('publicar com versão desatualizada explica o que fazer e não esconde a recusa', async () => {
    const { salvos, publicados } = abrirComGravador('versao_desatualizada');
    await preencherMarco();
    fireEvent.click(screen.getByRole('button', { name: 'Publicar v2' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Publicar v2' }));
    expect(
      await screen.findByText('Saiu uma versão nova depois que você abriu. Recarregue a tela antes de publicar.'),
    ).toBeTruthy();
    expect(salvos).toHaveLength(1);
    expect(publicados).toEqual([]);
  });
});
