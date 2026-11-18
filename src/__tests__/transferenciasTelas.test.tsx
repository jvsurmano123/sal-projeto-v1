/**
 * Telas de transferência ponta a ponta (com o serviço real e a RPC simulada):
 * - assistente: p_lote_origem_id, nome_lote só quando é nome real ou editado, pasto vazio,
 *   e o estado final de handleConfirm (concluída, aguardando, offline, erro);
 * - TransferResult nos estados offline e erro;
 * - aprovações: resposta que encerra o pedido recarrega a lista e fecha o modal.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { resetIdbStore, mockSupabase } from './setup';

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
  }),
}));

vi.mock('@/utils/offline', () => ({
  checkConnectivity: vi.fn(),
  onConnectivityChanged: vi.fn(() => () => {}),
}));

// Outbox em memória rodando os executores reais (ver outbox/outboxFalsaCampoETransferencia.ts).
vi.mock('@/lib/outbox', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/lib/outbox')>();
  const { outboxFalsa } = await import('./outbox/outboxFalsaCampoETransferencia');
  return { ...original, ...outboxFalsa.api };
});

import { toast } from 'sonner';
import { checkConnectivity } from '@/utils/offline';
import { PastoService } from '@/services/pastoService';
import { TransferService } from '@/services/transferService';
import { outboxFalsa } from './outbox/outboxFalsaCampoETransferencia';
import { TransferWizardPage } from '@/features/transfers/components/TransferWizardPage';
import TransferResult from '@/features/transfers/components/TransferResult';
import { TransferApprovals } from '@/features/transfers/components/TransferApprovals';
import type { PastureDisponivel, Profile, TransferenciaAprovacao } from '@/types';

const mockedCheckConnectivity = vi.mocked(checkConnectivity);

const profile: Profile = {
  id: 'user-1',
  farm_id: 'farm-1',
  role: 'admin',
  full_name: 'Fulano',
  created_at: '2026-01-01T00:00:00Z',
};

function pasto(overrides: Partial<PastureDisponivel>): PastureDisponivel {
  return {
    id: 'p',
    nome: 'P',
    capacidade: null,
    localizacao: null,
    lote_id: null,
    lote_quantidade: null,
    lote_tipo_animal: null,
    lote_nome: null,
    bloqueado_por: null,
    bloqueado_nome: null,
    bloqueio_expira: null,
    retiro_nome: 'Retiro 1',
    retiro_id: 'r1',
    farm_id: 'farm-1',
    ...overrides,
  };
}

const origemComNome = pasto({
  id: 'pasto-a',
  nome: 'Pasto A',
  lote_id: 'lote-1',
  lote_quantidade: 40,
  lote_nome: 'Recria A',
  lote_tipo_animal: 'novilha',
});
/** Cache antigo: sem `lote_nome`, só a categoria. */
const origemCacheAntigo = pasto({
  id: 'pasto-a',
  nome: 'Pasto A',
  lote_id: 'lote-1',
  lote_quantidade: 40,
  lote_tipo_animal: 'novilha',
  lote_nome: undefined,
});
const destinoVazio = pasto({ id: 'pasto-b', nome: 'Pasto B' });

function chamadaExecutar() {
  const chamada = mockSupabase.rpc.mock.calls.find(([nome]: [string]) => nome === 'executar_transferencia');
  return chamada?.[1] as Record<string, unknown> & { p_destinos: Record<string, unknown>[] };
}

