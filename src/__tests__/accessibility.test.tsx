/**
 * Testes de Acessibilidade
 * Verifica aria-labels, roles, e tokens semânticos
 * (jest-axe não está instalado → verificações manuais)
 */

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import React from 'react';

// ── Mocks (mesmos do components.test.tsx) ────────────────────────

vi.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({ theme: 'light' as const, toggleTheme: vi.fn() }),
}));

vi.mock('@/lib/offlineSync', () => ({
  getPendingCount: vi.fn().mockResolvedValue(0),
  PENDING_QUEUE_KEY: 'pending_distributions_queue',
  MAX_RETRIES: 5,
  BASE_RETRY_DELAY_MS: 30000,
  MAX_QUEUE_SIZE: 200,
}));

vi.mock('@/services/transferService', () => ({
  TransferService: {
    contarAprovacoesPendentes: vi.fn().mockResolvedValue(0),
    subscribeApprovals: vi.fn().mockReturnValue({ unsubscribe: vi.fn() }),
  },
}));

// ── Imports ──────────────────────────────────────────────────────

import OfflineFallback from '@/components/OfflineFallback';
import BottomNav from '@/components/BottomNav';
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

// ── Constantes de tokens semânticos aceitáveis ───────────────────

const SEMANTIC_TEXT_TOKENS = [
  'text-foreground', 'text-card-foreground', 'text-primary-foreground',
  'text-secondary-foreground', 'text-muted-foreground', 'text-accent-foreground',
  'text-destructive', 'text-destructive-foreground', 'text-signal',
  'text-sidebar-foreground', 'text-warning-foreground',
  'text-destructive/80', 'text-muted-foreground/50', 'text-sidebar-foreground/60',
  'text-sidebar-foreground/80',
];

// ──────────────────────────────────────────────────────────────────
//  TAREFA 2: TESTES DE ACESSIBILIDADE
// ──────────────────────────────────────────────────────────────────

