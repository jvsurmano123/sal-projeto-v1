/**
 * Convites e entrada na fazenda: ConvitePage (3 estados), SemFazenda
 * (criar_fazenda, aceite automático, CONVITE_INVALIDO), useSair e cadastro
 * com token inválido ou e-mail já cadastrado.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { resetIdbStore, mockSupabase } from './setup';
import { ConvitePage } from '@/features/auth/components/ConvitePage';
import { SemFazenda } from '@/features/auth/components/SemFazenda';
import { SignupForm } from '@/features/auth/components/SignupForm';
import { useSair } from '@/features/auth/hooks/useSair';
import { authService } from '@/features/auth/services/authService';
import { MENSAGEM_CONVITE_EMAIL_DIVERGENTE, MENSAGEM_CONVITE_INVALIDO } from '@/features/auth/services/conviteService';
import type { Profile } from '@/types';

const { mockContarPendencias } = vi.hoisted(() => ({ mockContarPendencias: vi.fn() }));
vi.mock('@/lib/outbox', () => ({
  contarPendencias: mockContarPendencias,
  exportarPendencias: vi.fn().mockResolvedValue('[]'),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

const CHAVE_CONVITE = 'convite_pendente';
const locationOriginal = window.location;
let assign: ReturnType<typeof vi.fn>;

function perfil(extra: Partial<Profile> = {}): Profile {
  return { id: 'u1', farm_id: null, role: 'cowboy', full_name: 'Ana Souza', ...extra } as Profile;
}

/** from('profiles').select('*').eq().single() devolve este perfil. */
function mockPerfilNoServidor(dados: Partial<Profile> | null) {
  const single = vi.fn().mockResolvedValue({ data: dados, error: dados ? null : { message: 'não achou' } });
  mockSupabase.from.mockReturnValue({ select: vi.fn(() => ({ eq: vi.fn(() => ({ single })) })) });
}

function MostrarLocal() {
  const l = useLocation();
  return <p data-testid="local">{l.pathname + l.search}</p>;
}

beforeEach(() => {
  resetIdbStore();
  localStorage.clear();
  assign = vi.fn();
  Object.defineProperty(window, 'location', {
    configurable: true,
    writable: true,
    value: { ...locationOriginal, origin: 'https://app.teste', assign },
  });
  Object.defineProperty(navigator, 'onLine', { get: () => true, configurable: true });
  mockPerfilNoServidor({ id: 'u1', farm_id: 'farm-1', role: 'cowboy' });
});

afterEach(() => {
  Object.defineProperty(window, 'location', { configurable: true, writable: true, value: locationOriginal });
});

// ─── ConvitePage ─────────────────────────────────────────────────────────────

describe('ConvitePage', () => {
  function abrir(logado: boolean, profile: Profile | null) {
    return render(
      <MemoryRouter initialEntries={['/convite/tok-123']}>
        <Routes>
          <Route path="/convite/:token" element={<ConvitePage logado={logado} profile={profile} />} />
          <Route path="/signup" element={<MostrarLocal />} />
        </Routes>
      </MemoryRouter>,
    );
  }

  it('sem sessão: guarda o token e leva ao cadastro', () => {
    abrir(false, null);
    expect(screen.getByTestId('local').textContent).toBe('/signup?convite=tok-123');
    expect(localStorage.getItem(CHAVE_CONVITE)).toBe('tok-123');
  });

  it('logado e sem fazenda: aceita o convite e entra na fazenda', async () => {
    localStorage.setItem(CHAVE_CONVITE, 'tok-123');
    mockSupabase.rpc.mockResolvedValue({ data: { success: true, code: 'CONVITE_ACEITO', farm_id: 'farm-1' }, error: null });

    abrir(true, perfil());

    expect(await screen.findByText(/Convite aceito/)).toBeInTheDocument();
    expect(mockSupabase.rpc).toHaveBeenCalledWith('aceitar_convite', { p_token: 'tok-123' });
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/'));
    expect(localStorage.getItem(CHAVE_CONVITE)).toBeNull();
  });

  it('logado e sem fazenda: convite inválido mostra o motivo e esquece o token', async () => {
    localStorage.setItem(CHAVE_CONVITE, 'tok-123');
    mockSupabase.rpc.mockResolvedValue({ data: { success: false, code: 'CONVITE_INVALIDO', message: 'Convite inválido.' }, error: null });

    abrir(true, perfil());

    expect(await screen.findByRole('alert')).toHaveTextContent(MENSAGEM_CONVITE_INVALIDO);
    expect(assign).not.toHaveBeenCalled();
    expect(localStorage.getItem(CHAVE_CONVITE)).toBeNull();
  });

  it('logado e já com fazenda: não chama a RPC e avisa', () => {
    abrir(true, perfil({ farm_id: 'farm-9' }));
    expect(screen.getByText('Você já faz parte de uma fazenda')).toBeInTheDocument();
    expect(mockSupabase.rpc).not.toHaveBeenCalled();
  });
});

