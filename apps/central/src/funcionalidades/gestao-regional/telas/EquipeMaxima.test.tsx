import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { sucesso } from '@central/dominio';
import { abrirComoPapel, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import { carteiraDaRegiao, type LinhasDaRegiao } from '../../../plataforma/supabase/regiaoDaGestao.ts';
import type { PessoaDaEquipeMaxima, PessoasDaEquipeMaximaDeExemplo } from '../tipos.ts';

const CO = 'centro-oeste';

function pessoa(parte: Partial<PessoaDaEquipeMaxima> & Pick<PessoaDaEquipeMaxima, 'usuarioId' | 'nome'>) {
  return {
    papel: 'consultor',
    regiaoId: CO,
    regiao: 'Centro-Oeste',
    ativo: true,
    clientes: 0,
    regiaoTemGestor: true,
    ...parte,
  } satisfies PessoaDaEquipeMaxima;
}

function equipeDeTeste(parte: Partial<PessoasDaEquipeMaximaDeExemplo> = {}): PessoasDaEquipeMaximaDeExemplo {
  return {
    origem: 'banco',
    regiao: 'Centro-Oeste',
    eu: 'marcos',
    alcance: 'gestor',
    regioesQueGerencio: [CO],
    regioes: [
      { id: CO, nome: 'Centro-Oeste' },
      { id: 'norte', nome: 'Norte' },
    ],
    pessoas: [
      pessoa({ usuarioId: 'marcos', nome: 'Marcos Coelho', papel: 'gestor', regiaoTemGestor: false }),
      pessoa({ usuarioId: 'renata', nome: 'Renata Alves', clientes: 3 }),
      pessoa({ usuarioId: 'bruno', nome: 'Bruno Sales', ativo: false }),
    ],
    ...parte,
  };
}

function abrirPessoas(papel: 'gestor' | 'diretoria', equipe: PessoasDaEquipeMaximaDeExemplo) {
  const lerPessoasDaEquipeMaxima = vi.fn(() => Promise.resolve(sucesso(equipe)));
  const gerirEquipeMaxima = vi.fn(() => Promise.resolve(sucesso({ clientes: 3, paraGestor: 3, paraDiretoria: 0 })));
  abrirComoPapel(papel, '/gestao/pessoas', {
    flags: CENTRAL_COMPLETA,
    regiao: { lerPessoasDaEquipeMaxima },
    canalDaGestao: { gerirEquipeMaxima },
  });
  return { lerPessoasDaEquipeMaxima, gerirEquipeMaxima };
}

describe('B2 · desativar membro da equipe Máxima', () => {
  it('a confirmação mostra quantos clientes saem e para onde vão; confirmar desativa e relê a lista', async () => {
    const { gerirEquipeMaxima, lerPessoasDaEquipeMaxima } = abrirPessoas('gestor', equipeDeTeste());
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir Renata Alves' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Desativar' }));
    const confirmacao = await screen.findByRole('dialog', { name: 'Desativar Renata Alves?' });
    expect(
      within(confirmacao).getByText('O acesso é cortado agora. Os 3 clientes vão para o gestor da região.'),
    ).toBeTruthy();
    fireEvent.click(within(confirmacao).getByRole('button', { name: 'Desativar agora' }));
    await waitFor(() => {
      expect(gerirEquipeMaxima).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'renata', comando: { tipo: 'desativar' } }),
      );
    });
    await waitFor(() => {
      expect(lerPessoasDaEquipeMaxima).toHaveBeenCalledTimes(2);
    });
    expect(screen.queryByRole('dialog', { name: 'Desativar Renata Alves?' })).toBeNull();
  });

  it('sem gestor ativo na região, os clientes vão para a diretoria', async () => {
    const equipe = equipeDeTeste({
      alcance: 'diretoria',
      regioesQueGerencio: [],
      eu: 'diretora',
      pessoas: [pessoa({ usuarioId: 'renata', nome: 'Renata Alves', clientes: 2, regiaoTemGestor: false })],
    });
    abrirPessoas('diretoria', equipe);
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir Renata Alves' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Desativar' }));
    expect(await screen.findByText('O acesso é cortado agora. Os 2 clientes vão para a diretoria.')).toBeTruthy();
  });

  it('sem clientes na carteira, a confirmação diz que nenhum cliente sai', async () => {
    const equipe = equipeDeTeste({ pessoas: [pessoa({ usuarioId: 'lucia', nome: 'Lúcia Prado' })] });
    abrirPessoas('gestor', equipe);
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir Lúcia Prado' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Desativar' }));
    expect(await screen.findByText('O acesso é cortado agora. Nenhum cliente na carteira.')).toBeTruthy();
  });

  it('reativar pede a volta do acesso para quem está desativado', async () => {
    const { gerirEquipeMaxima } = abrirPessoas('gestor', equipeDeTeste());
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir Bruno Sales' }));
    expect(screen.queryByRole('button', { name: 'Desativar' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Reativar' }));
    await waitFor(() => {
      expect(gerirEquipeMaxima).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'bruno', comando: { tipo: 'reativar' } }),
      );
    });
  });
});

