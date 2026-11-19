/**
 * Cadastro (options.data do signUp), convites (InviteSection → criar_convite)
 * e ações de equipe/configuração que exigem internet.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { resetIdbStore, mockSupabase } from './setup';
import { montarDadosCadastro, authService } from '@/features/auth/services/authService';
import { extrairTokenDoConvite, linkDoConvite } from '@/features/auth/services/conviteService';
import { InviteSection } from '@/features/users/components/InviteSection';
import { usersService } from '@/features/users/services/usersService';
import { settingsService } from '@/features/settings/services/settingsService';
import type { Profile } from '@/types';

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

function setOnline(valor: boolean) {
  Object.defineProperty(navigator, 'onLine', { get: () => valor, configurable: true });
}

describe('montarDadosCadastro', () => {
  it('envia nome e fazenda nova quando não há convite', () => {
    expect(montarDadosCadastro({ fullName: '  Ana Souza ', farmName: ' Fazenda Boa Vista ' })).toEqual({
      full_name: 'Ana Souza',
      farm_name: 'Fazenda Boa Vista',
    });
  });

  it('com convite, envia o token e ignora o nome da fazenda', () => {
    expect(montarDadosCadastro({ fullName: 'Ana', farmName: 'Outra', inviteToken: 'tok123' })).toEqual({
      full_name: 'Ana',
      invite_token: 'tok123',
    });
  });

  it('não envia campos vazios', () => {
    expect(montarDadosCadastro({ fullName: 'Ana', farmName: '   ', inviteToken: '' })).toEqual({ full_name: 'Ana' });
  });
});

describe('authService.signUp', () => {
  beforeEach(() => resetIdbStore());

  it('repassa options.data ao Supabase', async () => {
    const signUp = vi.fn().mockResolvedValue({ data: { session: null, user: { id: 'u1' } }, error: null });
    mockSupabase.auth.signUp = signUp;

    await authService.signUp({
      email: ' ana@example.com ',
      password: 'segredo1',
      fullName: 'Ana',
      inviteToken: 'tok123',
    });

    expect(signUp).toHaveBeenCalledWith({
      email: 'ana@example.com',
      password: 'segredo1',
      options: { data: { full_name: 'Ana', invite_token: 'tok123' } },
    });
  });
});

describe('links de convite', () => {
  it('monta /convite/<token> e extrai o token do link ou do código', () => {
    const link = linkDoConvite('abc_123', 'https://app.exemplo');
    expect(link).toBe('https://app.exemplo/convite/abc_123');
    expect(extrairTokenDoConvite(link)).toBe('abc_123');
    expect(extrairTokenDoConvite(' abc_123 ')).toBe('abc_123');
    expect(extrairTokenDoConvite('https://app.exemplo/convite/abc_123?x=1')).toBe('abc_123');
    expect(extrairTokenDoConvite('')).toBeNull();
  });
});

describe('InviteSection', () => {
  const admin = {
    id: 'admin-1',
    farm_id: 'farm-1',
    role: 'admin',
    full_name: 'Admin',
    email: 'a@example.com',
    created_at: '2026-01-01',
  } as Profile;

  /** Encadeamento do select de convites: select().eq().is().is().gt().order() */
  function mockSelectConvites(lista: unknown[] = []) {
    const chain: Record<string, unknown> = {};
    ['select', 'eq', 'is', 'gt'].forEach((m) => { chain[m] = vi.fn(() => chain); });
    chain.order = vi.fn().mockResolvedValue({ data: lista, error: null });
    mockSupabase.from.mockReturnValue(chain);
    return chain;
  }

  beforeEach(() => {
    resetIdbStore();
    setOnline(true);
  });

  it('gera o convite pela RPC criar_convite com cargo e validade escolhidos', async () => {
    mockSelectConvites();
    mockSupabase.rpc.mockResolvedValue({
      data: { success: true, code: 'CONVITE_CRIADO', token: 'tok-xyz', expira_em: '2026-12-01T12:00:00Z' },
      error: null,
    });

    render(<InviteSection profile={admin} />);

    fireEvent.change(screen.getByLabelText('Cargo'), { target: { value: 'foreman' } });
    fireEvent.change(screen.getByLabelText('Validade'), { target: { value: '30' } });
    fireEvent.change(screen.getByLabelText(/e-mail da pessoa/i), { target: { value: '  Gerente@Fazenda.com ' } });
    fireEvent.click(screen.getByRole('button', { name: /gerar convite/i }));

    await waitFor(() => {
      expect(mockSupabase.rpc).toHaveBeenCalledWith('criar_convite', {
        p_role: 'foreman', p_validade_dias: 30, p_email: 'gerente@fazenda.com',
      });
    });
    const campo = await screen.findByLabelText('Link do convite');
    expect((campo as HTMLInputElement).value).toContain('/convite/tok-xyz');
    // O link antigo (id da fazenda) não é mais gerado.
    expect((campo as HTMLInputElement).value).not.toContain('farm-1');
  });

  it('cowboy sem e-mail: o campo é opcional e o app não manda p_email', async () => {
    mockSelectConvites();
    mockSupabase.rpc.mockResolvedValue({
      data: { success: true, code: 'CONVITE_CRIADO', token: 'tok-1', expira_em: '2026-12-01T12:00:00Z' },
      error: null,
    });
    render(<InviteSection profile={admin} />);
    fireEvent.click(screen.getByRole('button', { name: /gerar convite/i }));
    await waitFor(() => {
      expect(mockSupabase.rpc).toHaveBeenCalledWith('criar_convite', { p_role: 'cowboy', p_validade_dias: 7 });
    });
  });

  it.each(['admin', 'foreman', 'controller'])('%s: sem e-mail não chama o servidor e pede o e-mail', async (cargo) => {
    mockSelectConvites();
    render(<InviteSection profile={admin} />);
    fireEvent.change(screen.getByLabelText('Cargo'), { target: { value: cargo } });
    fireEvent.click(screen.getByRole('button', { name: /gerar convite/i }));
    expect(await screen.findByText(/informe o e-mail/i)).toBeInTheDocument();
    expect(mockSupabase.rpc).not.toHaveBeenCalled();
  });

  it('e-mail inválido não chama o servidor', async () => {
    mockSelectConvites();
    render(<InviteSection profile={admin} />);
    fireEvent.change(screen.getByLabelText('Cargo'), { target: { value: 'foreman' } });
    fireEvent.change(screen.getByLabelText(/e-mail da pessoa/i), { target: { value: 'isso-nao-e-email' } });
    fireEvent.click(screen.getByRole('button', { name: /gerar convite/i }));
    expect(await screen.findByText(/e-mail inválido/i)).toBeInTheDocument();
    expect(mockSupabase.rpc).not.toHaveBeenCalled();
  });

  it('convite de administrador só oferece 1 dia de validade', () => {
    mockSelectConvites();
    render(<InviteSection profile={admin} />);
    fireEvent.change(screen.getByLabelText('Cargo'), { target: { value: 'admin' } });
    const validade = screen.getByLabelText('Validade') as HTMLSelectElement;
    expect(Array.from(validade.options).map((o) => o.value)).toEqual(['1']);
    expect(validade.value).toBe('1');
  });

  it('avisa que o link é uma credencial e mostra o e-mail do convite criado', async () => {
    mockSelectConvites();
    mockSupabase.rpc.mockResolvedValue({
      data: { success: true, code: 'CONVITE_CRIADO', token: 'tok-1', expira_em: '2026-12-01T12:00:00Z', email: 'a@b.com' },
      error: null,
    });
    render(<InviteSection profile={admin} />);
    expect(screen.getByText(/quem tiver este link entra na fazenda/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Cargo'), { target: { value: 'controller' } });
    fireEvent.change(screen.getByLabelText(/e-mail da pessoa/i), { target: { value: 'a@b.com' } });
    fireEvent.click(screen.getByRole('button', { name: /gerar convite/i }));
    expect(await screen.findByText(/só funciona para a@b\.com/i)).toBeInTheDocument();
  });

  it('a lista de convites ativos mostra o e-mail de destino', async () => {
    mockSelectConvites([
      {
        id: 'conv-2', farm_id: 'farm-1', token: 't2', role: 'foreman', created_by: 'admin-1', email: 'chefe@fazenda.com',
        created_at: '2026-11-01T10:00:00Z', expira_em: '2026-11-30T10:00:00Z',
        usado_por: null, usado_em: null, revogado_em: null,
      },
    ]);
    render(<InviteSection profile={admin} />);
    expect(await screen.findByText(/chefe@fazenda\.com/)).toBeInTheDocument();
  });

  it('lista convites ativos e revoga pela RPC revogar_convite', async () => {
    mockSelectConvites([
      {
        id: 'conv-1', farm_id: 'farm-1', token: 't1', role: 'cowboy', created_by: 'admin-1',
        created_at: '2026-11-01T10:00:00Z', expira_em: '2026-11-30T10:00:00Z',
        usado_por: null, usado_em: null, revogado_em: null,
      },
    ]);
    mockSupabase.rpc.mockResolvedValue({ data: { success: true, code: 'CONVITE_REVOGADO' }, error: null });

    render(<InviteSection profile={admin} />);

    fireEvent.click(await screen.findByRole('button', { name: /revogar/i }));
    await waitFor(() => {
      expect(mockSupabase.rpc).toHaveBeenCalledWith('revogar_convite', { p_convite_id: 'conv-1' });
    });
  });

  it('não aparece para quem não é admin', () => {
    mockSelectConvites();
    const { container } = render(<InviteSection profile={{ ...admin, role: 'foreman' }} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('Ações de equipe/configuração offline', () => {
  beforeEach(() => {
    resetIdbStore();
    localStorage.clear();
    setOnline(false);
  });

  afterEach(() => setOnline(true));

  it('bloqueiam com "Precisa de internet" e não entram na fila', async () => {
    await expect(usersService.updateRole('u2', 'foreman')).rejects.toThrow(/Precisa de internet/);
    await expect(usersService.removeMember('u2')).rejects.toThrow(/Precisa de internet/);
    await expect(usersService.addRetiro('u2', 'r1')).rejects.toThrow(/Precisa de internet/);
    await expect(usersService.criarConvite('cowboy', 7)).rejects.toThrow(/Precisa de internet/);
    await expect(usersService.criarConvite('admin', 1, 'a@b.com')).rejects.toThrow(/Precisa de internet/);
    await expect(settingsService.updateFarmSettings('farm-1', { bag_weight_kg: 30, vehicle_capacity_kg: 1000 }))
      .rejects.toThrow(/Precisa de internet/);
    await expect(settingsService.updateProfile('u1', { full_name: 'X' })).rejects.toThrow(/Precisa de internet/);

    expect(mockSupabase.rpc).not.toHaveBeenCalled();
    // Nada foi guardado no aparelho para enviar depois.
    expect(localStorage.length).toBe(0);
  });
});
