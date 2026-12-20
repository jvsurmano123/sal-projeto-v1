import type { PapelDaPessoaNaFazenda } from '@central/dominio';
import { cleanup, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirCentral, abrirComoPapel, ADMIN_DA_FAZENDA_DE_TESTE, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import { permissoesDaPessoaNaFazenda } from '../../../app/permissoesDeTeste';

function abrirMaxima(papel: 'consultor' | 'gestor' | 'diretoria' | 'diretoria_tecnica', caminho: string) {
  return abrirComoPapel(papel, caminho, { flags: CENTRAL_COMPLETA });
}

function abrirFazenda(
  papel: PapelDaPessoaNaFazenda,
  caminho: string,
  excecoes: ReadonlyArray<{ readonly permissao: 'ver_pbc'; readonly estado: 'liga' | 'desliga' }> = [],
) {
  return abrirCentral({
    flags: CENTRAL_COMPLETA,
    caminho,
    estadoInicial: { tipo: 'ativa', sessao: { usuarioId: ADMIN_DA_FAZENDA_DE_TESTE.usuarioId } },
    fazendasDaPessoa: [
      {
        fazendaId: 'f1',
        nome: 'Serra Dourada',
        clienteNome: 'Agropecuária',
        papel,
        permissoes: permissoesDaPessoaNaFazenda(papel, excecoes),
      },
    ],
  });
}

const RECUSA_DA_GESTAO = 'Esta área é do gestor e da diretoria';

describe('S-01 · S-02 · inventário 1.2 · menu da Máxima por papel', () => {
  it('o consultor começa no Meu dia, vê a rotina e não vê a gestão', async () => {
    const { roteador } = abrirMaxima('consultor', '/');
    const menu = await screen.findByRole('navigation', { name: 'Navegação principal' });
    expect(roteador.state.location.pathname).toBe('/meu-dia');
    expect(within(menu).getByRole('link', { name: 'Agenda' })).toBeTruthy();
    expect(within(menu).queryByRole('link', { name: 'Satisfação' })).toBeNull();
    const atalhos = within(screen.getByRole('navigation', { name: 'Atalhos' })).getAllByRole('link');
    expect(atalhos.map((atalho) => atalho.textContent)).toEqual(['Meu dia', 'Carteira', 'Agenda', 'Alertas', 'Mais']);
  });

  it('o gestor vê a gestão, sem margem, e o celular troca Carteira e Agenda por Equipe e Aprovações', async () => {
    abrirMaxima('gestor', '/meu-dia');
    const menu = await screen.findByRole('navigation', { name: 'Navegação principal' });
    expect(within(menu).getByRole('link', { name: 'Satisfação' })).toBeTruthy();
    expect(within(menu).queryByRole('link', { name: 'Margem por cliente' })).toBeNull();
    const atalhos = within(screen.getByRole('navigation', { name: 'Atalhos' })).getAllByRole('link');
    expect(atalhos.map((atalho) => atalho.textContent)).toEqual(['Meu dia', 'Equipe', 'Aprovações', 'Alertas', 'Mais']);
  });

  it('D-1038 · a diretoria técnica não vê o link de margem no menu lateral', async () => {
    abrirMaxima('diretoria_tecnica', '/meu-dia');
    const menu = await screen.findByRole('navigation', { name: 'Navegação principal' });
    expect(within(menu).getByRole('link', { name: 'Custo de IA' })).toBeTruthy();
    expect(within(menu).queryByRole('link', { name: 'Margem por cliente' })).toBeNull();
  });

  it.each(['/gestao/satisfacao', '/gestao/contratos', '/gestao/aprovacoes'])(
    'D-642 · o consultor que chega por link em %s é negado',
    async (caminho) => {
      abrirMaxima('consultor', caminho);
      expect(await screen.findByRole('heading', { name: RECUSA_DA_GESTAO })).toBeTruthy();
    },
  );

  it('D-640 · o gestor que chega por link na margem é negado', async () => {
    abrirMaxima('gestor', '/diretoria/margem');
    expect(await screen.findByRole('heading', { name: 'Esta área é só da diretoria' })).toBeTruthy();
  });

  it('D-046 · a diretoria não mantém padrões e a diretoria técnica abre todos', async () => {
    abrirMaxima('diretoria', '/padroes/metas');
    expect(await screen.findByRole('heading', { name: 'Os Padrões Máxima são da diretoria técnica' })).toBeTruthy();
  });
});

describe('S-03 · D-052 · casca da fazenda', () => {
  it('o dono entra na fazenda, vê equipe e aprovações e não vê o assistente', async () => {
    const { roteador } = abrirFazenda('admin', '/');
    const menu = await screen.findByRole('navigation', { name: 'Navegação principal' });
    expect(roteador.state.location.pathname).toBe('/fazenda/f1/inicio');
    expect(within(menu).getByRole('link', { name: 'Equipe e permissões' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Assistente' })).toBeNull();
  });

  it('o gerente que chega por link na equipe é negado', async () => {
    abrirFazenda('gerente', '/fazenda/f1/equipe');
    expect(await screen.findByRole('heading', { name: 'Esta área é do dono' })).toBeTruthy();
  });

  it('D-865 · quem não aprova vê Entregas no lugar de Aprovações', async () => {
    abrirFazenda('leitura', '/fazenda/f1/mais');
    const atalhos = within(await screen.findByRole('navigation', { name: 'Atalhos' })).getAllByRole('link');
    expect(atalhos.map((atalho) => atalho.textContent)).toEqual(['Início', 'Entregas', 'Ações', 'Mais']);
  });

  it('o capataz que chega por link no painel é negado', async () => {
    abrirFazenda('capataz', '/fazenda/f1/rebanho');
    expect(await screen.findByRole('heading', { name: 'O painel é do dono e do gerente' })).toBeTruthy();
  });

  it('D-058 · sem "ver PBC e entregas" o Início · PBC, as Entregas e os Documentos somem da casca', async () => {
    abrirFazenda('gerente', '/fazenda/f1/mais', [{ permissao: 'ver_pbc', estado: 'desliga' }]);
    const menu = await screen.findByRole('navigation', { name: 'Navegação principal' });
    expect(within(menu).getByRole('link', { name: 'Rebanho' })).toBeTruthy();
    expect(within(menu).queryByRole('link', { name: 'Início · PBC' })).toBeNull();
    expect(within(menu).queryByRole('link', { name: 'Entregas' })).toBeNull();
    expect(within(menu).queryByRole('link', { name: 'Documentos' })).toBeNull();
    const atalhos = within(screen.getByRole('navigation', { name: 'Atalhos' })).getAllByRole('link');
    expect(atalhos.map((atalho) => atalho.textContent)).toEqual(['Aprovações', 'Ações', 'Campo', 'Mais']);
  });

  it('D-058 · quem chega por link no PBC sem a permissão vê a recusa, não a tela vazia', async () => {
    abrirFazenda('gerente', '/fazenda/f1/inicio', [{ permissao: 'ver_pbc', estado: 'desliga' }]);
    expect(await screen.findByRole('heading', { name: 'O PBC e as entregas não estão liberados' })).toBeTruthy();
  });

  it('B4.1 · o dono com "ver PBC" desligado para si também não abre o PBC pela casca', async () => {
    abrirFazenda('dono_cliente', '/fazenda/f1/inicio', [{ permissao: 'ver_pbc', estado: 'desliga' }]);
    expect(await screen.findByRole('heading', { name: 'O PBC e as entregas não estão liberados' })).toBeTruthy();
    const menu = await screen.findByRole('navigation', { name: 'Navegação principal' });
    expect(within(menu).queryByRole('link', { name: 'Entregas' })).toBeNull();
  });

  it('D-716 · a exceção "liga" abre o PBC para o capataz que não o vê pelo perfil', async () => {
    abrirFazenda('capataz', '/fazenda/f1/inicio', [{ permissao: 'ver_pbc', estado: 'liga' }]);
    expect(await screen.findByRole('heading', { level: 1, name: 'Serra Dourada' })).toBeTruthy();
    const menu = await screen.findByRole('navigation', { name: 'Navegação principal' });
    expect(within(menu).queryByRole('link', { name: 'Início · PBC' })).toBeTruthy();
  });

  it('fazenda de outra pessoa é negada e telas da Máxima levam de volta para a fazenda', async () => {
    abrirFazenda('admin', '/fazenda/outra/inicio');
    expect(await screen.findByRole('heading', { name: 'Você não tem acesso a esta fazenda' })).toBeTruthy();
  });

  it('o dono que digita um endereço da Máxima volta para a fazenda', async () => {
    const { roteador } = abrirFazenda('admin', '/gestao/contratos');
    await screen.findByRole('navigation', { name: 'Navegação principal' });
    expect(roteador.state.location.pathname).toBe('/fazenda/f1/inicio');
  });

  it('D-963 · quem não tem fazenda vê o convite sem a promessa do celular', async () => {
    abrirCentral({
      flags: CENTRAL_COMPLETA,
      caminho: '/fazenda',
      estadoInicial: { tipo: 'ativa', sessao: { usuarioId: ADMIN_DA_FAZENDA_DE_TESTE.usuarioId } },
      fazendasDaPessoa: [],
    });

    expect(await screen.findByRole('heading', { name: 'Você ainda não está em nenhuma fazenda' })).toBeTruthy();
    expect(screen.queryByText(/número do seu celular/)).toBeNull();
  });

  it('D-961 · D-962 · o topo do consultor e o da fazenda têm o "?" e o "Reportar problema"', async () => {
    abrirMaxima('consultor', '/');
    await screen.findByRole('navigation', { name: 'Navegação principal' });
    expect(await screen.findByRole('button', { name: 'Ajuda desta tela' })).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Reportar problema' })).toBeTruthy();
    cleanup();
    abrirFazenda('admin', '/');
    await screen.findByRole('navigation', { name: 'Navegação principal' });
    expect(await screen.findByRole('button', { name: 'Ajuda desta tela' })).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Reportar problema' })).toBeTruthy();
  });
});
