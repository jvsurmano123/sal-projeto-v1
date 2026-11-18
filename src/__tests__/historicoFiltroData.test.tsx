/**
 * Histórico: mudar a data do filtro NÃO pode trocar a tela por "Carregando
 * histórico..." nem disparar uma consulta a cada tecla.
 *
 * Bug: a consulta das distribuições tem o período na chave (filtro no servidor),
 * então cada valor digitado no campo de data refazia a consulta, o `loading`
 * ligava e o ReportsPage desmontava a tela inteira (inclusive os campos de data):
 * o usuário perdia o foco e não conseguia terminar de digitar.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { resetIdbStore, mockSupabase } from './setup';
import { usarBancoLocalDeTeste } from './helpers/bancoLocalDeTeste';
import { ReportsPage } from '@/features/reports/components/ReportsPage';
import type { Profile } from '@/types';

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

const FAZENDA = 'fazenda-1';
const perfil: Profile = {
  id: 'admin-1',
  farm_id: FAZENDA,
  role: 'admin',
  full_name: 'Admin',
  created_at: '2026-11-01T00:00:00Z',
};

/** Consultas feitas a `distributions` (uma por mudança de período aplicada). */
let consultasDistribuicoes = 0;

function servidorResponde() {
  mockSupabase.from.mockImplementation((tabela: string) => {
    const builder: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'in', 'gte', 'lte', 'lt', 'is', 'order', 'range', 'abortSignal', 'limit']) {
      builder[m] = () => builder;
    }
    // Conta requisições reais (uma `abortSignal` por página enviada), e não chamadas a `from`:
    // o hook monta a consulta uma vez só para checar se já há `limit`.
    if (tabela === 'distributions') {
      builder.abortSignal = () => {
        consultasDistribuicoes += 1;
        return builder;
      };
    }
    builder.then = (ok: (r: unknown) => unknown, falha?: (e: unknown) => unknown) =>
      Promise.resolve({ data: [], error: null }).then(ok, falha);
    return builder;
  });
}

function campos(container: HTMLElement) {
  const [inicio, fim] = Array.from(container.querySelectorAll<HTMLInputElement>('input[type="date"]'));
  return { inicio, fim };
}

async function abrir() {
  const r = render(
    <MemoryRouter>
      <ReportsPage profile={perfil} />
    </MemoryRouter>,
  );
  await waitFor(() => expect(r.container.querySelectorAll('input[type="date"]').length).toBe(2));
  // Espera o carregamento inicial terminar (sem tela de "Carregando").
  await waitFor(() => expect(screen.queryByText('Carregando histórico...')).toBeNull());
  return r;
}

const esperar = (ms: number) => act(() => new Promise<void>((ok) => setTimeout(ok, ms)));

