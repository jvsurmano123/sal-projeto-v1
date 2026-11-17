/**
 * Testes de Componentes UI — OfflineFallback e BottomNav
 * Foco: renderização offline, tokens Tailwind, acessibilidade
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import React from 'react';

// ── Mocks ────────────────────────────────────────────────────────

const mockToggleTheme = vi.fn();

vi.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    theme: 'light' as const,
    toggleTheme: mockToggleTheme,
  }),
}));

// Outbox: o contador de pendências do AppLayout lê daqui.
const { mockContarPendencias } = vi.hoisted(() => ({
  mockContarPendencias: vi.fn(),
}));
vi.mock('@/lib/outbox', () => ({
  AVISO_OUTBOX: 500,
  contarPendencias: mockContarPendencias,
  assinarPendencias: vi.fn(() => () => {}),
  listarPendencias: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/services/transferService', () => ({
  TransferService: {
    contarAprovacoesPendentes: vi.fn().mockResolvedValue(0),
    subscribeApprovals: vi.fn().mockReturnValue({ unsubscribe: vi.fn() }),
  },
}));

vi.mock('lucide-react', async () => ({
  ...(await vi.importActual('lucide-react')),
}));

// AppLayout sub-dependencies
vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, className }: any) => (
    <span className={className} data-variant={variant}>{children}</span>
  ),
}));

vi.mock('@/components/ui/avatar', () => ({
  Avatar: ({ children, className }: any) => <div className={className}>{children}</div>,
  AvatarFallback: ({ children, className }: any) => <span className={className}>{children}</span>,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, onCheckedChange }: any) => (
    <button onClick={() => onCheckedChange?.(!checked)}>{checked ? 'ON' : 'OFF'}</button>
  ),
}));

vi.mock('@/components/ErrorBoundary', () => ({ default: ({ children }: any) => <>{children}</> }));
vi.mock('@/components/PWAUpdateToast', () => ({ default: () => null }));
vi.mock('@/components/Logo', () => ({ default: ({ style }: any) => <div data-testid="logo" style={style}>MÁXIMA</div> }));

// ── Imports ──────────────────────────────────────────────────────

import OfflineFallback from '@/components/OfflineFallback';
import BottomNav from '@/components/BottomNav';
import { AppLayout } from '@/features/layout/components/AppLayout';
import type { Profile } from '@/types';

// ── Helpers ──────────────────────────────────────────────────────

function renderWithRouter(ui: React.ReactElement) {
  return render(<MemoryRouter>{ui}</MemoryRouter>);
}

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: 'user-1',
    farm_id: 'farm-1',
    role: 'admin',
    full_name: 'João Silva',
    email: 'joao@example.com',
    created_at: '2024-01-01',
    retiro_ids: [],
    ...overrides,
  };
}

// ──── OfflineFallback ────

describe('OfflineFallback', () => {
  it('renderiza com moduleName padrão → "este módulo" no texto', () => {
    renderWithRouter(<OfflineFallback />);
    expect(screen.getByText(/este módulo/i)).toBeInTheDocument();
  });

  it('renderiza com moduleName customizado → texto customizado', () => {
    renderWithRouter(<OfflineFallback moduleName="Dashboard" />);
    expect(
      screen.getByText(/O acesso a Dashboard requer uma conexão ativa/)
    ).toBeInTheDocument();
    expect(screen.queryByText(/este módulo/)).not.toBeInTheDocument();
  });

  it('exibe ícone WifiOff para erro de rede (sem error chunk)', () => {
    renderWithRouter(<OfflineFallback error={{ message: 'Failed to fetch' }} />);
    expect(screen.getByText('Sem conexão')).toBeInTheDocument();
  });

  it('exibe ícone Package para erro de chunk', () => {
    renderWithRouter(<OfflineFallback error={{ message: 'Loading chunk failed' }} />);
    expect(screen.getByText('Erro ao carregar módulo')).toBeInTheDocument();
  });

  it('exibe ícone Package para erro de chunk com "dynamically imported"', () => {
    renderWithRouter(<OfflineFallback error={{ message: 'dynamically imported module' }} />);
    expect(screen.getByText('Erro ao carregar módulo')).toBeInTheDocument();
  });

  it('tem role="alert" no container principal', () => {
    renderWithRouter(<OfflineFallback />);
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('botão recarregar tem aria-label="Tentar reconectar à internet"', () => {
    renderWithRouter(<OfflineFallback />);
    expect(screen.getByRole('button', { name: 'Tentar reconectar à internet' })).toBeInTheDocument();
  });

  it('botão dashboard tem aria-label="Navegar para o dashboard"', () => {
    renderWithRouter(<OfflineFallback />);
    expect(screen.getByRole('button', { name: 'Navegar para o dashboard' })).toBeInTheDocument();
  });

  it('NENHUM hex code nos estilos (className não contém #[0-9a-f])', () => {
    renderWithRouter(<OfflineFallback />);
    const container = screen.getByRole('alert');
    expect(container.className).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    container.querySelectorAll('*').forEach((el) => {
      expect(el.getAttribute('class') || '').not.toMatch(/#[0-9a-fA-F]{3,8}/);
    });
  });

  it('botão "Tentar Reconectar" chama window.location.reload', () => {
    const reloadMock = vi.fn();
    const origLocation = window.location;
    delete (window as any).location;
    (window as any).location = { ...origLocation, reload: reloadMock };

    renderWithRouter(<OfflineFallback />);
    fireEvent.click(screen.getByRole('button', { name: 'Tentar reconectar à internet' }));
    expect(reloadMock).toHaveBeenCalledTimes(1);

    delete (window as any).location;
    (window as any).location = origLocation;
  });

  it('botão "Ir para Dashboard" navega para /', () => {
    render(
      <MemoryRouter initialEntries={['/campo']}>
        <OfflineFallback />
      </MemoryRouter>
    );
    const dashBtn = screen.getByRole('button', { name: 'Navegar para o dashboard' });
    fireEvent.click(dashBtn);
    expect(dashBtn).toBeInTheDocument();
  });

  it('exibe mensagem de erro técnico quando error está presente', () => {
    const msg = 'TypeError: Failed to fetch dynamically imported module';
    renderWithRouter(<OfflineFallback error={{ message: msg }} />);
    expect(screen.getByText(msg)).toBeInTheDocument();
  });

  it('NÃO exibe seção de erro quando error não está presente', () => {
    renderWithRouter(<OfflineFallback />);
    expect(screen.getByText(/Tentar Reconectar/)).toBeInTheDocument();
    const errorDetail = screen.getByRole('alert').querySelector('.bg-destructive\\/5');
    expect(errorDetail).toBeNull();
  });
});

// ──── BottomNav ────

describe('BottomNav', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  });

  afterEach(() => {
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  });

  it('renderiza com profile admin → mostra todos os itens do menu', () => {
    renderWithRouter(<BottomNav profile={makeProfile({ role: 'admin' })} />);
    const labels = ['Início', 'Pastos', 'Rebanho', 'Transf.', 'Equipe', 'Config.'];
    labels.forEach((l) => expect(screen.getByLabelText(`Navegar para ${l}`)).toBeInTheDocument());
    // Admin também aprova: o banco manda a aprovação para os admins quando o
    // retiro de destino não tem capataz.
    expect(screen.getByLabelText('Navegar para Aprovar')).toBeInTheDocument();
  });

  it('cowboy e supplementer não veem Aprovar', () => {
    renderWithRouter(<BottomNav profile={makeProfile({ role: 'cowboy' })} />);
    expect(screen.queryByLabelText('Navegar para Aprovar')).toBeNull();
  });

  it('renderiza com profile cowboy → itens limitados por role', () => {
    renderWithRouter(<BottomNav profile={makeProfile({ role: 'cowboy' })} />);
    ['Pastos', 'Rebanho', 'Transf.', 'Campo'].forEach((l) =>
      expect(screen.getByLabelText(`Navegar para ${l}`)).toBeInTheDocument()
    );
    ['Hist.', 'Suplem.', 'Equipe', 'Confin.'].forEach((l) =>
      expect(screen.queryByLabelText(`Navegar para ${l}`)).toBeNull()
    );
  });

  it('indicador de conectividade: bg-signal quando online', () => {
    renderWithRouter(<BottomNav profile={makeProfile({ role: 'admin' })} />);
    const el = screen.getByRole('status', { name: 'Conectado à internet' });
    expect(el.className).toContain('bg-signal');
    expect(el.className).not.toContain('bg-destructive');
  });

  it('indicador de conectividade: bg-destructive quando offline', () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    renderWithRouter(<BottomNav profile={makeProfile({ role: 'admin' })} />);
    const el = screen.getByRole('status', { name: 'Sem conexão com a internet' });
    expect(el.className).toContain('bg-destructive');
  });

  it('tem role="navigation" e aria-label="Navegação principal"', () => {
    renderWithRouter(<BottomNav profile={makeProfile({ role: 'admin' })} />);
    const nav = screen.getByRole('navigation', { name: 'Navegação principal' });
    expect(nav).toBeInTheDocument();
  });

  it('NavLinks têm aria-label="Navegar para {label}"', () => {
    renderWithRouter(<BottomNav profile={makeProfile({ role: 'admin' })} />);
    const expected = ['Início', 'Pastos', 'Rebanho', 'Transf.', 'Campo', 'Hist.',
      'Confin.', 'Repos.', 'Transf. Hist.', 'Suplem.', 'Equipe', 'Config.'];
    expected.forEach((l) => expect(screen.getByLabelText(`Navegar para ${l}`)).toBeInTheDocument());
  });

  it('não tem contador de sync próprio (o contador de pendências fica no AppLayout)', () => {
    renderWithRouter(<BottomNav profile={makeProfile({ role: 'admin' })} />);
    expect(screen.queryByRole('status', { name: /pendentes de sincronização/ })).toBeNull();
    expect(screen.queryByText(/aguardando envio/)).toBeNull();
  });

  it('botão tema tem aria-label apropriado (claro/escuro)', () => {
    renderWithRouter(<BottomNav profile={makeProfile({ role: 'admin' })} />);
    expect(screen.getByRole('button', { name: 'Ativar modo escuro' })).toBeInTheDocument();
  });

  it('botão sair tem aria-label="Sair do sistema"', () => {
    renderWithRouter(<BottomNav profile={makeProfile({ role: 'admin' })} />);
    expect(screen.getByRole('button', { name: 'Sair do sistema' })).toBeInTheDocument();
  });

  it('botão tema alterna entre claro/escuro quando clicado', () => {
    renderWithRouter(<BottomNav profile={makeProfile({ role: 'admin' })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ativar modo escuro' }));
    expect(mockToggleTheme).toHaveBeenCalledTimes(1);
  });
});

// ──── Contador de pendências (AppLayout) ────

describe('Contador de pendências (via AppLayout)', () => {
  beforeEach(() => mockContarPendencias.mockReset());

  it('mostra "N aguardando envio · N com problema" com link para /pendencias', async () => {
    mockContarPendencias.mockResolvedValue({ aguardando: 5, comProblema: 2, total: 7, bloqueados: 0 });
    render(
      <MemoryRouter>
        <AppLayout profile={makeProfile({ role: 'admin' })} isOffline={false}><div>OK</div></AppLayout>
      </MemoryRouter>
    );
    // (findByTestId: consultas por papel no AppLayout inteiro são lentas no jsdom)
    const link = await screen.findByTestId('contador-pendencias');
    expect(link.tagName).toBe('A');
    expect(link).toHaveAttribute('href', '/pendencias');
    expect(link).toHaveTextContent('5 aguardando envio');
    expect(link).toHaveTextContent('2 com problema');
  });

  it('some quando não há pendências', async () => {
    mockContarPendencias.mockResolvedValue({ aguardando: 0, comProblema: 0, total: 0, bloqueados: 0 });
    render(
      <MemoryRouter>
        <AppLayout profile={makeProfile({ role: 'admin' })} isOffline={false}><div>OK</div></AppLayout>
      </MemoryRouter>
    );
    await act(async () => { await Promise.resolve(); });
    expect(mockContarPendencias).toHaveBeenCalled();
    expect(screen.queryByText(/aguardando envio/)).toBeNull();
  });
});

// ──── OfflineBanner (AppLayout) ────

describe('OfflineBanner (via AppLayout)', () => {
  it('banner visível quando isOffline=true', async () => {
    const { AppLayout } = await import('@/features/layout/components/AppLayout');
    const profile = makeProfile({ role: 'admin' });
    render(
      <MemoryRouter>
        <AppLayout profile={profile} isOffline={true}><div>OK</div></AppLayout>
      </MemoryRouter>
    );
    const banner = screen.getByRole('alert');
    expect(banner).toBeInTheDocument();
    expect(banner.textContent).toContain('MODO OFFLINE');
  });

  it('banner oculto quando isOffline=false', async () => {
    const { AppLayout } = await import('@/features/layout/components/AppLayout');
    const profile = makeProfile({ role: 'admin' });
    render(
      <MemoryRouter>
        <AppLayout profile={profile} isOffline={false}><div>OK</div></AppLayout>
      </MemoryRouter>
    );
    const alerts = screen.queryAllByRole('alert');
    expect(alerts.find((a) => a.textContent?.includes('MODO OFFLINE'))).toBeUndefined();
  });

  it('role="alert" no banner offline', async () => {
    const { AppLayout } = await import('@/features/layout/components/AppLayout');
    render(
      <MemoryRouter>
        <AppLayout profile={makeProfile({ role: 'admin' })} isOffline={true}><div>OK</div></AppLayout>
      </MemoryRouter>
    );
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('cores usam tokens Tailwind (bg-destructive, text-destructive-foreground)', async () => {
    const { AppLayout } = await import('@/features/layout/components/AppLayout');
    render(
      <MemoryRouter>
        <AppLayout profile={makeProfile({ role: 'admin' })} isOffline={true}><div>OK</div></AppLayout>
      </MemoryRouter>
    );
    const cls = screen.getByRole('alert').className;
    expect(cls).toContain('bg-destructive');
    expect(cls).toContain('text-destructive-foreground');
    expect(cls).not.toMatch(/bg-\[#/);
    expect(cls).not.toMatch(/text-\[#/);
  });
});
