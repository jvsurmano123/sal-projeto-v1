import type {
  DadosDoPlanoTaticoDaTelaDePlanos,
  PedidoDePublicarPlanoTatico,
  PedidoDoRascunhoDoPlanoTatico,
} from '@central/aplicacao';
import { sucesso } from '@central/dominio';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';
import { paginaDoClienteDeExemplo } from '../../../app/composicaoDeExemplo';

const DADOS: DadosDoPlanoTaticoDaTelaDePlanos = {
  titulo: 'Plano Tático 2027',
  ano: 2027,
  revisao: 2,
  versaoPublicada: 1,
  alteracoes: 0,
  detalheDaBase: 'conteúdo da versão 1',
  editando: '',
  periodo: '2027',
  capacidadeDoConfinamento: 500,
  sistemaDoConfinamento: 'confinamento',
  versoes: [{ versao: 1, nota: 'Vigente desde 10/01/2027' }],
  categorias: [
    { id: 'cat-garrote', codigo: 'garrote', nome: 'Garrote' },
    { id: 'cat-novilha', codigo: 'novilha', nome: 'Novilha' },
  ],
  sistemas: [{ id: 'confinamento', nome: 'Confinamento', diasPadrao: 100, capacidade: 500, ativo: 'sim' }],
  entradas: [
    {
      id: 'e1',
      categoriaId: 'cat-garrote',
      data: '05/01/27',
      sistemaId: 'confinamento',
      cabecas: 300,
      dias: 100,
      saida: '15/04/27',
      situacao: 'planejada',
      cabecasReais: null,
    },
  ],
  meses: [],
};

function abrirComGravador() {
  const rascunhos: PedidoDoRascunhoDoPlanoTatico[] = [];
  const publicados: PedidoDePublicarPlanoTatico[] = [];
  const paginaDoCliente = {
    ...paginaDoClienteDeExemplo,
    planos: {
      ...paginaDoClienteDeExemplo.planos,
      planoTatico: () => Promise.resolve(sucesso({ origem: 'real' as const, conteudo: DADOS })),
      gravacaoDoPlanoTatico: {
        salvarRascunho: (pedido: PedidoDoRascunhoDoPlanoTatico) => {
          rascunhos.push(pedido);
          return Promise.resolve(sucesso(null));
        },
        publicar: (pedido: PedidoDePublicarPlanoTatico) => {
          publicados.push(pedido);
          return Promise.resolve(sucesso(null));
        },
      },
    },
  };
  abrirComoPapel('consultor', '/fazendas/fazenda-exemplo/plano-tatico', { paginaDoCliente });
  return { rascunhos, publicados };
}

async function cadastrarEntrada() {
  fireEvent.click(await screen.findByRole('tab', { name: /Entradas/ }));
  fireEvent.click(screen.getByRole('button', { name: '+ Nova entrada' }));
  const dialogo = screen.getByRole('dialog');
  fireEvent.change(within(dialogo).getByLabelText('Categoria'), { target: { value: 'cat-novilha' } });
  fireEvent.change(within(dialogo).getByLabelText('Data de entrada (dd/mm/aaaa)'), { target: { value: '10/02/27' } });
  fireEvent.change(within(dialogo).getByLabelText('Cabeças'), { target: { value: '120' } });
  fireEvent.click(within(dialogo).getByRole('button', { name: 'Adicionar ao rascunho' }));
}

describe('T-240 · Plano Tático com o leitor real (D-357, D-358)', () => {
  it('não mostra "Dados de exemplo" e salva o rascunho com a categoria da entrada', async () => {
    const { rascunhos } = abrirComGravador();
    expect(await screen.findByRole('heading', { level: 2, name: 'Plano Tático' })).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();

    await cadastrarEntrada();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));

    expect(rascunhos).toHaveLength(1);
    const pedido = rascunhos[0];
    expect(pedido?.fazendaId).toBe('fazenda-exemplo');
    expect(pedido?.ano).toBe(2027);
    expect(pedido?.revisao).toBe(2);
    expect(pedido?.entradas.at(-1)).toMatchObject({ categoriaId: 'cat-novilha', cabecas: 120 });
  });

  it('publica a versão seguinte com o conteúdo da tela', async () => {
    const { publicados } = abrirComGravador();
    await screen.findByRole('heading', { level: 2, name: 'Plano Tático' });

    fireEvent.click(await screen.findByRole('button', { name: /Publicar/ }));

    expect(publicados).toHaveLength(1);
    expect(publicados[0]?.versaoEsperada).toBe(1);
    expect(publicados[0]?.entradas).toHaveLength(1);
  });
});