beforeEach(() => {
  resetIdbStore();
  usarBancoLocalDeTeste();
  consultasDistribuicoes = 0;
  Object.defineProperty(navigator, 'onLine', { get: () => true, configurable: true });
  servidorResponde();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Histórico: filtro de período', () => {
  it('mudar a data mantém os campos na tela (sem trocar por "Carregando histórico...")', async () => {
    const { container } = await abrir();
    const { inicio } = campos(container);
    inicio.focus();

    fireEvent.change(inicio, { target: { value: '2025-03-05' } });

    // Nunca aparece a tela cheia de carregamento, e é o MESMO campo (não foi remontado).
    expect(screen.queryByText('Carregando histórico...')).toBeNull();
    expect(campos(container).inicio).toBe(inicio);
    expect(inicio.value).toBe('2025-03-05');

    await esperar(700);
    expect(screen.queryByText('Carregando histórico...')).toBeNull();
    expect(campos(container).inicio).toBe(inicio);
    expect(document.activeElement).toBe(inicio);
  });

  it('digitar o ano aos poucos não dispara uma consulta por tecla', async () => {
    const { container } = await abrir();
    const { inicio } = campos(container);
    const antes = consultasDistribuicoes;

    // O input de data emite um valor a cada dígito do ano (0002, 0020, 0202, 2026...).
    for (const v of ['0002-03-10', '0020-03-10', '0202-03-10', '2025-03-10']) {
      fireEvent.change(inicio, { target: { value: v } });
      expect(screen.queryByText('Carregando histórico...')).toBeNull();
    }
    await esperar(900);

    // Só o valor final válido gera consulta (e uma só).
    expect(consultasDistribuicoes - antes).toBe(1);
  });

  it('data apagada ou incompleta não consulta nem apaga o que está na tela', async () => {
    const { container } = await abrir();
    const { inicio } = campos(container);
    const antes = consultasDistribuicoes;

    fireEvent.change(inicio, { target: { value: '' } });
    await esperar(900);

    expect(consultasDistribuicoes).toBe(antes);
    expect(screen.queryByText('Carregando histórico...')).toBeNull();
    expect(campos(container).inicio).toBe(inicio);
  });

  it('período invertido (início depois do fim) não consulta', async () => {
    const { container } = await abrir();
    const { inicio, fim } = campos(container);
    const antes = consultasDistribuicoes;

    // Fim em 2020 e início em 2030: nunca é um período válido (e o fim sozinho já
    // deixa o início padrão depois dele).
    fireEvent.change(fim, { target: { value: '2020-01-10' } });
    fireEvent.change(inicio, { target: { value: '2030-12-31' } });
    await esperar(900);

    expect(consultasDistribuicoes).toBe(antes);
    expect(screen.queryByText('Carregando histórico...')).toBeNull();
    expect(screen.getByRole('alert').textContent).toContain('Período inválido');
  });

  it('um período válido consulta o servidor depois da pausa', async () => {
    const { container } = await abrir();
    const { inicio } = campos(container);
    const antes = consultasDistribuicoes;

    fireEvent.change(inicio, { target: { value: '2025-02-01' } });
    await waitFor(() => expect(consultasDistribuicoes).toBeGreaterThan(antes), { timeout: 2000 });
    await waitFor(() => expect(screen.queryByText('Carregando histórico...')).toBeNull());
    expect(campos(container).inicio).toBe(inicio);
  });

  it('durante uma consulta lenta mostra "Atualizando histórico..." e mantém os campos', async () => {
    const { container } = await abrir();
    const { inicio } = campos(container);

    // A partir daqui o servidor demora a responder às distribuições.
    let liberar: () => void = () => {};
    mockSupabase.from.mockImplementation((tabela: string) => {
      const builder: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'in', 'gte', 'lte', 'lt', 'is', 'order', 'range', 'abortSignal', 'limit']) {
        builder[m] = () => builder;
      }
      builder.then = (ok: (r: unknown) => unknown, falha?: (e: unknown) => unknown) =>
        (tabela === 'distributions'
          ? new Promise((resolve) => {
              liberar = () => resolve({ data: [], error: null });
            })
          : Promise.resolve({ data: [], error: null })
        ).then(ok, falha);
      return builder;
    });

    fireEvent.change(inicio, { target: { value: '2025-01-05' } });
    expect(await screen.findByText('Atualizando histórico...', undefined, { timeout: 2000 })).toBeTruthy();
    expect(screen.queryByText('Carregando histórico...')).toBeNull();
    expect(campos(container).inicio).toBe(inicio);

    liberar();
    await waitFor(() => expect(screen.queryByText('Atualizando histórico...')).toBeNull());
    expect(campos(container).inicio).toBe(inicio);
  });

  it('período digitado e ainda não aplicado: avisa e trava a exportação até valer', async () => {
    const { container } = await abrir();
    const { inicio } = campos(container);

    fireEvent.change(inicio, { target: { value: '2025-04-01' } });
    // Logo após digitar: período válido aguardando a pausa.
    expect(screen.getByRole('status').textContent).toContain('Aguardando');
    await waitFor(() => expect(screen.queryByText(/Aguardando você terminar/)).toBeNull(), { timeout: 2000 });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('o carregamento INICIAL continua mostrando "Carregando histórico..."', async () => {
    // Servidor lento: a primeira consulta fica pendente.
    mockSupabase.from.mockImplementation(() => {
      const builder: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'in', 'gte', 'lte', 'lt', 'is', 'order', 'range', 'abortSignal', 'limit']) {
        builder[m] = () => builder;
      }
      builder.then = () => new Promise(() => {});
      return builder;
    });
    render(
      <MemoryRouter>
        <ReportsPage profile={perfil} />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Carregando histórico...')).toBeTruthy();
  });
});
