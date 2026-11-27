/**
 * Guard central de rotas (RequireRole) e tabela rota → papéis.
 *
 * Além do guard isolado, testa a árvore de rotas REAL do App.tsx (`AppRoutes`,
 * com as páginas trocadas por marcadores) e os menus mobile (BottomNav e
 * MobileHome), que leem a mesma tabela `PAPEIS_POR_ROTA`.
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { usarBancoLocalDeTeste } from './helpers/bancoLocalDeTeste';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { RequireRole } from '@/features/auth/components/RequireRole';
import { PAPEIS_POR_ROTA, TODOS_OS_PAPEIS, papeisDaRota, podeAcessar } from '@/features/auth/permissoes';
import type { Profile } from '@/types';

// ─── Páginas viram marcadores: o teste olha só o roteamento e o guard ─────────
const { marcador } = vi.hoisted(() => ({
  marcador: (nome: string) => {
    // `React` é lido na renderização, depois dos imports.
    const Pagina = () => React.createElement('p', null, `pagina:${nome}`);
    return Pagina;
  },
}));

vi.mock('@/pages/Login', () => ({ default: marcador('Login') }));
vi.mock('@/pages/Signup', () => ({ default: marcador('Signup') }));
vi.mock('@/pages/Dashboard', () => ({ default: marcador('Inicio') }));
vi.mock('@/pages/Pastures', () => ({ default: marcador('Pastos') }));
vi.mock('@/pages/PastureRetirosPage', () => ({ default: marcador('Retiros') }));
vi.mock('@/pages/PastureCadastroPage', () => ({ default: marcador('CadastroPastos') }));
vi.mock('@/pages/PastureImportacaoPage', () => ({ default: marcador('ImportacaoPastos') }));
vi.mock('@/pages/PasturesLayout', async () => {
  const { Outlet: Saida } = await import('react-router-dom');
  return { default: Saida };
});
vi.mock('@/pages/TransferPage', () => ({ default: marcador('Transferencia') }));
vi.mock('@/pages/Supplements', () => ({ default: marcador('Suplementos') }));
vi.mock('@/pages/Users', () => ({ default: marcador('Equipe') }));
vi.mock('@/pages/TransferHistory', () => ({ default: marcador('HistoricoTransferencias') }));
vi.mock('@/pages/ApprovalsPage', () => ({ default: marcador('Aprovacoes') }));
vi.mock('@/pages/Confinement', () => ({ default: marcador('Confinamento') }));
vi.mock('@/pages/Replacement', () => ({ default: marcador('Reposicao') }));
vi.mock('@/features/plano-tatico/components/PlanoTaticoPage', () => ({ PlanoTaticoPage: marcador('PlanoTatico') }));
vi.mock('@/pages/DevComponents', () => ({ default: marcador('Dev') }));
vi.mock('@/features/field', () => ({ FieldModePage: marcador('Campo') }));
vi.mock('@/features/field/components/ProntoParaCampoPage', () => ({ default: marcador('ProntoParaCampo') }));
vi.mock('@/features/herd/components/HerdPage', () => ({ HerdPage: marcador('Rebanho') }));
vi.mock('@/features/reports/components/ReportsPage', () => ({ ReportsPage: marcador('Historico') }));
vi.mock('@/features/settings/components/SettingsPage', () => ({ SettingsPage: marcador('Configuracoes') }));
vi.mock('@/features/dashboard', () => ({ DashboardPage: marcador('Dashboard') }));
vi.mock('@/features/pendencias', () => ({ PendenciasPage: marcador('Pendencias') }));
vi.mock('@/features/dashboard/components/PastureAnalyticsPage', () => ({ PastureAnalyticsPage: marcador('Analytics') }));
vi.mock('@/features/layout', async () => {
  const { Outlet: Saida } = await import('react-router-dom');
  return { AppLayout: Saida };
});

// Dependências dos menus mobile
vi.mock('@/hooks/useTheme', () => ({ useTheme: () => ({ theme: 'light', toggleTheme: vi.fn() }) }));
vi.mock('@/services/transferService', () => ({
  TransferService: { contarAprovacoesPendentes: vi.fn().mockResolvedValue(0), subscribeApprovals: vi.fn(() => ({ unsubscribe: vi.fn() })) },
}));
vi.mock('@/features/herd/hooks/useBirths', () => ({ useBirths: () => ({ loading: false, registerBirth: vi.fn() }) }));
vi.mock('@/features/mortality/hooks/useMortality', () => ({ useMortality: () => ({ isSubmitting: false, registerDeath: vi.fn() }) }));
vi.mock('@/hooks/useOfflineData', () => ({ useOfflineData: () => ({ data: [], loading: false }) }));
vi.mock('@/features/herd/components/BirthFormModal', () => ({ BirthFormModal: () => null }));
vi.mock('@/features/mortality/components/DeathFormModal', () => ({ DeathFormModal: () => null }));

import { AppRoutes } from '@/App';
import BottomNav from '@/components/BottomNav';
import { MobileHome } from '@/components/MobileHome';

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
    expect(PAPEIS_POR_ROTA['/pendencias']).toEqual(TODOS_OS_PAPEIS);
  });

  it('Plano tático: admin, controller e capataz entram; vaqueiro, salgador e visualizador não', () => {
    for (const papel of ['admin', 'controller', 'foreman'] as const) expect(podeAcessar('/plano-tatico', papel)).toBe(true);
    for (const papel of ['cowboy', 'supplementer', 'viewer'] as const) expect(podeAcessar('/plano-tatico', papel)).toBe(false);
  });

  it('sub-rotas herdam da rota pai', () => {
    // (comparação com a própria tabela é proposital: o que se testa é a herança)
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


// ─── Rotas reais do App.tsx ──────────────────────────────────────────────────

/** Caminho → marcador da página que o App.tsx renderiza nele. */
const PAGINA_POR_CAMINHO: Record<string, string> = {
  '/': 'Inicio',
  '/dashboard': 'Dashboard',
  '/pastagens-analytics': 'Analytics',
  '/pastos': 'Pastos',
  '/pastos/retiros': 'Retiros',
  '/pastos/cadastro': 'CadastroPastos',
  '/pastos/importacao': 'ImportacaoPastos',
  '/rebanho': 'Rebanho',
  '/campo': 'Campo',
  '/pronto-para-o-campo': 'ProntoParaCampo',
  '/historico': 'Historico',
  '/confinamento': 'Confinamento',
  '/reposicao': 'Reposicao',
  '/plano-tatico': 'PlanoTatico',
  '/suplementos': 'Suplementos',
  '/suplementos/fabricacao': 'Suplementos',
  '/suplementos/estoque': 'Suplementos',
  '/usuarios': 'Equipe',
  '/transferencia': 'Transferencia',
  '/transferencias': 'HistoricoTransferencias',
  '/aprovacoes': 'Aprovacoes',
  '/configuracoes': 'Configuracoes',
  '/pendencias': 'Pendencias',
};

