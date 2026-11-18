/**
 * Mortes ainda na outbox (issue #35): aparecem no histórico com selo, somem como
 * duplicata quando o pacote traz a linha, "Reverter" descarta sem RPC e uma baixa
 * igual (lote + data + quantidade) pede confirmação.
 */
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react';
import { mockSupabase } from './setup';
import { usarBancoLocalDeTeste, criarPacoteFalso, FAZENDA_A, ADMIN_A } from './helpers/bancoLocalDeTeste';
import { gravarPacote } from '@/lib/bancoLocal';
import { _reiniciarPacoteDeCampoParaTeste } from '@/lib/pacoteDeCampo';
import { useMortality } from '@/features/mortality/hooks/useMortality';
import { DeathHistoryTab } from '@/features/mortality/components/DeathHistoryTab';
import {
  acharMortePendenteIgual,
  mortalityService,
  pendingDeathToRecord,
  type MortePendente,
} from '@/features/mortality/services/mortalityService';
import type { DeathInput, Profile } from '@/types';

vi.mock('@/lib/outbox', () => import('./outbox/outboxFalsa'));
import { itensDoTipo, limparOutboxFalsa, enfileirar, descartar, listarPendencias } from './outbox/outboxFalsa';
import type { PayloadMorte } from '@/lib/outbox/executores/rebanho';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));

const perfil: Profile = { id: ADMIN_A, farm_id: FAZENDA_A, role: 'admin', full_name: 'Usuário Logado', created_at: '2026-11-10T12:00:00Z' };
const HOJE = '2026-11-10';

function entrada(parcial: Partial<DeathInput> = {}): DeathInput {
  return { lot_id: 'lote-1', quantity: 3, death_date: HOJE, cause: 'doenca', idempotency_key: 'chave-1', ...parcial };
}

let acoes: ReturnType<typeof useMortality>;
function Tela() {
  acoes = useMortality({ profile: perfil });
  return (
    <DeathHistoryTab
      deaths={acoes.deaths}
      loading={acoes.loading}
      error={acoes.error}
      profile={perfil}
      onRevert={acoes.revertDeath}
      isSubmitting={acoes.isSubmitting}
    />
  );
}

beforeEach(async () => {
  usarBancoLocalDeTeste();
  limparOutboxFalsa();
  enfileirar.mockClear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-10T12:00:00Z'));
  Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true });
  mockSupabase.rpc.mockReset();
  _reiniciarPacoteDeCampoParaTeste();
  const p = criarPacoteFalso({ geradoEm: '2026-11-10T12:00:00Z' });
  await gravarPacote(p, { farmId: p.farm_id, userId: p.user_id });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const LOTE = `${FAZENDA_A}:lote-1`;

describe('funções puras', () => {
  const pendente = (input: DeathInput, estado: MortePendente['estado'] = 'pendente'): MortePendente => ({
    id: input.idempotency_key!,
    payload: { farm_id: FAZENDA_A, input, registered_by: ADMIN_A, registered_by_name: 'U', lote_nome: 'Lote X' },
    criadoEm: Date.now(),
    estado,
  });

  it('converte a pendente em registro com selo e nome do lote', () => {
    expect(pendingDeathToRecord(pendente(entrada()))).toMatchObject({ id: 'chave-1', quantity: 3, envio: 'aguardando', lots: { name: 'Lote X' } });
    expect(pendingDeathToRecord(pendente(entrada(), 'falhou')).envio).toBe('problema');
  });

  it('detecta baixa dupla por lote + data + quantidade, ignorando a mesma chave', () => {
    const lista = [pendente(entrada())];
    expect(acharMortePendenteIgual(lista, entrada({ idempotency_key: 'outra' }))).toBeDefined();
    expect(acharMortePendenteIgual(lista, entrada())).toBeUndefined(); // mesma chave = reenvio
    expect(acharMortePendenteIgual(lista, entrada({ idempotency_key: 'o', quantity: 4 }))).toBeUndefined();
    expect(acharMortePendenteIgual(lista, entrada({ idempotency_key: 'o', death_date: '2026-11-09' }))).toBeUndefined();
    expect(acharMortePendenteIgual(lista, entrada({ idempotency_key: 'o', lot_id: 'lote-2' }))).toBeUndefined();
  });

  it('ignora morte pendente que falhou (as cabeças já voltaram ao lote)', () => {
    const lista = [pendente(entrada(), 'falhou')];
    expect(acharMortePendenteIgual(lista, entrada({ idempotency_key: 'outra' }))).toBeUndefined();
    // `enviando` continua contando como baixa em andamento
    expect(acharMortePendenteIgual([pendente(entrada(), 'enviando')], entrada({ idempotency_key: 'outra' }))).toBeDefined();
  });
});

