import type {
  Contrato,
  PedidoDeAprovacao,
  PessoaDaFazenda,
  TipoDoPedido,
  UsuarioParaAutorizar,
} from '@central/dominio';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirCentral, abrirComoPapel, ADMIN_DA_FAZENDA_DE_TESTE, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import { permissoesDaPessoaNaFazenda } from '../../../app/permissoesDeTeste';
import { porQueNaoDecide, type ItemDeAprovacao } from './TelaAprovacoesDaFazenda.tsx';

const EU = ADMIN_DA_FAZENDA_DE_TESTE.usuarioId;
const FAZENDA = 'f1';

const PEDIDO: PedidoDeAprovacao = {
  id: 'pedido-1',
  fazendaId: FAZENDA,
  versao: 1,
  tipo: 'abate',
  titulo: '120 bois gordos',
  detalhe: 'Lote T-03',
  solicitanteId: 'capataz',
  solicitadoEm: '2026-12-01T12:00:00Z',
  situacao: 'pendente',
  motivo: null,
  decididoPor: null,
  decididoEm: null,
};

const CAPATAZ: PessoaDaFazenda = {
  id: 'vinculo-1',
  fazendaId: FAZENDA,
  usuarioId: 'capataz',
  versao: 1,
  perfil: 'capataz',
  retiros: ['r1'],
  excecoes: [],
  ativo: true,
};

const CONTRATO: Contrato = {
  id: 'contrato-1',
  clienteId: 'cliente-exemplo',
  versao: 1,
  inicio: '2026-01-15',
  fim: '2027-01-14',
  renovacao: 'manual',
  fazendas: [{ fazendaId: 'fazenda-exemplo', frequencia: 'mensal' }],
  mensalidade: 9800,
  situacao: 'vigente',
};

function abrirFazenda(perfil: 'admin' | 'gerente', caminho: string) {
  const autor: UsuarioParaAutorizar = {
    id: EU,
    equipeMaxima: [],
    vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil, retiros: [] }],
  };
  return abrirCentral({
    flags: CENTRAL_COMPLETA,
    caminho,
    estadoInicial: { tipo: 'ativa', sessao: { usuarioId: EU } },
    fazendasDaPessoa: [
      {
        fazendaId: FAZENDA,
        nome: 'Serra Dourada',
        clienteNome: 'Agropecuária',
        papel: perfil,
        permissoes: permissoesDaPessoaNaFazenda(perfil),
      },
    ],
    gestao: {
      autor,
      pedidos: [PEDIDO],
      equipe: [CAPATAZ, { ...CAPATAZ, id: 'vinculo-2', usuarioId: EU, perfil }],
      nomes: [
        { usuarioId: 'capataz', nome: 'Zé Carlos', papel: 'capataz' },
        { usuarioId: EU, nome: 'João Ferraz', papel: perfil },
      ],
      retiros: [{ id: 'r1', nome: 'Barreiro' }],
    },
  });
}

function itemDoCampo(tipo: TipoDoPedido): ItemDeAprovacao {
  return { origem: 'campo', pedido: { ...PEDIDO, tipo, solicitanteId: 'capataz' } };
}

describe('T-403 · D-055 · aprovações da fazenda', () => {
  it('D-967/D-970/D-971 · a regra do campo é a do servidor', () => {
    expect(porQueNaoDecide(itemDoCampo('transferencia'), 'eu', 'capataz')).toContain('capataz do retiro de destino');
    expect(porQueNaoDecide(itemDoCampo('compra_venda'), 'eu', 'gerente')).toBe(
      'Só o admin ou o dono decide compra, venda e abate.',
    );
    expect(porQueNaoDecide(itemDoCampo('compra_venda'), 'eu', 'admin')).toBeNull();
    expect(porQueNaoDecide(itemDoCampo('abate'), 'eu', 'dono_cliente')).toBeNull();
    expect(porQueNaoDecide(itemDoCampo('ajuste_estoque'), 'eu', 'gerente')).toBeNull();
    expect(porQueNaoDecide(itemDoCampo('ajuste_estoque'), 'eu', 'admin')).toBeNull();
    expect(porQueNaoDecide(itemDoCampo('ajuste_estoque'), 'eu', 'capataz')).toBe(
      'Só o gerente, o admin ou o dono decide o ajuste de estoque.',
    );
  });

  it('o dono aprova e o pedido sai dos pendentes', async () => {
    abrirFazenda('admin', '/fazenda/f1/aprovacoes');
    fireEvent.click(await screen.findByRole('button', { name: 'Aprovar' }));
    expect(await screen.findByText('Nenhum pedido aqui')).toBeTruthy();
  });

  it('o gerente vê o abate, sem poder decidir', async () => {
    abrirFazenda('gerente', '/fazenda/f1/aprovacoes');
    expect(await screen.findByText('Só o dono decide este tipo de pedido.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Aprovar' })).toBeNull();
  });

  it('rejeitar exige motivo', async () => {
    abrirFazenda('admin', '/fazenda/f1/aprovacoes');
    fireEvent.click(await screen.findByRole('button', { name: 'Rejeitar' }));
    expect(screen.getByRole('button', { name: 'Confirmar rejeição' }).hasAttribute('disabled')).toBe(true);
  });
});