function renderizarApp(caminho: string, profile: Profile | null, logado = true) {
  return render(
    <MemoryRouter initialEntries={[caminho]}>
      <React.Suspense fallback={<p>carregando-modulo</p>}>
        <AppRoutes session={logado ? { user: { id: 'u1' } } : null} profile={profile} isOffline={false} onProfileUpdate={() => {}} />
      </React.Suspense>
    </MemoryRouter>,
  );
}

describe('Rotas reais do App.tsx × PAPEIS_POR_ROTA', () => {
  it('toda rota da tabela existe no App (admin abre cada uma)', async () => {
    for (const rota of Object.keys(PAPEIS_POR_ROTA)) {
      const { unmount } = renderizarApp(rota, perfil('admin'));
      expect(await screen.findByText(`pagina:${PAGINA_POR_CAMINHO[rota]}`)).toBeInTheDocument();
      unmount();
    }
  });

  const casos = Object.keys(PAGINA_POR_CAMINHO).flatMap((caminho) =>
    TODOS_OS_PAPEIS.map((papel) => [caminho, papel] as const),
  );

  it.each(casos)('%s com papel %s segue podeAcessar', async (caminho, papel) => {
    renderizarApp(caminho, perfil(papel));
    if (podeAcessar(caminho, papel)) {
      expect(await screen.findByText(`pagina:${PAGINA_POR_CAMINHO[caminho]}`)).toBeInTheDocument();
      expect(screen.queryByText('Acesso restrito')).toBeNull();
    } else {
      expect(await screen.findByText('Acesso restrito')).toBeInTheDocument();
      expect(screen.queryByText(`pagina:${PAGINA_POR_CAMINHO[caminho]}`)).toBeNull();
    }
  });

  it('rota desconhecida volta ao início; sem sessão, vai ao login', async () => {
    const { unmount } = renderizarApp('/nao-existe', perfil('cowboy'));
    expect(await screen.findByText('pagina:Inicio')).toBeInTheDocument();
    unmount();
    renderizarApp('/usuarios', null, false);
    expect(await screen.findByText('pagina:Login')).toBeInTheDocument();
  });
});

