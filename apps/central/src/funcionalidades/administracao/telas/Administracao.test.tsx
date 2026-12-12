import type {
  Contrato,
  PedidoDeAprovacao,
  PessoaDaFazenda,
  TipoDoPedido,
  UsuarioParaAutorizar,
} from '@central/dominio';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { abrirCentral, abrirComoPapel, ADMIN_DA_FAZENDA_DE_TESTE, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import { permissoesDaPessoaNaFazenda } from '../../../app/permissoesDeTeste';
import { ConvitesDaFazenda } from '../componentes/ConvitesDaFazenda.tsx';
import { PessoaSemEmailDaFazenda } from '../componentes/PessoaSemEmailDaFazenda.tsx';
import { porQueNaoDecide, type ItemDeAprovacao } from '../porQueNaoDecide.ts';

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

type PapelDeTeste = 'admin' | 'gerente' | 'dono_cliente';

function vinculoDeTeste(papel: PapelDeTeste): UsuarioParaAutorizar['vinculos'][number] {
  if (papel === 'dono_cliente') return { papel: 'dono_cliente', fazendaId: FAZENDA };
  return { papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: papel, retiros: [] };
}

function equipeDeTeste(papel: PapelDeTeste): ReadonlyArray<PessoaDaFazenda> {
  if (papel === 'dono_cliente') return [CAPATAZ];
  return [CAPATAZ, { ...CAPATAZ, id: 'vinculo-2', usuarioId: EU, perfil: papel }];
}

function abrirFazenda(perfil: PapelDeTeste, caminho: string) {
  const autor: UsuarioParaAutorizar = { id: EU, equipeMaxima: [], vinculos: [vinculoDeTeste(perfil)] };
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
      equipe: equipeDeTeste(perfil),
      nomes: [
        { usuarioId: 'capataz', nome: 'Zé Carlos', papel: 'capataz' },
        { usuarioId: EU, nome: 'João Ferraz', papel: perfil },
      ],
      retiros: [{ id: 'r1', nome: 'Barreiro' }],
    },
  });
}

function naFazenda(papel: 'admin' | 'gerente' | 'capataz' | 'dono_cliente') {
  return { fazendaId: FAZENDA, nome: 'Serra Dourada', clienteNome: 'Agropecuária', papel, permissoes: [] };
}

function itemDoCampo(tipo: TipoDoPedido): ItemDeAprovacao {
  return { origem: 'campo', pedido: { ...PEDIDO, tipo, solicitanteId: 'capataz' } };
}

