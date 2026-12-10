import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  abrirCentral,
  CONSULTOR_DE_TESTE,
  FAZENDA_EXEMPLO,
  NUCLEO_LIGADO,
  SESSAO_DO_CONSULTOR,
} from '../../../app/cenarioDeTeste';
import type { SaudeDaFazenda } from '@central/aplicacao';

const CONSULTOR_B = 'usuario-consultor-b';

const FAZENDA_EM_RISCO = {
  fazendaId: 'fazenda-rio-manso',
  nome: 'Fazenda Rio Manso',
  municipio: 'Nova Xavantina',
  uf: 'MT',
  clienteId: 'cliente-rio-manso',
  clienteNome: 'Pecuária Rio Manso',
};

const SEM_AREA = {
  nutricao: 'sem_base',
  pastagem: 'sem_base',
  sanidade: 'sem_base',
  rebanho: 'sem_base',
  rotina: 'sem_base',
} as const;

const SAUDE_EM_RISCO: SaudeDaFazenda = {
  fazendaId: 'fazenda-rio-manso',
  clienteId: 'cliente-rio-manso',
  situacao: 'calculada',
  nota: 41,
  faixa: 'vermelho',
  areas: { nutricao: 'vermelho', pastagem: 'amarelo', sanidade: 'verde', rebanho: 'amarelo', rotina: 'vermelho' },
};

const SAUDE_NA_META: SaudeDaFazenda = {
  fazendaId: 'fazenda-exemplo',
  clienteId: 'cliente-exemplo',
  situacao: 'calculada',
  nota: 84,
  faixa: 'verde',
  areas: { nutricao: 'verde', pastagem: 'verde', sanidade: 'verde', rebanho: 'verde', rotina: 'verde' },
};

function abrirCarteira(cenario: Parameters<typeof abrirCentral>[0] = {}) {
  return abrirCentral({
    ...SESSAO_DO_CONSULTOR,
    flags: NUCLEO_LIGADO,
    caminho: '/carteira',
    carteiras: { [CONSULTOR_DE_TESTE.usuarioId]: [FAZENDA_EXEMPLO] },
    ...cenario,
  });
}

function comDoisClientes() {
  return {
    carteiras: { [CONSULTOR_DE_TESTE.usuarioId]: [FAZENDA_EXEMPLO, FAZENDA_EM_RISCO] },
    resumoDaCarteira: {
      saudes: [SAUDE_NA_META, SAUDE_EM_RISCO],
      contratos: [{ clienteId: 'cliente-rio-manso', fim: '2027-01-31' }],
      ultimasVisitas: [
        { fazendaId: 'fazenda-rio-manso', dia: '2026-11-20' },
        { fazendaId: 'fazenda-exemplo', dia: '2026-11-28' },
      ],
      alertas: [{ fazendaId: 'fazenda-rio-manso' }, { fazendaId: 'fazenda-rio-manso' }],
    },
  };
}

