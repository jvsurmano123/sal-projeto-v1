/**
 * Contrato do offline (issue #50): tela que lê do pacote de campo (`local:` do
 * useOfflineData) mostra o selo de idade e o aviso "dados do aparelho".
 *
 * 1. Estoque e Fabricação: com origem local o selo/aviso aparecem; com dados do
 *    servidor, não.
 * 2. Guarda: todo arquivo com `useOfflineData` + `local:` precisa ter selo, ou
 *    (se for hook) ser consumido por uma tela com selo. Exceções são explícitas.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { resetIdbStore, mockSupabase } from './setup';
import { usarBancoLocalDeTeste, criarPacoteFalso, FAZENDA_A, ADMIN_A } from './helpers/bancoLocalDeTeste';
import { gravarPacote } from '@/lib/bancoLocal';
import { EstoquePage } from '@/features/supplements/components/EstoquePage';
import { FabricacaoPage } from '@/features/supplements/components/FabricacaoPage';
import type { Profile } from '@/types';

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

const T = new Date('2026-11-10T12:00:00Z');
const TRES_DIAS = 3 * 24 * 60 * 60 * 1000;
const perfil: Profile = { id: ADMIN_A, farm_id: FAZENDA_A, role: 'admin', full_name: 'Usuário', created_at: T.toISOString() };

function definirOnline(valor: boolean) {
  Object.defineProperty(navigator, 'onLine', { get: () => valor, configurable: true });
}

/** Servidor responde (vazio) a qualquer cadeia de consulta. */
function servidorResponde() {
  const cadeia: any = new Proxy(() => {}, {
    get: (_a, prop) => {
      if (prop === 'url') return undefined;
      if (prop === 'then') return (res: (v: unknown) => void) => res({ data: [], error: null });
      return () => cadeia;
    },
    apply: () => cadeia,
  });
  mockSupabase.from.mockImplementation(() => cadeia);
  mockSupabase.rpc.mockImplementation(() => cadeia);
}

function servidorLancaErro() {
  mockSupabase.from.mockImplementation(() => {
    throw new Error('Failed to fetch');
  });
  mockSupabase.rpc.mockImplementation(() => {
    throw new Error('Failed to fetch');
  });
}

const paginas: [string, () => React.ReactElement][] = [
  ['Estoque', () => <EstoquePage profile={perfil} />],
  ['Fabricação', () => <FabricacaoPage profile={perfil} />],
];

beforeEach(async () => {
  vi.clearAllMocks();
  resetIdbStore();
  usarBancoLocalDeTeste();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(T);
  definirOnline(true);
  await gravarPacote(
    criarPacoteFalso({ farmId: FAZENDA_A, userId: ADMIN_A, geradoEm: T.toISOString() }),
    { farmId: FAZENDA_A, userId: ADMIN_A },
  );
  vi.setSystemTime(new Date(T.getTime() + TRES_DIAS));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  definirOnline(true);
});

describe.each(paginas)('%s: selo de idade dos dados', (_nome, pagina) => {
  it('offline (origem local): mostra "Dados de 3 dias atrás" e o aviso do aparelho', async () => {
    definirOnline(false);
    servidorLancaErro();
    render(<MemoryRouter>{pagina()}</MemoryRouter>);

    expect(await screen.findByText(/Dados de 3 dias atrás/)).toBeInTheDocument();
    expect(screen.getByText(/pacote salvo no aparelho/)).toBeInTheDocument();
  });

  it('servidor respondendo (origem servidor): não mostra selo nem aviso', async () => {
    servidorResponde();
    render(<MemoryRouter>{pagina()}</MemoryRouter>);

    // espera a tela sair do carregamento
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument());
    expect(screen.queryByText(/Dados de .* atrás/)).not.toBeInTheDocument();
    expect(screen.queryByText(/pacote salvo no aparelho/)).not.toBeInTheDocument();
  });
});

// ── Guarda: nenhuma leitura `local:` sem selo ────────────────────────────────

const fontes = import.meta.glob('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

const TEM_SELO = /AvisoDadosLocais|SeloIdadeDados/;
const emProducao = (caminho: string) => !caminho.includes('/__tests__/');

/**
 * Exceções justificadas (arquivo com `useOfflineData` + `local:` sem selo próprio
 * nem tela consumidora com selo). Vazia hoje; só acrescente com motivo.
 */
const EXCECOES: Record<string, string> = {};

describe('Guarda: telas que leem do pacote de campo exibem o selo', () => {
  const comLocal = Object.entries(fontes).filter(
    ([caminho, codigo]) => emProducao(caminho) && /useOfflineData/.test(codigo) && /\blocal\s*:/.test(codigo),
  );

  it('encontra as leituras locais conhecidas (a varredura não está vazia)', () => {
    expect(comLocal.length).toBeGreaterThanOrEqual(10);
  });

  it.each(comLocal.map(([caminho]) => caminho))('%s tem selo, ou é consumido por tela com selo', (caminho) => {
    if (EXCECOES[caminho]) return;
    if (TEM_SELO.test(fontes[caminho])) return;

    // Hook/serviço: precisa de ao menos um componente que o importe com selo.
    const base = caminho.replace(/\.(ts|tsx)$/, '').split('/').pop()!;
    const consumidores = Object.entries(fontes).filter(
      ([c, codigo]) =>
        emProducao(c) && c !== caminho && c.endsWith('.tsx') && new RegExp(`from ['"][^'"]*/${base}['"]`).test(codigo),
    );
    const comSelo = consumidores.filter(([, codigo]) => TEM_SELO.test(codigo));
    expect(
      comSelo.length,
      `${caminho} lê do aparelho (local:) mas nenhuma tela que o usa renderiza AvisoDadosLocais/SeloIdadeDados`,
    ).toBeGreaterThan(0);
  });
});