describe('histórico de mortes com a outbox', () => {
  it('morte pendente aparece com o selo "Não enviada" e o nome do lote', async () => {
    render(<Tela />);
    await screen.findByText('Usuário Logado');
    await act(async () => { await acoes.registerDeath(entrada({ lot_id: LOTE.replace(`${FAZENDA_A}:`, '') })); });
    await waitFor(() => expect(screen.getByText('Não enviada')).toBeInTheDocument());
    expect(itensDoTipo('morte')).toHaveLength(1);
    expect(acoes.deaths).toHaveLength(2);
    expect(mockSupabase.rpc).not.toHaveBeenCalled();
  });

  it('morte com falha mostra "Com problema"', async () => {
    const [semFalha] = [0];
    void semFalha;
    render(<Tela />);
    await screen.findByText('Usuário Logado');
    await act(async () => { await acoes.registerDeath(entrada()); });
    itensDoTipo('morte')[0].estado = 'falhou';
    await act(async () => { await acoes.registerDeath(entrada({ idempotency_key: 'chave-2', quantity: 9 })); });
    await waitFor(() => expect(screen.getByText('Com problema')).toBeInTheDocument());
  });

  it('some a duplicata quando a linha já está no banco local (mesmo id)', async () => {
    // O pacote novo já trouxe a morte enviada; a outbox ainda guarda o item
    const p = criarPacoteFalso({ geradoEm: '2026-11-10T12:00:00Z' });
    (p.mortes as Array<Record<string, unknown>>).push({
      id: 'chave-1', farm_id: FAZENDA_A, lot_id: `${FAZENDA_A}:lote-1`, quantity: 3, death_date: HOJE,
      cause: 'doenca', registered_by: ADMIN_A, registered_by_name: 'Usuário Logado', created_at: '2026-11-10T12:00:01Z',
    });
    await gravarPacote(p, { farmId: p.farm_id, userId: p.user_id });
    await mortalityService.registerDeath(FAZENDA_A, entrada(), ADMIN_A, 'U');

    render(<Tela />);
    await waitFor(() => expect(acoes.deaths.map((d) => d.id)).toContain('chave-1'));
    await waitFor(() => expect(acoes.deaths).toHaveLength(2)); // morte-1 do pacote + chave-1 (uma só)
    expect(acoes.deaths.filter((d) => d.id === 'chave-1')).toHaveLength(1);
    expect(screen.queryByText('Não enviada')).toBeNull();
  });

  it('some a duplicata quando o banco gerou outro id e só a idempotency_key coincide', async () => {
    const p = criarPacoteFalso({ geradoEm: '2026-11-10T12:00:00Z' });
    (p.mortes as Array<Record<string, unknown>>).push({
      id: 'id-gerado-no-servidor', idempotency_key: 'chave-1', farm_id: FAZENDA_A, lot_id: `${FAZENDA_A}:lote-1`,
      quantity: 3, death_date: HOJE, cause: 'doenca', registered_by: ADMIN_A,
      registered_by_name: 'Usuário Logado', created_at: '2026-11-10T12:00:01Z',
    });
    await gravarPacote(p, { farmId: p.farm_id, userId: p.user_id });
    await mortalityService.registerDeath(FAZENDA_A, entrada(), ADMIN_A, 'U');

    render(<Tela />);
    await waitFor(() => expect(acoes.deaths.map((d) => d.id)).toContain('id-gerado-no-servidor'));
    expect(acoes.deaths.filter((d) => d.quantity === 3 && d.death_date === HOJE)).toHaveLength(1);
    expect(screen.queryByText('Não enviada')).toBeNull();
  });

  it('reverter morte pendente descarta o item da outbox, sem RPC', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<Tela />);
    await screen.findByText('Usuário Logado');
    await act(async () => { await acoes.registerDeath(entrada()); });
    const selo = await screen.findByText('Não enviada');
    const linha = selo.closest('tr') as HTMLElement;

    await act(async () => { fireEvent.click(within(linha).getByRole('button', { name: 'Descartar morte pendente' })); });
    await waitFor(() => expect(itensDoTipo('morte')).toHaveLength(0));
    await waitFor(() => expect(screen.queryByText('Não enviada')).toBeNull());
    expect(mockSupabase.rpc).not.toHaveBeenCalled();
  });

  it('descartar morte que está sendo enviada (enviando): o núcleo recusa, o item fica e aparece o erro', async () => {
    const { toast } = await import('sonner');
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<Tela />);
    await screen.findByText('Usuário Logado');
    await act(async () => { await acoes.registerDeath(entrada()); });
    itensDoTipo('morte')[0].estado = 'enviando';
    descartar.mockRejectedValueOnce(new Error('Um destes lançamentos está sendo enviado agora. Tente de novo em instantes.'));
    const selo = await screen.findByText('Não enviada');
    const linha = selo.closest('tr') as HTMLElement;

    await act(async () => { fireEvent.click(within(linha).getByRole('button', { name: 'Descartar morte pendente' })); });
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('sendo enviado agora')));
    expect(itensDoTipo('morte')).toHaveLength(1);
    expect(mockSupabase.rpc).not.toHaveBeenCalled();
  });

  it('serviço: revertDeath de pendente devolve cancelado e não chama RPC', async () => {
    await mortalityService.registerDeath(FAZENDA_A, entrada(), ADMIN_A, 'U');
    const r = await mortalityService.revertDeath('chave-1');
    expect(r).toMatchObject({ success: true, cancelado: true });
    expect(itensDoTipo('morte')).toHaveLength(0);
    expect(mockSupabase.rpc).not.toHaveBeenCalled();
  });

  it('baixa dupla: pede confirmação; recusar não enfileira, aceitar enfileira', async () => {
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<Tela />);
    await screen.findByText('Usuário Logado');
    await act(async () => { await acoes.registerDeath(entrada()); });
    expect(confirmar).not.toHaveBeenCalled();

    let ok = true;
    await act(async () => { ok = await acoes.registerDeath(entrada({ idempotency_key: 'chave-2' })); });
    expect(confirmar).toHaveBeenCalledTimes(1);
    expect(ok).toBe(false);
    expect(itensDoTipo<PayloadMorte>('morte')).toHaveLength(1);

    confirmar.mockReturnValue(true);
    await act(async () => { ok = await acoes.registerDeath(entrada({ idempotency_key: 'chave-2' })); });
    expect(ok).toBe(true);
    expect(itensDoTipo('morte')).toHaveLength(2);
  });
});