describe('D-155 · D-624 · T-101 · carteira por cliente com a nota de saúde', () => {
  it('mostra as colunas da prancheta e a nota de cada cliente', async () => {
    abrirCarteira(comDoisClientes());
    await screen.findByText('41');

    const tabela = screen.getByRole('table');
    for (const titulo of ['Cliente · fazendas', 'Saúde', 'Nutrição', 'Pastagem', 'Sanidade', 'Rebanho', 'Rotina']) {
      expect(within(tabela).getByRole('columnheader', { name: new RegExp(titulo, 'u') })).toBeTruthy();
    }
    expect(within(tabela).getByRole('link', { name: 'Pecuária Rio Manso' })).toBeTruthy();
    expect(within(tabela).getByText('41')).toBeTruthy();
    expect(within(tabela).getByText('84')).toBeTruthy();
    expect(within(tabela).getAllByText(/em risco/u)).toHaveLength(1);
    expect(screen.getByText('2 clientes · 2 fazendas · saúde média 63')).toBeTruthy();
  });

  it('as áreas mostram o estado de cada uma e a renovação aparece', async () => {
    abrirCarteira(comDoisClientes());
    await screen.findByText('41');

    const tabela = screen.getByRole('table');
    const linha = within(tabela).getByRole('row', { name: /Pecuária Rio Manso/u });
    expect(within(linha).getAllByText('Crítico')).toHaveLength(3);
    expect(within(linha).getAllByText('Atenção')).toHaveLength(2);
    expect(within(linha).getByText('31/01/2027')).toBeTruthy();
    expect(within(linha).getByText('em 60 dias')).toBeTruthy();
    expect(within(linha).getByText('2')).toBeTruthy();
  });

  it('o filtro Em risco esconde o cliente na meta', async () => {
    abrirCarteira(comDoisClientes());

    fireEvent.click(await screen.findByRole('button', { name: 'Em risco · 1' }));

    expect(screen.queryByText('Agropecuária Exemplo')).toBeNull();
    expect(screen.getByText('Pecuária Rio Manso')).toBeTruthy();
  });

  it('o filtro de área mostra só quem está fora daquela área', async () => {
    abrirCarteira(comDoisClientes());
    await screen.findByText('Agropecuária Exemplo');

    fireEvent.change(screen.getByLabelText('Área'), { target: { value: 'nutricao' } });

    expect(await screen.findByText('Pecuária Rio Manso')).toBeTruthy();
    expect(screen.queryByText('Agropecuária Exemplo')).toBeNull();
  });

  it('cliente em implantação aparece sem nota e com o aviso de 30 dias', async () => {
    abrirCarteira({
      resumoDaCarteira: {
        saudes: [
          { ...SAUDE_NA_META, situacao: 'em_implantacao', nota: null, faixa: 'em_implantacao', areas: SEM_AREA },
        ],
      },
    });

    expect(await screen.findByText('sem base ainda')).toBeTruthy();
    const tabela = screen.getByRole('table');
    expect(within(tabela).getByText('1 fazenda · em implantação')).toBeTruthy();
  });

  it('a nota do consultor é a sem a satisfação (D-643)', async () => {
    abrirCarteira(comDoisClientes());
    await screen.findByText('41');

    expect(
      screen.getByText('Nota de saúde do consultor = resultados + alertas + rotina (sem a satisfação, D-643).'),
    ).toBeTruthy();
  });

  it('a fazenda do cliente abre a página da fazenda', async () => {
    const { roteador } = abrirCarteira();

    fireEvent.click(await screen.findByRole('link', { name: 'Agropecuária Exemplo' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Agropecuária Exemplo' })).toBeTruthy();
    expect(roteador.state.location.pathname).toBe('/fazendas/fazenda-exemplo/pbc');
  });

  it('DESIGN.md §13 · carregando, a tabela mostra o esqueleto com a forma das linhas', async () => {
    abrirCarteira({
      leitorDaCarteira: {
        lerFazendasComVinculo: () => new Promise(() => undefined),
        lerResumoDaCarteira: () => new Promise(() => undefined),
      },
    });

    const tabela = await screen.findByRole('table');
    expect(tabela.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
    expect(within(tabela).queryByRole('link')).toBeNull();
  });

  it('DESIGN.md §13 · consultor sem atribuição vê a carteira vazia com a ação de atualizar', async () => {
    abrirCarteira({ carteiras: {} });

    expect(await screen.findByRole('heading', { level: 2, name: 'Sua carteira está vazia' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Atualizar a carteira' })).toBeTruthy();
  });

  it('DESIGN.md §2.1 · sem sinal, o aviso é neutro e Tentar de novo lê a carteira outra vez', async () => {
    let leituras = 0;
    abrirCarteira({
      leitorDaCarteira: {
        lerFazendasComVinculo: () => {
          leituras += 1;
          return Promise.resolve(
            leituras === 1
              ? { ok: false, erro: { codigo: 'sem_conexao' } }
              : { ok: true, valor: [{ ...FAZENDA_EXEMPLO, municipio: undefined, uf: undefined, ativa: true }] },
          );
        },
        lerResumoDaCarteira: () =>
          Promise.resolve({ ok: true, valor: { saudes: [], contratos: [], ultimasVisitas: [], alertas: [] } }),
      },
    });

    expect((await screen.findByRole('alert')).textContent).toContain('Sem sinal');

    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'Agropecuária Exemplo' })).toBeTruthy();
    });
  });

  it('a carteira do outro consultor não aparece', async () => {
    abrirCarteira({
      carteiras: {
        [CONSULTOR_DE_TESTE.usuarioId]: [FAZENDA_EXEMPLO],
        [CONSULTOR_B]: [FAZENDA_EM_RISCO],
      },
    });

    expect(await screen.findByText('Agropecuária Exemplo')).toBeTruthy();
    const tabela = screen.getByRole('table');
    expect(within(tabela).queryByText('Pecuária Rio Manso')).toBeNull();
  });
});