// ─── Menus mobile leem a mesma tabela ────────────────────────────────────────

/** Rotas que o BottomNav oferece (na ordem do menu). */
const ROTAS_BOTTOMNAV = ['/', '/pastos', '/rebanho', '/transferencia', '/campo', '/historico', '/confinamento',
  '/reposicao', '/plano-tatico', '/transferencias', '/suplementos', '/aprovacoes', '/usuarios', '/configuracoes'];

describe('BottomNav e MobileHome usam PAPEIS_POR_ROTA', () => {
  beforeEach(() => {
    // MobileHome lê lotes, pastos e raças do banco local (IndexedDB em memória)
    usarBancoLocalDeTeste();
  });

  it.each(TODOS_OS_PAPEIS.map((p) => [p]))('BottomNav para %s mostra só rotas permitidas', (papel) => {
    const { container } = render(
      <MemoryRouter><BottomNav profile={perfil(papel)} /></MemoryRouter>,
    );
    const links = Array.from(container.querySelectorAll('[data-nav-to]')).map((el) => el.getAttribute('data-nav-to'));
    expect(links).toEqual(ROTAS_BOTTOMNAV.filter((r) => podeAcessar(r, papel)));
    links.forEach((rota) => expect(PAPEIS_POR_ROTA[rota!]).toBeDefined());
  });

  it('MobileHome: vaqueiro vê Rebanho, Nascimento e Morte; salgador não vê Rebanho nem os registros', () => {
    const { unmount } = render(<MemoryRouter><MobileHome profile={perfil('cowboy')} /></MemoryRouter>);
    expect(screen.getByText('Rebanho')).toBeInTheDocument();
    expect(screen.getByText('Nascimento')).toBeInTheDocument();
    expect(screen.getByText('Morte')).toBeInTheDocument();
    expect(screen.queryByText('Equipe')).toBeNull();
    expect(screen.queryByText('Suplementos')).toBeNull();
    unmount();

    render(<MemoryRouter><MobileHome profile={perfil('supplementer')} /></MemoryRouter>);
    expect(screen.getByText('Modo Campo')).toBeInTheDocument();
    expect(screen.getByText('Config.')).toBeInTheDocument();
    expect(screen.queryByText('Rebanho')).toBeNull();
    expect(screen.queryByText('Nascimento')).toBeNull();
    expect(screen.queryByText('Morte')).toBeNull();
    expect(screen.queryByText('Dashboard')).toBeNull();
  });

  it('MobileHome: controller vê Suplementos e Dashboard, mas não Equipe', () => {
    render(<MemoryRouter><MobileHome profile={perfil('controller')} /></MemoryRouter>);
    expect(screen.getByText('Suplementos')).toBeInTheDocument();
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.queryByText('Equipe')).toBeNull();
    expect(screen.queryByText('Confinamento')).toBeNull();
  });
});