// ─── SemFazenda ──────────────────────────────────────────────────────────────

describe('ConvitePage e SemFazenda: e-mail diferente do convite', () => {
  it('ConvitePage: CONVITE_EMAIL_DIVERGENTE explica, esquece o token e não entra', async () => {
    localStorage.setItem(CHAVE_CONVITE, 'tok-123');
    mockSupabase.rpc.mockResolvedValue({ data: { success: false, code: 'CONVITE_EMAIL_DIVERGENTE', message: 'x' }, error: null });
    render(
      <MemoryRouter initialEntries={['/convite/tok-123']}>
        <Routes>
          <Route path="/convite/:token" element={<ConvitePage logado={true} profile={perfil()} />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(MENSAGEM_CONVITE_EMAIL_DIVERGENTE);
    expect(assign).not.toHaveBeenCalled();
    expect(localStorage.getItem(CHAVE_CONVITE)).toBeNull();
  });

  it('SemFazenda: CONVITE_EMAIL_DIVERGENTE explica, limpa o token guardado e não entra', async () => {
    localStorage.setItem(CHAVE_CONVITE, 'tok-de-outro');
    mockSupabase.rpc.mockResolvedValue({ data: { success: false, code: 'CONVITE_EMAIL_DIVERGENTE', message: 'x' }, error: null });
    render(<MemoryRouter><SemFazenda profile={perfil()} /></MemoryRouter>);
    expect(await screen.findByRole('alert')).toHaveTextContent(MENSAGEM_CONVITE_EMAIL_DIVERGENTE);
    expect(localStorage.getItem(CHAVE_CONVITE)).toBeNull();
    expect(assign).not.toHaveBeenCalled();
  });
});

describe('SemFazenda', () => {
  const abrir = () => render(<MemoryRouter><SemFazenda profile={perfil()} /></MemoryRouter>);

  it('cria a fazenda pela RPC criar_fazenda e recarrega dentro dela', async () => {
    mockSupabase.rpc.mockResolvedValue({ data: { success: true, code: 'FAZENDA_CRIADA', farm_id: 'farm-1' }, error: null });
    abrir();

    fireEvent.change(screen.getByLabelText('Nome da fazenda'), { target: { value: '  Fazenda Boa Vista ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Criar fazenda' }));

    await waitFor(() => expect(assign).toHaveBeenCalledWith('/'));
    expect(mockSupabase.rpc).toHaveBeenCalledWith('criar_fazenda', { p_nome: 'Fazenda Boa Vista' });
  });

  it('com convite guardado, aceita sozinho ao abrir', async () => {
    localStorage.setItem(CHAVE_CONVITE, 'tok-guardado');
    mockSupabase.rpc.mockResolvedValue({ data: { success: true, code: 'CONVITE_ACEITO' }, error: null });

    abrir();

    await waitFor(() => expect(assign).toHaveBeenCalledWith('/'));
    expect(mockSupabase.rpc).toHaveBeenCalledTimes(1);
    expect(mockSupabase.rpc).toHaveBeenCalledWith('aceitar_convite', { p_token: 'tok-guardado' });
    expect(localStorage.getItem(CHAVE_CONVITE)).toBeNull();
  });

  it('CONVITE_INVALIDO: explica, limpa o token e não entra', async () => {
    localStorage.setItem(CHAVE_CONVITE, 'tok-velho');
    mockSupabase.rpc.mockResolvedValue({ data: { success: false, code: 'CONVITE_INVALIDO', message: 'Convite inválido.' }, error: null });

    abrir();

    expect(await screen.findByRole('alert')).toHaveTextContent(MENSAGEM_CONVITE_INVALIDO);
    expect(localStorage.getItem(CHAVE_CONVITE)).toBeNull();
    expect(assign).not.toHaveBeenCalled();
    expect((screen.getByLabelText('Link ou código do convite') as HTMLInputElement).value).toBe('');
  });
});

// ─── useSair ─────────────────────────────────────────────────────────────────

describe('useSair', () => {
  function Tela() {
    const { pedirSaida, dialogoSaida } = useSair();
    return (
      <>
        <button onClick={() => void pedirSaida()}>Sair</button>
        {dialogoSaida}
      </>
    );
  }

  it('sem lançamentos pendentes, sai direto', async () => {
    mockContarPendencias.mockResolvedValue({ aguardando: 0, comProblema: 0, total: 0, bloqueados: 0 });
    const sair = vi.spyOn(authService, 'sair').mockResolvedValue({ ok: true, falhas: [], bloqueados: [] });
    render(<Tela />);
    fireEvent.click(screen.getByRole('button', { name: 'Sair' }));
    await waitFor(() => expect(sair).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('Sair com lançamentos não enviados?')).toBeNull();
  });

  it('limpeza falhou: avisa para fechar as outras abas e tentar de novo (não finge que saiu) (#17)', async () => {
    mockContarPendencias.mockResolvedValue({ aguardando: 0, comProblema: 0, total: 0, bloqueados: 0 });
    vi.spyOn(authService, 'sair').mockResolvedValue({ ok: false, falhas: ['sal-campo'], bloqueados: ['sal-campo'] });
    const { toast } = await import('sonner');
    render(<Tela />);
    fireEvent.click(screen.getByRole('button', { name: 'Sair' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(vi.mocked(toast.error).mock.calls[0][0]).toMatch(/feche as outras abas/i);
  });

  it('com lançamentos pendentes (contados pela outbox), só sai com confirmação explícita', async () => {
    mockContarPendencias.mockResolvedValue({ aguardando: 1, comProblema: 1, total: 2, bloqueados: 0 });
    const sair = vi.spyOn(authService, 'sair').mockResolvedValue({ ok: true, falhas: [], bloqueados: [] });
    render(<Tela />);

    fireEvent.click(screen.getByRole('button', { name: 'Sair' }));
    expect(await screen.findByText('Sair com lançamentos não enviados?')).toBeInTheDocument();
    expect(screen.getByText(/Há 2 lançamentos que ainda não chegaram ao servidor/)).toBeInTheDocument();

    const botaoSair = screen.getByRole('button', { name: 'Sair e perder os lançamentos' });
    expect(botaoSair).toBeDisabled();
    fireEvent.click(botaoSair);
    expect(sair).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Entendo que 2 lançamentos serão perdidos.' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sair e perder os lançamentos' }));
    await waitFor(() => expect(sair).toHaveBeenCalledTimes(1));
  });
});

// ─── Cadastro com convite ────────────────────────────────────────────────────

describe('SignupForm com convite', () => {
  function abrir() {
    return render(
      <MemoryRouter initialEntries={['/signup?convite=tok-123']}>
        <Routes>
          <Route path="/signup" element={<SignupForm />} />
          <Route path="/" element={<p>pagina:Inicio</p>} />
        </Routes>
      </MemoryRouter>,
    );
  }

  function preencherEEnviar() {
    fireEvent.change(screen.getByLabelText('Nome completo'), { target: { value: 'Ana' } });
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'ana@example.com' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'segredo1' } });
    fireEvent.click(screen.getByRole('button', { name: /Aceitar convite/ }));
  }

  it('token inválido: a conta nasce sem fazenda e o token fica para a tela "sem fazenda" explicar', async () => {
    mockSupabase.auth.signUp = vi.fn().mockResolvedValue({
      data: { session: { access_token: 'x' }, user: { id: 'u1', identities: [{ id: 'i1' }] } },
      error: null,
    });
    mockPerfilNoServidor({ id: 'u1', farm_id: null, role: 'cowboy' });

    abrir();
    preencherEEnviar();

    expect(await screen.findByText('pagina:Inicio')).toBeInTheDocument();
    expect(localStorage.getItem(CHAVE_CONVITE)).toBe('tok-123');
  });

  it('token válido: a conta entra na fazenda e o token é esquecido', async () => {
    mockSupabase.auth.signUp = vi.fn().mockResolvedValue({
      data: { session: { access_token: 'x' }, user: { id: 'u1', identities: [{ id: 'i1' }] } },
      error: null,
    });
    mockPerfilNoServidor({ id: 'u1', farm_id: 'farm-1', role: 'cowboy' });

    abrir();
    preencherEEnviar();

    expect(await screen.findByText('pagina:Inicio')).toBeInTheDocument();
    expect(localStorage.getItem(CHAVE_CONVITE)).toBeNull();
  });

  it('e-mail já cadastrado: explica e mantém o convite para depois do login', async () => {
    mockSupabase.auth.signUp = vi.fn().mockResolvedValue({
      data: { session: null, user: { id: 'falso', identities: [] } },
      error: null,
    });

    abrir();
    preencherEEnviar();

    expect(await screen.findByText(/Este e-mail já tem conta/)).toBeInTheDocument();
    expect(screen.queryByText('Confirme seu e-mail')).toBeNull();
    expect(localStorage.getItem(CHAVE_CONVITE)).toBe('tok-123');
  });
});