/** Origem → destino vazio (transferência total) → revisão → confirmar. */
async function fazerTransferenciaTotal(nomeDigitado?: string) {
  render(<TransferWizardPage profile={profile} onComplete={() => {}} />);

  fireEvent.click(await screen.findByRole('button', { name: /Pasto A/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

  fireEvent.click(await screen.findByRole('button', { name: /Pasto B/ }));
  const campoNome = await screen.findByLabelText('Nome do lote no destino');
  if (nomeDigitado !== undefined) {
    fireEvent.change(campoNome, { target: { value: nomeDigitado } });
  }
  fireEvent.click(screen.getByRole('button', { name: 'Revisar Transferência' }));
  fireEvent.click(await screen.findByRole('button', { name: /Confirmar e Transferir/ }));
  return campoNome as HTMLInputElement;
}

beforeEach(() => {
  resetIdbStore();
  outboxFalsa.resetar();
  mockedCheckConnectivity.mockReset();
  mockedCheckConnectivity.mockResolvedValue(true);
});

// ─── Assistente ──────────────────────────────────────────────────────────────

describe('TransferWizardPage', { timeout: 20_000 }, () => {
  it('"Revisar Transferência" fica desabilitado enquanto não há destino e habilita ao escolher um', async () => {
    vi.spyOn(PastoService, 'listarDisponiveis').mockResolvedValue([origemComNome, destinoVazio]);
    render(<TransferWizardPage profile={profile} onComplete={() => {}} />);
    fireEvent.click(await screen.findByRole('button', { name: /Pasto A/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    const revisar = await screen.findByRole('button', { name: 'Revisar Transferência' });
    expect(revisar).toBeDisabled();
    fireEvent.click(await screen.findByRole('button', { name: /Pasto B/ }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Revisar Transferência' })).toBeEnabled());
  });

  it('envia p_lote_origem_id e pré-preenche nome_lote com o nome REAL do lote (pasto vazio)', async () => {
    vi.spyOn(PastoService, 'listarDisponiveis').mockResolvedValue([origemComNome, destinoVazio]);
    mockSupabase.rpc.mockResolvedValue({
      data: { success: true, code: 'TRANSFERENCIA_CONCLUIDA', status: 'concluida' },
      error: null,
    });

    const campo = await fazerTransferenciaTotal();
    expect(campo.value).toBe('Recria A');

    expect(await screen.findByRole('heading', { name: 'Transferência Concluída!' })).toBeInTheDocument();
    const params = chamadaExecutar();
    expect(params.p_lote_origem_id).toBe('lote-1');
    expect(params.p_tipo).toBe('total');
    expect(params.p_quantidade_total).toBe(40);
    expect(params.p_destinos).toEqual([
      { pasture_destino_id: 'pasto-b', pasture_destino_nome: 'Pasto B', quantidade: 40, nome_lote: 'Recria A' },
    ]);
  });

  it('cache antigo sem lote_nome: NÃO manda a categoria como nome_lote (não renomeia o lote movido)', async () => {
    vi.spyOn(PastoService, 'listarDisponiveis').mockResolvedValue([origemCacheAntigo, destinoVazio]);
    mockSupabase.rpc.mockResolvedValue({
      data: { success: true, code: 'TRANSFERENCIA_CONCLUIDA', status: 'concluida' },
      error: null,
    });

    const campo = await fazerTransferenciaTotal();
    expect(campo.value).toBe('');

    await screen.findByRole('heading', { name: 'Transferência Concluída!' });
    const [destino] = chamadaExecutar().p_destinos;
    expect(destino).not.toHaveProperty('nome_lote');
    expect(chamadaExecutar().p_lote_origem_id).toBe('lote-1');
  });

  it('cache antigo: manda nome_lote quando o usuário digita o nome', async () => {
    vi.spyOn(PastoService, 'listarDisponiveis').mockResolvedValue([origemCacheAntigo, destinoVazio]);
    mockSupabase.rpc.mockResolvedValue({
      data: { success: true, code: 'TRANSFERENCIA_CONCLUIDA', status: 'concluida' },
      error: null,
    });

    await fazerTransferenciaTotal('Recria Nova');
    await screen.findByRole('heading', { name: 'Transferência Concluída!' });
    expect(chamadaExecutar().p_destinos[0]).toMatchObject({ nome_lote: 'Recria Nova' });
  });

  it('mostra "Aguardando aprovação" quando a RPC devolve TRANSFERENCIA_AGUARDANDO_APROVACAO', async () => {
    vi.spyOn(PastoService, 'listarDisponiveis').mockResolvedValue([origemComNome, destinoVazio]);
    mockSupabase.rpc.mockResolvedValue({
      data: { success: true, code: 'TRANSFERENCIA_AGUARDANDO_APROVACAO', status: 'aguardando_aprovacao' },
      error: null,
    });

    await fazerTransferenciaTotal();
    expect(await screen.findByRole('heading', { name: 'Aguardando aprovação' })).toBeInTheDocument();
  });

  it('criarTransferencia {offline, incerto} renderiza o estado incerto; offline normal segue igual', async () => {
    vi.spyOn(PastoService, 'listarDisponiveis').mockResolvedValue([origemComNome, destinoVazio]);
    const spy = vi.spyOn(TransferService, 'criarTransferencia');
    spy.mockResolvedValue({ success: true, offline: true, incerto: true });
    await fazerTransferenciaTotal();
    await waitFor(() =>
      expect(document.querySelector('[data-status="incerto"]')).toBeInTheDocument()
    );
    expect(screen.queryByText(/só mudam de pasto depois do envio/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Nova Transferência/ })).not.toBeInTheDocument();
    spy.mockRestore();
  });

  it('criarTransferencia {offline, incerto:false} mantém o texto offline atual', async () => {
    vi.spyOn(PastoService, 'listarDisponiveis').mockResolvedValue([origemComNome, destinoVazio]);
    const spy = vi.spyOn(TransferService, 'criarTransferencia');
    spy.mockResolvedValue({
      success: true,
      offline: true,
      incerto: false,
    });
    await fazerTransferenciaTotal();
    await waitFor(() =>
      expect(document.querySelector('[data-status="offline"]')).toBeInTheDocument()
    );
    expect(screen.getByText(/só mudam de pasto depois do envio/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Nova Transferência/ })).toBeInTheDocument();
    spy.mockRestore();
  });

  it('502 depois do envio: resultado incerto vira estado "incerto" com o MESMO id na fila', async () => {
    vi.spyOn(PastoService, 'listarDisponiveis').mockResolvedValue([origemComNome, destinoVazio]);
    mockSupabase.rpc.mockResolvedValue({
      data: null,
      error: { message: '<html>Bad Gateway</html>', code: '' },
      status: 502,
    });

    await fazerTransferenciaTotal();
    await waitFor(() =>
      expect(document.querySelector('[data-status="incerto"]')).toBeInTheDocument()
    );
    expect(screen.queryByText(/só mudam de pasto depois do envio/)).not.toBeInTheDocument();

    const fila = outboxFalsa.lista();
    expect(fila).toHaveLength(1);
    expect(fila[0].id).toBe(chamadaExecutar().p_transferencia_id);
  });

  it('recusa do servidor mostra o estado de erro com a mensagem e não enfileira', async () => {
    vi.spyOn(PastoService, 'listarDisponiveis').mockResolvedValue([origemComNome, destinoVazio]);
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, code: 'QUANTIDADE_INSUFICIENTE', message: 'Só há 10 animais.' },
      error: null,
    });

    await fazerTransferenciaTotal();
    await waitFor(() =>
      expect(document.querySelector('[data-status="erro"]')).toBeInTheDocument()
    );
    expect(screen.getByText(/Só há 10 animais\./)).toBeInTheDocument();
    expect(outboxFalsa.lista()).toHaveLength(0);
  });

  /** Transferência feita offline (ainda não enviada) que tira `n` animais do lote 1. */
  async function transferenciaOfflineDoLote1(n: number) {
    await outboxFalsa.api.enfileirar(
      'transferencia',
      {
        id: 'tr-offline',
        pasture_origem_id: 'pasto-a',
        pasture_origem_nome: 'Pasto A',
        farm_id: 'farm-1',
        tipo: 'parcial',
        quantidade_total: n,
        destinos: [{ pasture_destino_id: 'pasto-z', pasture_destino_nome: 'Pasto Z', quantidade: n }],
        usuario_id: 'user-1',
        usuario_nome: 'Fulano',
        lote_origem_id: 'lote-1',
        status: 'pendente',
        created_at: '2026-11-17T09:00:00.000Z',
      },
      { id: 'tr-offline' }
    );
  }

  it('máximo transferível desconta o que saiu offline e ainda não subiu (visão otimista)', async () => {
    vi.spyOn(PastoService, 'listarDisponiveis').mockResolvedValue([origemComNome, destinoVazio]);
    mockSupabase.rpc.mockResolvedValue({
      data: { success: true, code: 'TRANSFERENCIA_CONCLUIDA', status: 'concluida' },
      error: null,
    });
    await transferenciaOfflineDoLote1(35);

    await fazerTransferenciaTotal();
    await screen.findByRole('heading', { name: 'Transferência Concluída!' });

    // A offline sobe primeiro (FIFO); a nova leva só os 5 que sobraram, não os 40 do cache.
    const chamadas = mockSupabase.rpc.mock.calls.filter(([nome]: [string]) => nome === 'executar_transferencia');
    expect(chamadas.map(([, p]: [string, Record<string, unknown>]) => p.p_transferencia_id)[0]).toBe('tr-offline');
    const nova = chamadas.find(([, p]: [string, Record<string, unknown>]) => p.p_transferencia_id !== 'tr-offline');
    expect(nova?.[1]).toMatchObject({ p_quantidade_total: 5 });
  });

  it('não deixa transferir quando os animais já saíram offline (lote zerado na visão otimista)', async () => {
    vi.spyOn(PastoService, 'listarDisponiveis').mockResolvedValue([origemComNome, destinoVazio]);
    await transferenciaOfflineDoLote1(40);

    render(<TransferWizardPage profile={profile} onComplete={() => {}} />);
    fireEvent.click(await screen.findByRole('button', { name: /Pasto A/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    fireEvent.click(await screen.findByRole('button', { name: /Pasto B/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Revisar Transferência' }));

    expect(await screen.findByText('O pasto de origem não tem animais para transferir')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Confirmar e Transferir/ })).not.toBeInTheDocument();
    expect(mockSupabase.rpc).not.toHaveBeenCalledWith('executar_transferencia', expect.anything());
  });
});

// ─── TransferResult ──────────────────────────────────────────────────────────

describe('TransferResult (offline e erro)', () => {
  const noop = () => {};

  it('offline: diz que foi salva e será enviada, sem dizer que concluiu', () => {
    render(<TransferResult status="offline" onNewTransfer={noop} onBackToPastures={noop} />);
    const raiz = document.querySelector('[data-status="offline"]');
    expect(raiz).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Transferência Salva!' })).toBeInTheDocument();
    expect(raiz?.textContent).toMatch(/enviada automaticamente quando você estiver online/);
    expect(screen.queryByText(/Concluída/)).not.toBeInTheDocument();
  });

  it('incerto: avisa que pode ter chegado, sem o texto de "ainda não moveu" e sem nova transferência', () => {
    const verPendencia = vi.fn();
    render(
      <TransferResult
        status="incerto"
        onNewTransfer={noop}
        onViewPending={verPendencia}
        onBackToPastures={noop}
      />
    );
    const raiz = document.querySelector('[data-status="incerto"]');
    expect(raiz).toBeInTheDocument();
    expect(raiz?.textContent).toMatch(/Não deu para confirmar o envio\./);
    expect(raiz?.textContent).toMatch(/Não lance de novo/);
    expect(raiz?.textContent).not.toMatch(/só mudam de pasto depois do envio/);
    expect(screen.queryByRole('button', { name: /Nova Transferência/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ver pendência' }));
    expect(verPendencia).toHaveBeenCalledTimes(1);
  });

  it('erro: mostra a mensagem recebida', () => {
    render(
      <TransferResult
        status="erro"
        errorMessage="O pasto de origem não tem mais animais suficientes."
        onNewTransfer={noop}
        onBackToPastures={noop}
      />
    );
    expect(document.querySelector('[data-status="erro"]')).toBeInTheDocument();
    expect(screen.getByText('O pasto de origem não tem mais animais suficientes.')).toBeInTheDocument();
    expect(screen.queryByText(/Concluída/)).not.toBeInTheDocument();
  });
});

// ─── Aprovações ──────────────────────────────────────────────────────────────

describe('TransferApprovals', { timeout: 20_000 }, () => {
  const aprovacao = {
    id: 'aprov-1',
    transferencia_id: 'tr-1',
    retiro_destino_id: 'r2',
    capataz_id: 'user-1',
    status: 'pendente',
    created_at: '2026-11-17T10:00:00Z',
    transferencia: {
      id: 'tr-1',
      pasture_origem_id: 'pasto-a',
      pasture_origem_nome: 'Pasto A',
      tipo: 'total',
      quantidade_total: 40,
      destinos: [],
      usuario_id: 'user-2',
      usuario_nome: 'Beltrano',
      farm_id: 'farm-1',
      lote_origem_nome: 'Recria A',
      status: 'aguardando_aprovacao',
      created_at: '2026-11-17T10:00:00Z',
    },
  } as unknown as TransferenciaAprovacao;

  beforeEach(() => {
    vi.spyOn(TransferService, 'subscribeApprovals').mockReturnValue({
      unsubscribe: vi.fn(),
    } as unknown as ReturnType<typeof TransferService.subscribeApprovals>);
  });

  it('busca só as aprovações da fazenda do usuário', async () => {
    const listar = vi.spyOn(TransferService, 'listarAprovacoesPendentes').mockResolvedValue([]);
    render(<TransferApprovals profile={profile} mostrarVazio />);
    await screen.findByText(/Nenhuma transferência aguardando/);
    expect(listar).toHaveBeenCalledWith('user-1', undefined, 'farm-1');
  });

  it('falha na aplicação (status falha) recarrega a lista e fecha o modal de alocação', async () => {
    const listar = vi
      .spyOn(TransferService, 'listarAprovacoesPendentes')
      .mockResolvedValueOnce([aprovacao])
      .mockResolvedValue([]);
    const listarPastos = vi
      .spyOn(PastoService, 'listarDisponiveis')
      .mockResolvedValue([{ ...destinoVazio, retiro_id: 'r2' }]);
    const responder = vi.spyOn(TransferService, 'responderAprovacao').mockResolvedValue({
      success: false,
      code: 'LOTE_ORIGEM_INVALIDO',
      status: 'falha',
      message: 'O lote de origem não está mais ativo neste pasto.',
    });

    render(<TransferApprovals profile={profile} />);
    fireEvent.click(await screen.findByRole('button', { name: /Aprovar/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Adicionar Pasto de Destino/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Pasto B/ }));
    fireEvent.click(screen.getByRole('button', { name: /Confirmar Alocação/ }));

    // O seletor do modal busca os pastos da fazenda da transferência (nunca com p_farm_id nulo),
    // no escopo local de quem está aprovando
    expect(listarPastos).toHaveBeenCalledWith('farm-1', 'user-1');
    await waitFor(() => expect(responder).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(listar).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /Confirmar Alocação/ })).not.toBeInTheDocument()
    );
    expect(toast.error).toHaveBeenCalledWith('O lote de origem não está mais ativo neste pasto.');
  });

  it('APROVACAO_JA_RESPONDIDA também recarrega a lista (outro capataz respondeu antes)', async () => {
    const listar = vi
      .spyOn(TransferService, 'listarAprovacoesPendentes')
      .mockResolvedValueOnce([aprovacao])
      .mockResolvedValue([]);
    vi.spyOn(TransferService, 'responderAprovacao').mockResolvedValue({
      success: false,
      code: 'APROVACAO_JA_RESPONDIDA',
      message: 'Este pedido de aprovação já foi respondido.',
    });

    render(<TransferApprovals profile={profile} />);
    fireEvent.click(await screen.findByRole('button', { name: /Rejeitar/ }));
    fireEvent.change(screen.getByPlaceholderText(/motivo da rejeição/), { target: { value: 'Sem pasto' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar Rejeição' }));

    await waitFor(() => expect(listar).toHaveBeenCalledTimes(2));
  });

  it('erro que não encerra o pedido (ex.: DADOS_INVALIDOS) mantém o modal aberto para corrigir', async () => {
    const listar = vi.spyOn(TransferService, 'listarAprovacoesPendentes').mockResolvedValue([aprovacao]);
    vi.spyOn(PastoService, 'listarDisponiveis').mockResolvedValue([{ ...destinoVazio, retiro_id: 'r2' }]);
    vi.spyOn(TransferService, 'responderAprovacao').mockResolvedValue({
      success: false,
      code: 'DADOS_INVALIDOS',
      message: 'Destino com dados inválidos.',
    });

    render(<TransferApprovals profile={profile} />);
    fireEvent.click(await screen.findByRole('button', { name: /Aprovar/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Adicionar Pasto de Destino/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Pasto B/ }));
    fireEvent.click(screen.getByRole('button', { name: /Confirmar Alocação/ }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Destino com dados inválidos.'));
    expect(screen.getByRole('button', { name: /Confirmar Alocação/ })).toBeInTheDocument();
    expect(listar).toHaveBeenCalledTimes(1);
  });
});