describe('B2 · quem vê quais ações na equipe Máxima', () => {
  it('o gestor não vê "Trocar papel"; troca a região só entre as que gere', async () => {
    const { gerirEquipeMaxima } = abrirPessoas('gestor', equipeDeTeste({ regioesQueGerencio: [CO, 'norte'] }));
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir Renata Alves' }));
    expect(await screen.findByRole('button', { name: 'Trocar região' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Trocar papel' })).toBeNull();
    const regiao = screen.getByLabelText<HTMLSelectElement>('Nova região');
    expect([...regiao.options].map(({ textContent }) => textContent)).toEqual(['Norte']);
    fireEvent.click(screen.getByRole('button', { name: 'Trocar região' }));
    await waitFor(() => {
      expect(gerirEquipeMaxima).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'renata', comando: { tipo: 'trocar_regiao', regiaoId: 'norte' } }),
      );
    });
  });

  it('a diretoria troca o papel e escolhe a região quando o papel pede', async () => {
    const { gerirEquipeMaxima } = abrirPessoas(
      'diretoria',
      equipeDeTeste({ alcance: 'diretoria', regioesQueGerencio: [], eu: 'diretora' }),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir Renata Alves' }));
    fireEvent.change(await screen.findByLabelText('Novo papel'), { target: { value: 'gestor' } });
    fireEvent.change(screen.getByLabelText('Região do papel'), { target: { value: 'norte' } });
    fireEvent.click(screen.getByRole('button', { name: 'Trocar papel' }));
    await waitFor(() => {
      expect(gerirEquipeMaxima).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'renata',
          comando: { tipo: 'trocar_papel', papel: 'gestor', regiaoId: 'norte' },
        }),
      );
    });
  });

  it('ninguém abre ações sobre si mesmo', async () => {
    abrirPessoas('gestor', equipeDeTeste());
    expect(await screen.findByText('(você)')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Abrir Marcos Coelho' })).toBeNull();
  });

  it('o gestor só vê, sem ações, quem não é consultor da região dele', async () => {
    const equipe = equipeDeTeste({
      pessoas: [pessoa({ usuarioId: 'ana', nome: 'Ana Gestora', papel: 'gestor', regiaoTemGestor: false })],
    });
    abrirPessoas('gestor', equipe);
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir Ana Gestora' }));
    expect(await screen.findByText(/Você só vê esta pessoa/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Desativar' })).toBeNull();
  });
});

const LINHAS_COM_CONSULTORA_DESATIVADA: LinhasDaRegiao = {
  eu: 'marcos',
  hoje: '2026-12-10',
  equipe: [
    { usuario_id: 'marcos', papel: 'gestor', regiao_id: CO, ativo: true },
    { usuario_id: 'renata', papel: 'consultor', regiao_id: CO, ativo: true },
    { usuario_id: 'paula', papel: 'consultor', regiao_id: CO, ativo: true },
  ],
  usuarios: [
    { id: 'marcos', nome: 'Marcos Coelho', ativo: true },
    { id: 'renata', nome: 'Renata Alves', ativo: false },
    { id: 'paula', nome: 'Paula Menezes', ativo: true },
  ],
  regioes: [{ id: CO, nome: 'Centro-Oeste' }],
  fazendas: [
    { id: 'f1', cliente_id: 'c1' },
    { id: 'f2', cliente_id: 'c2' },
  ],
  clientes: [
    { id: 'c1', nome: 'Agropecuária Boa Vista' },
    { id: 'c2', nome: 'Fazenda Aurora' },
  ],
  atribuicoes: [
    {
      cliente_id: 'c1',
      consultor_id: 'renata',
      tipo: 'responsavel',
      inicio: '2026-01-01',
      fim: null,
      temporaria: false,
    },
    {
      cliente_id: 'c2',
      consultor_id: 'paula',
      tipo: 'responsavel',
      inicio: '2026-01-01',
      fim: null,
      temporaria: false,
    },
  ],
  contratos: [],
  visitas: [],
  composicoes: [],
  saudes: [],
};

describe('B2 · "Sem consultor" em destaque na carteira da região', () => {
  it('cliente de consultora desativada mostra o selo de atenção no lugar do nome, e o filtro isola o caso', async () => {
    const carteira = carteiraDaRegiao(LINHAS_COM_CONSULTORA_DESATIVADA);
    abrirComoPapel('gestor', '/gestao/carteira', {
      flags: CENTRAL_COMPLETA,
      regiao: { lerCarteiraDaRegiao: () => Promise.resolve(sucesso(carteira)) },
    });
    const tabela = await screen.findByRole('table', { name: 'Clientes da região' });
    const linha = within(tabela).getByRole('row', { name: /Agropecuária Boa Vista/ });
    const selo = within(linha).getByText('Sem consultor').closest('[data-estado]');
    expect(selo?.getAttribute('data-estado')).toBe('warning');
    expect(within(linha).queryByText('Renata Alves')).toBeNull();
    expect(within(tabela).getByText('Paula Menezes')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Sem consultor' }));
    expect(within(tabela).queryByRole('row', { name: /Fazenda Aurora/ })).toBeNull();
    expect(within(tabela).getByRole('row', { name: /Agropecuária Boa Vista/ })).toBeTruthy();
  });
});
