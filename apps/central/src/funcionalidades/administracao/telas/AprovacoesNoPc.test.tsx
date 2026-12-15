import { autorNaFazendaDaPessoa, type FazendaDaPessoa } from '@central/aplicacao';
import {
  excecoesParaAutorizar,
  permissoesEfetivas,
  type ExcecaoDePermissao,
  type PedidoDeAprovacao,
} from '@central/dominio';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirCentral, ADMIN_DA_FAZENDA_DE_TESTE, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';

const EU = ADMIN_DA_FAZENDA_DE_TESTE.usuarioId;

const COMPRA_DE_INSUMO: PedidoDeAprovacao = {
  id: 'pedido-compra-de-sal',
  fazendaId: 'f1',
  versao: 1,
  tipo: 'compra_venda',
  titulo: 'Compra de 40 sacos de sal mineral',
  detalhe: 'Fornecedor da cidade, entrega na sede',
  solicitanteId: 'gerente',
  solicitadoEm: '2026-12-01T12:00:00Z',
  situacao: 'pendente',
  motivo: null,
  decididoPor: null,
  decididoEm: null,
};

function capataz(excecoes: ReadonlyArray<ExcecaoDePermissao>): FazendaDaPessoa {
  return {
    fazendaId: 'f1',
    nome: 'Serra Dourada',
    clienteNome: 'Agropecuária',
    papel: 'capataz',
    perfil: 'capataz',
    excecoes: excecoesParaAutorizar(excecoes),
    permissoes: permissoesEfetivas('capataz', excecoes),
  };
}

function abrir(fazenda: FazendaDaPessoa, caminho: string) {
  return abrirCentral({
    flags: CENTRAL_COMPLETA,
    caminho,
    estadoInicial: { tipo: 'ativa', sessao: { usuarioId: EU } },
    fazendasDaPessoa: [fazenda],
    gestao: {
      autor: autorNaFazendaDaPessoa(EU, fazenda),
      pedidos: [COMPRA_DE_INSUMO],
      equipe: [],
      nomes: [{ usuarioId: 'gerente', nome: 'Marcos Vieira', papel: 'gerente' }],
      retiros: [],
    },
  });
}

describe('T-403 · D-1043 · a área de aprovações no PC segue o "aprovar" da pessoa', () => {
  it('o capataz com aprovar ligado vê Aprovações no menu, abre a T-403 e decide a compra de insumo', async () => {
    abrir(capataz([{ permissao: 'aprovar', estado: 'liga' }]), '/fazenda/f1/aprovacoes');
    const menu = await screen.findByRole('navigation', { name: 'Navegação principal' });
    expect(within(menu).getByRole('link', { name: 'Aprovações' })).toBeTruthy();
    expect(await screen.findByRole('heading', { name: 'Compra de 40 sacos de sal mineral' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Aprovar' }));

    expect(await screen.findByText('Nenhum pedido aqui')).toBeTruthy();
  });

  it('o capataz sem aprovar não vê a área, e a rota direta mostra que ela não está liberada', async () => {
    abrir(capataz([]), '/fazenda/f1/aprovacoes');
    expect(await screen.findByRole('heading', { name: 'As aprovações não estão liberadas para você' })).toBeTruthy();
    const menu = screen.getByRole('navigation', { name: 'Navegação principal' });
    expect(within(menu).queryByRole('link', { name: 'Aprovações' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Aprovar' })).toBeNull();
  });
});