describe('T-406 · D-716 · equipe e permissões', () => {
  it('a pessoa não edita o próprio acesso e dá exceção a outra', async () => {
    abrirFazenda('admin', '/fazenda/f1/equipe');
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Zé Carlos' }));
    expect(screen.queryByRole('button', { name: 'Editar João Ferraz' })).toBeNull();
    fireEvent.click(screen.getByLabelText('Ver o painel da fazenda (PBC)'));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar acesso' }));
    expect(await screen.findByText('+ Ver o painel da fazenda (PBC)')).toBeTruthy();
  });

  it('capataz sem retiro é recusado com explicação', async () => {
    abrirFazenda('admin', '/fazenda/f1/equipe');
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Zé Carlos' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByLabelText('Barreiro'));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar acesso' }));
    expect(await screen.findByText('O capataz precisa de pelo menos um retiro.')).toBeTruthy();
  });
});

async function cartaoDosConvites(): Promise<HTMLElement> {
  const titulo = await screen.findByRole('heading', { name: 'Convidar para a fazenda' });
  const cartao = titulo.closest('section');
  if (cartao === null) throw new Error('O cartão de convites sumiu.');
  return cartao;
}

describe('T-406 · D-053 · convite da equipe da fazenda', () => {
  it('o dono cria o convite, vê o link para copiar e pode cancelar', async () => {
    abrirFazenda('admin', '/fazenda/f1/equipe');
    const convites = await cartaoDosConvites();
    fireEvent.change(within(convites).getByLabelText('Nome'), { target: { value: 'Maria Souza' } });
    fireEvent.change(within(convites).getByLabelText('E-mail'), { target: { value: 'maria@fazenda.test' } });
    fireEvent.click(within(convites).getByRole('button', { name: 'Criar convite' }));
    expect(await within(convites).findByText(/\/convite\/token-/)).toBeTruthy();
    fireEvent.click(await within(convites).findByRole('button', { name: 'Cancelar convite' }));
    await waitFor(() => {
      expect(within(convites).queryByRole('button', { name: 'Cancelar convite' })).toBeNull();
    });
  });

  it('capataz sem retiro não vira convite', async () => {
    abrirFazenda('admin', '/fazenda/f1/equipe');
    const convites = await cartaoDosConvites();
    fireEvent.change(within(convites).getByLabelText('Nome'), { target: { value: 'Tonho' } });
    fireEvent.change(within(convites).getByLabelText('E-mail'), { target: { value: 'tonho@fazenda.test' } });
    fireEvent.change(within(convites).getByLabelText('Papel'), { target: { value: 'capataz' } });
    fireEvent.click(within(convites).getByRole('button', { name: 'Criar convite' }));
    expect(await within(convites).findByText('Marque o retiro do capataz.')).toBeTruthy();
  });
});

describe('T-304 · D-622 · contratos', () => {
  const autor: UsuarioParaAutorizar = {
    id: 'gestor',
    equipeMaxima: ['gestor'],
    vinculos: [{ papel: 'gestor_regiao', fazendaId: 'fazenda-exemplo' }],
  };

  it('o gestor vê a vigência e o valor, e encerra o contrato', async () => {
    abrirComoPapel('gestor', '/gestao/contratos', {
      flags: CENTRAL_COMPLETA,
      gestao: { autor, contratos: [CONTRATO] },
    });
    expect(await screen.findByText('Vence em 43 dias')).toBeTruthy();
    expect(screen.getAllByText(/9\.800,00/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /Vence em 43 dias/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Registrar renovação' }));
    fireEvent.click(screen.getByRole('button', { name: 'Encerrar contrato' }));
    expect(await screen.findByText('Nenhum contrato aqui')).toBeTruthy();
  });
});