describe('erro de leitura da outbox chega à aba (ponta a ponta)', () => {
  const implOriginal = listarPendencias.getMockImplementation()!;
  afterEach(() => { listarPendencias.mockImplementation(implOriginal); });

  it('se a outbox não puder ser lida, a aba avisa que o histórico pode estar incompleto e continua listando o banco local', async () => {
    const original = listarPendencias.getMockImplementation()!;
    listarPendencias.mockRejectedValue(new Error('IndexedDB indisponível'));
    render(<Tela />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/mortes pendentes/i);
    // a lista do banco local segue visível (a morte-1 do pacote)
    expect(screen.getByText('Usuário Logado')).toBeInTheDocument();
    expect(acoes.deaths.length).toBeGreaterThan(0);
    listarPendencias.mockImplementation(original);
  });

  it('o aviso some quando a outbox volta a ser lida', async () => {
    const original = listarPendencias.getMockImplementation()!;
    listarPendencias.mockRejectedValue(new Error('IndexedDB indisponível'));
    render(<Tela />);
    await screen.findByRole('alert');
    listarPendencias.mockImplementation(original);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await act(async () => { await acoes.registerDeath(entrada({ idempotency_key: 'chave-ok' })); });
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(await screen.findByText('Não enviada')).toBeInTheDocument();
  });
});
