/**
 * Guard central de rotas (RequireRole) e tabela rota → papéis.
 */
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { RequireRole } from '@/features/auth/components/RequireRole';
import { PAPEIS_POR_ROTA, papeisDaRota, podeAcessar } from '@/features/auth/permissoes';
import type { Profile } from '@/types';

function perfil(role: Profile['role']): Profile {
  return {
    id: 'u1',
    farm_id: 'farm-1',
    role,
    full_name: 'Teste',
    email: 't@example.com',
    created_at: '2026-01-01',
  } as Profile;
}

function renderizarEm(caminho: string, profile: Profile | null) {
  return render(
    <MemoryRouter initialEntries={[caminho]}>
      <Routes>
        <Route element={<RequireRole profile={profile} />}>
          <Route path="/" element={<p>Início</p>} />
          <Route path="/usuarios" element={<p>Página Equipe</p>} />
          <Route path="/suplementos/estoque" element={<p>Página Estoque</p>} />
          <Route path="/historico" element={<p>Página Histórico</p>} />
          <Route path="/configuracoes" element={<p>Página Configurações</p>} />
          <Route path="/pastos/retiros" element={<p>Página Retiros</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe('Tabela de papéis por rota', () => {
  it('espelha o menu: Equipe, Confinamento e Reposição só para admin', () => {
    expect(PAPEIS_POR_ROTA['/usuarios']).toEqual(['admin']);
    expect(PAPEIS_POR_ROTA['/confinamento']).toEqual(['admin']);
    expect(PAPEIS_POR_ROTA['/reposicao']).toEqual(['admin']);
  });

  it('sub-rotas herdam da rota pai', () => {
    expect(papeisDaRota('/suplementos/fabricacao')).toEqual(PAPEIS_POR_ROTA['/suplementos']);
    expect(papeisDaRota('/pastos/importacao')).toEqual(PAPEIS_POR_ROTA['/pastos']);
    expect(papeisDaRota('/usuarios/')).toEqual(PAPEIS_POR_ROTA['/usuarios']);
  });

  it('rota desconhecida fica restrita a admin', () => {
    expect(papeisDaRota('/rota-que-nao-existe')).toEqual(['admin']);
  });

  it('podeAcessar respeita o papel', () => {
    expect(podeAcessar('/campo', 'supplementer')).toBe(true);
    expect(podeAcessar('/suplementos', 'cowboy')).toBe(false);
    expect(podeAcessar('/historico', 'controller')).toBe(true);
    expect(podeAcessar('/aprovacoes', 'foreman')).toBe(true);
    expect(podeAcessar('/', 'viewer')).toBe(true);
    expect(podeAcessar('/usuarios', null)).toBe(false);
  });
});

describe('RequireRole', () => {
  it('renderiza a página para papel permitido', () => {
    renderizarEm('/usuarios', perfil('admin'));
    expect(screen.getByText('Página Equipe')).toBeInTheDocument();
  });

  it('bloqueia /usuarios para vaqueiro', () => {
    renderizarEm('/usuarios', perfil('cowboy'));
    expect(screen.queryByText('Página Equipe')).toBeNull();
    expect(screen.getByText('Acesso restrito')).toBeInTheDocument();
  });

  it('bloqueia /suplementos/estoque para salgador e libera para controller', () => {
    const { unmount } = renderizarEm('/suplementos/estoque', perfil('supplementer'));
    expect(screen.getByText('Acesso restrito')).toBeInTheDocument();
    unmount();
    renderizarEm('/suplementos/estoque', perfil('controller'));
    expect(screen.getByText('Página Estoque')).toBeInTheDocument();
  });

  it('bloqueia /historico para vaqueiro', () => {
    renderizarEm('/historico', perfil('cowboy'));
    expect(screen.getByText('Acesso restrito')).toBeInTheDocument();
  });

  it('libera /configuracoes para todos os papéis (aba de perfil)', () => {
    renderizarEm('/configuracoes', perfil('supplementer'));
    expect(screen.getByText('Página Configurações')).toBeInTheDocument();
  });

  it('usa a regra da rota pai em sub-rotas', () => {
    const { unmount } = renderizarEm('/pastos/retiros', perfil('supplementer'));
    expect(screen.getByText('Acesso restrito')).toBeInTheDocument();
    unmount();
    renderizarEm('/pastos/retiros', perfil('cowboy'));
    expect(screen.getByText('Página Retiros')).toBeInTheDocument();
  });

  it('mostra carregamento sem perfil', () => {
    renderizarEm('/usuarios', null);
    expect(screen.getByText('Carregando perfil...')).toBeInTheDocument();
    expect(screen.queryByText('Página Equipe')).toBeNull();
  });

  it('aceita lista explícita de papéis', () => {
    render(
      <MemoryRouter>
        <RequireRole profile={perfil('foreman')} roles={['admin']}>
          <p>Conteúdo</p>
        </RequireRole>
      </MemoryRouter>,
    );
    expect(screen.queryByText('Conteúdo')).toBeNull();
    expect(screen.getByText('Acesso restrito')).toBeInTheDocument();
  });
});