describe('Acessibilidade — OfflineFallback', () => {
  it('todos elementos interativos têm aria-label', () => {
    renderWithRouter(<OfflineFallback />);

    // Coleta todos os elementos interativos
    const buttons = screen.getAllByRole('button');
    expect(buttons.length).toBeGreaterThanOrEqual(2);

    buttons.forEach((btn) => {
      const ariaLabel = btn.getAttribute('aria-label');
      expect(ariaLabel).toBeTruthy();
      expect(ariaLabel!.length).toBeGreaterThan(0);
    });
  });

  it('container principal tem role="alert"', () => {
    renderWithRouter(<OfflineFallback />);
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('role="alert" contém texto descritivo do erro', () => {
    renderWithRouter(<OfflineFallback error={{ message: 'Network error' }} />);
    const alert = screen.getByRole('alert');
    // Deve ter pelo menos título e descrição
    expect(alert.textContent).toContain('Sem conexão');
    expect(alert.textContent).toMatch(/este módulo/);
  });

  it('botão recarregar tem aria-label descritivo', () => {
    renderWithRouter(<OfflineFallback />);
    const btn = screen.getByRole('button', {
      name: 'Tentar reconectar à internet',
    });
    expect(btn).toBeInTheDocument();
  });

  it('botão dashboard tem aria-label descritivo', () => {
    renderWithRouter(<OfflineFallback />);
    const btn = screen.getByRole('button', {
      name: 'Navegar para o dashboard',
    });
    expect(btn).toBeInTheDocument();
  });

  it('texto usa tokens semânticos (bg, text, border)', () => {
    renderWithRouter(<OfflineFallback />);
    const alert = screen.getByRole('alert');

    // Coleta todas as classes de todos os elementos dentro do alert
    const allElements = alert.querySelectorAll('*');
    let allClasses: string[] = [];
    allElements.forEach((el) => {
      const cls = el.getAttribute('class') || '';
      allClasses = allClasses.concat(cls.split(/\s+/));
    });

    // Adiciona também as classes do próprio alert
    const alertClasses = (alert.getAttribute('class') || '').split(/\s+/);
    allClasses = allClasses.concat(alertClasses);

    // Filtra classes que parecem ser de cor
    const colorClasses = allClasses.filter(
      (c) =>
        c.startsWith('bg-') ||
        c.startsWith('text-') ||
        c.startsWith('border-')
    );

    // Nenhuma classe de cor deve conter hex code ou ser do tipo bg-red-500, etc.
    colorClasses.forEach((cls) => {
      const hasHexCode = /#/.test(cls);
      expect(hasHexCode).toBe(false);

      // Não deve usar cores do Tailwind padrão (green-500, red-500, etc)
      const isAtomicTailwind =
        /^(bg|text|border)-(red|blue|green|yellow|purple|pink|indigo|gray|slate|zinc|neutral|stone|orange|amber|lime|emerald|teal|cyan|sky|violet|fuchsia|rose)-\d/.test(cls);
      expect(isAtomicTailwind).toBe(false);
    });
  });

  it('NENHUM hex code hardcoded nas classes', () => {
    renderWithRouter(<OfflineFallback />);
    const alert = screen.getByRole('alert');
    const allElements = alert.querySelectorAll('*');

    allElements.forEach((el) => {
      const cls = el.getAttribute('class') || '';
      expect(cls).not.toMatch(/bg-\[#/);
      expect(cls).not.toMatch(/text-\[#/);
      expect(cls).not.toMatch(/border-\[#/);
    });
  });
});

describe('Acessibilidade — BottomNav', () => {
  it('elemento nav tem role="navigation"', () => {
    const profile = makeProfile({ role: 'admin' });
    renderWithRouter(<BottomNav profile={profile} />);

    const nav = screen.getByRole('navigation');
    expect(nav).toBeInTheDocument();
    expect(nav.tagName).toBe('NAV');
  });

  it('nav tem aria-label descritivo', () => {
    const profile = makeProfile({ role: 'admin' });
    renderWithRouter(<BottomNav profile={profile} />);

    const nav = screen.getByRole('navigation');
    expect(nav.getAttribute('aria-label')).toBe('Navegação principal');
  });

  it('todos os NavLinks têm aria-label começando com "Navegar para"', () => {
    const profile = makeProfile({ role: 'admin' });
    renderWithRouter(<BottomNav profile={profile} />);

    const links = screen.getAllByRole('link');
    expect(links.length).toBeGreaterThan(0);

    links.forEach((link) => {
      const ariaLabel = link.getAttribute('aria-label');
      expect(ariaLabel).toBeTruthy();
      expect(ariaLabel).toMatch(/^Navegar para /);
    });
  });

  it('indicador de conectividade tem role="status"', () => {
    const profile = makeProfile({ role: 'admin' });
    renderWithRouter(<BottomNav profile={profile} />);

    const status = screen.getByRole('status', {
      name: 'Conectado à internet',
    });
    expect(status).toBeInTheDocument();
    expect(status.tagName).toBe('SPAN');
  });

  it('indicador de conectividade tem aria-label apropriado quando offline', () => {
    Object.defineProperty(navigator, 'onLine', {
      value: false,
      configurable: true,
    });
    const profile = makeProfile({ role: 'admin' });
    renderWithRouter(<BottomNav profile={profile} />);

    const status = screen.getByRole('status', {
      name: 'Sem conexão com a internet',
    });
    expect(status).toBeInTheDocument();

    // Restaura
    Object.defineProperty(navigator, 'onLine', {
      value: true,
      configurable: true,
    });
  });

  it('botão tema tem aria-label que descreve a ação', () => {
    const profile = makeProfile({ role: 'admin' });
    renderWithRouter(<BottomNav profile={profile} />);

    const themeBtn = screen.getByRole('button', {
      name: /Ativar modo (claro|escuro)/,
    });
    expect(themeBtn).toBeInTheDocument();
    // O aria-label deve conter "modo" (claro ou escuro)
    const ariaLabel = themeBtn.getAttribute('aria-label') || '';
    expect(ariaLabel).toMatch(/Ativar modo (claro|escuro)/);
  });

  it('botão sair tem aria-label="Sair do sistema"', () => {
    const profile = makeProfile({ role: 'admin' });
    renderWithRouter(<BottomNav profile={profile} />);

    const logoutBtn = screen.getByRole('button', {
      name: 'Sair do sistema',
    });
    expect(logoutBtn).toBeInTheDocument();
  });

  it('nenhum elemento interativo sem aria-label acessível', () => {
    const profile = makeProfile({ role: 'admin' });
    renderWithRouter(<BottomNav profile={profile} />);

    // Todos os botões devem ter aria-label
    const buttons = screen.getAllByRole('button');
    buttons.forEach((btn) => {
      const ariaLabel = btn.getAttribute('aria-label');
      // Botões podem ter texto visível em vez de aria-label
      // Verificamos que pelo menos um dos dois existe
      const hasLabel = ariaLabel || btn.textContent?.trim();
      expect(hasLabel).toBeTruthy();
    });
  });

  it('cores usam tokens semânticos (não hex codes nem cores atômicas)', () => {
    const profile = makeProfile({ role: 'admin' });
    renderWithRouter(<BottomNav profile={profile} />);

    const nav = screen.getByRole('navigation');
    const allElements = nav.querySelectorAll('*');

    allElements.forEach((el) => {
      const cls = el.getAttribute('class') || '';

      // Zero hex codes arbitrários
      expect(cls).not.toMatch(/bg-\[#/);
      expect(cls).not.toMatch(/text-\[#/);
      expect(cls).not.toMatch(/border-\[#/);

      // Zero cores atômicas do Tailwind (green-500, etc)
      const atomicColorMatch = cls.match(
        /\b(bg|text|border)-(red|blue|green|yellow|purple|pink|indigo|gray|slate|zinc|neutral|stone|orange|amber|lime|emerald|teal|cyan|sky|violet|fuchsia|rose)-\d/
      );
      expect(atomicColorMatch).toBeNull();
    });
  });

  it('indicador de conectividade usa bg-signal ou bg-destructive (tokens semânticos)', () => {
    const profile = makeProfile({ role: 'admin' });
    renderWithRouter(<BottomNav profile={profile} />);

    const status = screen.getByRole('status', {
      name: 'Conectado à internet',
    });
    const cls = status.getAttribute('class') || '';

    // Deve usar token semântico
    expect(cls).toContain('bg-signal');
    // Não deve usar cores atômicas
    expect(cls).not.toMatch(/bg-green-\d/);
    expect(cls).not.toMatch(/bg-red-\d/);
  });
});

describe('Acessibilidade — Verificações Globais', () => {
  it('OfflineFallback: todos botões são alcançáveis por teclado (focusable)', () => {
    renderWithRouter(<OfflineFallback />);

    const buttons = screen.getAllByRole('button');
    buttons.forEach((btn) => {
      // Botões nativos são focusable por padrão
      // Verificamos que não têm tabIndex negativo
      const tabIndex = btn.getAttribute('tabindex');
      if (tabIndex !== null) {
        expect(parseInt(tabIndex)).toBeGreaterThanOrEqual(0);
      }
    });
  });

  it('BottomNav: todos NavLinks são alcançáveis por teclado', () => {
    const profile = makeProfile({ role: 'admin' });
    renderWithRouter(<BottomNav profile={profile} />);

    const links = screen.getAllByRole('link');
    links.forEach((link) => {
      const tabIndex = link.getAttribute('tabindex');
      if (tabIndex !== null) {
        expect(parseInt(tabIndex)).toBeGreaterThanOrEqual(0);
      }
    });
  });

  it('OfflineFallback: contraste de cores — texto usa tokens semânticos de foreground/background', () => {
    renderWithRouter(<OfflineFallback />);

    const alert = screen.getByRole('alert');
    const allElements = alert.querySelectorAll('*');

    // Verifica que textos visíveis usam tokens semânticos
    const textElements = Array.from(allElements).filter((el) => {
      const cls = el.getAttribute('class') || '';
      return /text-/.test(cls) && el.textContent?.trim();
    });

    expect(textElements.length).toBeGreaterThan(0);

    textElements.forEach((el) => {
      const cls = el.getAttribute('class') || '';
      const textClasses = cls.split(/\s+/).filter((c) => c.startsWith('text-'));

      // Pelo menos uma classe de texto deve ser semântica
      const hasSemantic = textClasses.some((c) =>
        SEMANTIC_TEXT_TOKENS.some((t) => c === t || c.startsWith(t + '/'))
      );
      // Se não tiver classe text- explícita, herda do pai (ok)
      if (textClasses.length > 0) {
        expect(hasSemantic).toBe(true);
      }
    });
  });
});