describe('T-403 · D-055 · aprovações da fazenda', () => {
  it('D-967/D-970/D-971 · a regra do campo é a do servidor', () => {
    expect(porQueNaoDecide(itemDoCampo('transferencia'), 'eu', naFazenda('capataz'))).toContain(
      'capataz do retiro de destino',
    );
    expect(porQueNaoDecide(itemDoCampo('compra_venda'), 'eu', naFazenda('gerente'))).toBe(
      'Só o admin ou o dono decide compra, venda e abate.',
    );
    expect(porQueNaoDecide(itemDoCampo('compra_venda'), 'eu', naFazenda('admin'))).toBeNull();
    expect(porQueNaoDecide(itemDoCampo('abate'), 'eu', naFazenda('dono_cliente'))).toBeNull();
    expect(porQueNaoDecide(itemDoCampo('ajuste_estoque'), 'eu', naFazenda('gerente'))).toBeNull();
    expect(porQueNaoDecide(itemDoCampo('ajuste_estoque'), 'eu', naFazenda('admin'))).toBeNull();
    expect(porQueNaoDecide(itemDoCampo('ajuste_estoque'), 'eu', naFazenda('capataz'))).toBe(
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
    expect(await screen.findByText('Só o admin ou o dono decide compra, venda e abate.')).toBeTruthy();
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

  it('B4 · T-406 · promover a admin na gaveta avisa que vira dono e tira os retiros', async () => {
    abrirFazenda('admin', '/fazenda/f1/equipe');
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Zé Carlos' }));
    const gaveta = screen.getByRole('dialog');
    fireEvent.change(within(gaveta).getByLabelText('Papel'), { target: { value: 'admin' } });
    expect(within(gaveta).getByText(/O admin vira dono da fazenda/)).toBeTruthy();
    expect(within(gaveta).queryByLabelText('Barreiro')).toBeNull();
  });
});

async function cartaoPeloTitulo(nome: string): Promise<HTMLElement> {
  const titulo = await screen.findByRole('heading', { name: nome });
  const cartao = titulo.closest('section');
  if (cartao === null) throw new Error(`O cartão "${nome}" sumiu.`);
  return cartao;
}

function cartaoDosConvites(): Promise<HTMLElement> {
  return cartaoPeloTitulo('Convidar para a fazenda');
}

function opcoesDoPapel(cartao: HTMLElement): ReadonlyArray<string> {
  return within(within(cartao).getByLabelText('Papel'))
    .getAllByRole('option')
    .map((opcao) => opcao.textContent);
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

describe('B4 · T-406 · o dono convida o admin e cria a pessoa sem e-mail', () => {
  it.each([['admin' as const], ['dono_cliente' as const]])(
    'B4 · T-406 · %s vê a opção "Admin da fazenda (dono)" no convite e na pessoa sem e-mail',
    async (papel) => {
      abrirFazenda(papel, '/fazenda/f1/equipe');
      expect(opcoesDoPapel(await cartaoDosConvites())).toContain('Admin da fazenda (dono)');
      expect(opcoesDoPapel(await cartaoPeloTitulo('Pessoa sem e-mail'))).toContain('Admin da fazenda (dono)');
    },
  );

  it('B4 · T-406 · o gerente não convida ninguém: sem opção de admin e sem os cartões', () => {
    const { container } = render(
      <>
        <ConvitesDaFazenda fazendaId={FAZENDA} papel="gerente" retiros={[{ id: 'r1', nome: 'Barreiro' }]} />
        <PessoaSemEmailDaFazenda
          fazendaId={FAZENDA}
          papel="gerente"
          retiros={[{ id: 'r1', nome: 'Barreiro' }]}
          aoCriar={() => undefined}
        />
      </>,
    );
    expect(container.textContent).toBe('');
    expect(screen.queryByText('Admin da fazenda (dono)')).toBeNull();
  });

  it('B4 · T-406 · com Admin escolhido os retiros somem e o convite sai como admin, sem retiro', async () => {
    const { casosDeUso } = abrirFazenda('admin', '/fazenda/f1/equipe');
    const criar = vi.spyOn(casosDeUso.acesso.convites, 'criar');
    const convites = await cartaoDosConvites();
    fireEvent.click(within(convites).getByLabelText('Barreiro'));
    fireEvent.change(within(convites).getByLabelText('Papel'), { target: { value: 'admin' } });
    expect(within(convites).queryByLabelText('Barreiro')).toBeNull();
    expect(within(convites).getByText(/O admin vira dono da fazenda/)).toBeTruthy();
    fireEvent.change(within(convites).getByLabelText('Nome'), { target: { value: 'Ana Ferraz' } });
    fireEvent.change(within(convites).getByLabelText('E-mail'), { target: { value: 'ana@fazenda.test' } });
    fireEvent.click(within(convites).getByRole('button', { name: 'Criar convite' }));
    expect(await within(convites).findByText(/\/convite\/token-/)).toBeTruthy();
    expect(criar).toHaveBeenCalledWith(
      expect.objectContaining({ alvo: { tipo: 'fazenda', fazendaId: FAZENDA, perfil: 'admin', retiros: [] } }),
    );
  });

  it('B4 · T-406 · a pessoa sem e-mail criada mostra o usuário e o código uma vez só', async () => {
    abrirFazenda('admin', '/fazenda/f1/equipe');
    const cartao = await cartaoPeloTitulo('Pessoa sem e-mail');
    expect(within(cartao).queryByLabelText('Barreiro')).toBeNull();
    fireEvent.change(within(cartao).getByLabelText('Nome da pessoa sem e-mail'), {
      target: { value: 'Tonho Vaqueiro' },
    });
    fireEvent.click(within(cartao).getByRole('button', { name: 'Criar pessoa sem e-mail' }));
    const aviso = await within(cartao).findByRole('status');
    expect(aviso.textContent).toContain('tonho.vaqueiro');
    expect(aviso.textContent).toContain('482913');
    expect(aviso.textContent).toContain('Entregue o código agora: ele aparece só esta vez.');
    fireEvent.click(within(cartao).getByRole('button', { name: 'Já entreguei o código' }));
    expect(within(cartao).queryByRole('status')).toBeNull();
    expect(within(cartao).queryByText(/482913/)).toBeNull();
  });

  it('B4 · T-406 · o capataz sem e-mail precisa de retiro', async () => {
    abrirFazenda('admin', '/fazenda/f1/equipe');
    const cartao = await cartaoPeloTitulo('Pessoa sem e-mail');
    fireEvent.change(within(cartao).getByLabelText('Nome da pessoa sem e-mail'), { target: { value: 'Zé Capataz' } });
    fireEvent.change(within(cartao).getByLabelText('Papel'), { target: { value: 'capataz' } });
    fireEvent.click(within(cartao).getByRole('button', { name: 'Criar pessoa sem e-mail' }));
    expect(await within(cartao).findByText('Marque o retiro do capataz.')).toBeTruthy();
    expect(within(cartao).getByLabelText('Barreiro')).toBeTruthy();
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
