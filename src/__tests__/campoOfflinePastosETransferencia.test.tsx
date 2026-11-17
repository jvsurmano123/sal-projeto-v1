/**
 * Telas de campo lendo do banco local (pacote de campo), offline.
 *
 * Cenário do dono: o peão conecta uma vez na sede, vai para o pasto e trabalha
 * dias sem sinal. Cada tela precisa abrir com dados mesmo que nunca tenha sido
 * aberta naquele aparelho. Aqui: pacote gravado em T, telas abertas pela
 * primeira vez em T + 3 dias, sem internet, e o Supabase lança erro se alguém
 * tentar LER dele.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { resetIdbStore, mockSupabase } from './setup';
import {
  usarBancoLocalDeTeste,
  criarPacoteFalso,
  FAZENDA_A,
  FAZENDA_B,
  ADMIN_A,
  CAPATAZ_A,
} from './helpers/bancoLocalDeTeste';

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
  }),
}));

// Sem mapa (Leaflet) no jsdom: a tela de pastos mostra só a lista.
vi.mock('@/hooks/useMediaQuery', () => ({ useMediaQuery: () => false }));

import { gravarPacote } from '@/lib/bancoLocal';
import { PastoService } from '@/services/pastoService';
import { TransferService } from '@/services/transferService';
import { PasturesPage } from '@/features/pastures/components/PasturesPage';
import { FieldModePage } from '@/features/field/components/FieldModePage';
import { TransferWizardPage } from '@/features/transfers/components/TransferWizardPage';
import { TransferApprovals, AVISO_APROVACOES_OFFLINE } from '@/features/transfers/components/TransferApprovals';
import { TransferHistoryPage } from '@/features/transfer-history/components/TransferHistoryPage';
import { AVISO_HISTORICO_DO_APARELHO } from '@/features/transfer-history/hooks/useTransferHistory';
import { lerDadosDoCampo } from '@/features/field/services/dadosCampo';
import type { Profile } from '@/types';

const DIA = 24 * 60 * 60 * 1000;
const T = new Date('2026-11-10T08:00:00');
const id = (fazenda: string, s: string) => `${fazenda}:${s}`;

const admin: Profile = {
  id: ADMIN_A,
  farm_id: FAZENDA_A,
  role: 'admin',
  full_name: 'Administrador',
  created_at: '2026-01-01T00:00:00Z',
};

/** Capataz só do Retiro Fundo (retiro-2: Pasto 10 com o Lote Engorda). */
const capataz: Profile = {
  id: CAPATAZ_A,
  farm_id: FAZENDA_A,
  role: 'foreman',
  full_name: 'Capataz',
  created_at: '2026-01-01T00:00:00Z',
  retiro_ids: [id(FAZENDA_A, 'retiro-2')],
};

function definirOnline(valor: boolean) {
  Object.defineProperty(navigator, 'onLine', { get: () => valor, configurable: true });
}

/** Qualquer leitura no servidor quebra o teste. */
function proibirLeituraNoServidor() {
  const falhar = (oque: string) => () => {
    throw new Error(`Leitura no servidor com o aparelho offline: ${oque}`);
  };
  mockSupabase.from.mockImplementation((tabela: string) => falhar(`from(${tabela})`)());
  mockSupabase.rpc.mockImplementation((nome: string) => falhar(`rpc(${nome})`)());
  mockSupabase.channel.mockImplementation(falhar('channel'));
}

function esperarNenhumaLeituraNoServidor() {
  expect(mockSupabase.from).not.toHaveBeenCalled();
  expect(mockSupabase.rpc).not.toHaveBeenCalled();
  expect(mockSupabase.channel).not.toHaveBeenCalled();
}

/** Pacote da outra fazenda, com nomes que denunciam vazamento. */
function pacoteDaOutraFazenda() {
  const b = (s: string) => id(FAZENDA_B, s);
  return criarPacoteFalso({
    farmId: FAZENDA_B,
    userId: ADMIN_A,
    conjuntos: {
      retiros: [{ id: b('retiro-1'), farm_id: FAZENDA_B, name: 'Retiro Intruso' }],
      pastures: [{ id: b('pasto-1'), retiro_id: b('retiro-1'), name: 'Pasto Intruso', geometry: null, capacity: 10 }],
      lots: [
        { id: b('lote-1'), farm_id: FAZENDA_B, name: 'Lote Intruso', pasture_id: b('pasto-1'), supplement_id: null, animal_count: 7, arquivado_em: null, animais_ao_arquivar: 0, created_at: T.toISOString() },
      ],
      transferencias: [
        { id: b('transf-1'), farm_id: FAZENDA_B, pasture_origem_id: b('pasto-1'), pasture_origem_nome: 'Pasto Intruso', tipo: 'total', quantidade_total: 7, destinos: [], usuario_id: ADMIN_A, usuario_nome: 'Intruso', status: 'concluida', created_at: T.toISOString() },
      ],
      pastos_disponiveis: [
        { id: b('pasto-1'), nome: 'Pasto Intruso', capacidade: 10, localizacao: null, lote_id: b('lote-1'), lote_quantidade: 7, lote_tipo_animal: null, lote_nome: 'Lote Intruso', bloqueado_por: null, bloqueado_nome: null, bloqueio_expira: null, retiro_nome: 'Retiro Intruso', retiro_id: b('retiro-1'), farm_id: FAZENDA_B },
      ],
    },
  });
}

/** Pacote em T; o relógio pula para T + 3 dias; sem internet; servidor proibido. */
async function prepararAparelhoTresDiasDepois() {
  vi.setSystemTime(T);
  await gravarPacote(criarPacoteFalso({ farmId: FAZENDA_A, userId: ADMIN_A }), { farmId: FAZENDA_A, userId: ADMIN_A });
  await gravarPacote(
    criarPacoteFalso({ farmId: FAZENDA_A, userId: CAPATAZ_A, role: 'foreman', retiroIds: capataz.retiro_ids }),
    { farmId: FAZENDA_A, userId: CAPATAZ_A },
  );
  // Mesmo usuário, outra fazenda, no mesmo banco
  await gravarPacote(pacoteDaOutraFazenda(), { farmId: FAZENDA_B, userId: ADMIN_A });
  vi.setSystemTime(new Date(T.getTime() + 3 * DIA));
  definirOnline(false);
  proibirLeituraNoServidor();
}

beforeEach(() => {
  resetIdbStore();
  usarBancoLocalDeTeste();
  vi.useFakeTimers({ toFake: ['Date'] });
});

afterEach(() => {
  vi.useRealTimers();
  definirOnline(true);
});

describe('cada tela de campo abre offline sem nunca ter sido aberta, 3 dias depois', { timeout: 20_000 }, () => {
  it('Pastos: lista os pastos do pacote, com o selo de idade', async () => {
    await prepararAparelhoTresDiasDepois();
    render(
      <MemoryRouter>
        <PasturesPage profile={admin} />
      </MemoryRouter>,
    );

    expect((await screen.findAllByText('Pasto 1')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Pasto 2').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Pasto 10').length).toBeGreaterThan(0);
    expect(await screen.findByText('Dados de 3 dias atrás')).toBeInTheDocument();
    // Isolamento: nada da outra fazenda
    expect(screen.queryByText('Pasto Intruso')).not.toBeInTheDocument();
    expect(screen.queryByText('Retiro Intruso')).not.toBeInTheDocument();
    esperarNenhumaLeituraNoServidor();
  });

  it('Modo Campo (admin): rota do retiro com os lotes', async () => {
    await prepararAparelhoTresDiasDepois();
    render(<MemoryRouter><FieldModePage profile={admin} /></MemoryRouter>);

    expect(await screen.findByText('Retiro Sede')).toBeInTheDocument();
    expect(screen.getByText('Retiro Fundo')).toBeInTheDocument();
    expect(screen.queryByText('Retiro Intruso')).not.toBeInTheDocument();
    expect(await screen.findByText('Dados de 3 dias atrás')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Retiro Sede'));
    fireEvent.click(await screen.findByRole('button', { name: /CONFIRMAR INÍCIO/ }));

    // Retiro Sede: só o Pasto 1 tem lote ativo (o Lote Vendido está arquivado)
    expect(await screen.findByText('Lote Recria')).toBeInTheDocument();
    expect(screen.getByText('Pasto 1')).toBeInTheDocument();
    expect(screen.queryByText('Lote Vendido')).not.toBeInTheDocument();
    expect(screen.getAllByText(/0\/1/).length).toBeGreaterThan(0);
    esperarNenhumaLeituraNoServidor();
  });

  it('Modo Campo (capataz com retiroIds): só o retiro dele e os lotes dele', async () => {
    await prepararAparelhoTresDiasDepois();
    render(<MemoryRouter><FieldModePage profile={capataz} /></MemoryRouter>);

    expect(await screen.findByText('Retiro Fundo')).toBeInTheDocument();
    expect(screen.queryByText('Retiro Sede')).not.toBeInTheDocument();
    expect(screen.getByText('1 ALVOS DISPONÍVEIS')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Retiro Fundo'));
    fireEvent.click(await screen.findByRole('button', { name: /CONFIRMAR INÍCIO/ }));

    expect(await screen.findByText('Lote Engorda')).toBeInTheDocument();
    expect(screen.getByText('Pasto 10')).toBeInTheDocument();
    expect(screen.queryByText('Lote Recria')).not.toBeInTheDocument();
    esperarNenhumaLeituraNoServidor();
  });

  it('Transferência: origem e destino vêm de pastos_disponiveis do aparelho', async () => {
    await prepararAparelhoTresDiasDepois();
    render(<TransferWizardPage profile={admin} onComplete={() => {}} />);

    // Origem: só pasto com lote e animais (Pasto 1, 40 cabeças)
    const origem = await screen.findByRole('button', { name: /Pasto 1/ });
    expect(screen.queryByRole('button', { name: /Pasto 2/ })).not.toBeInTheDocument();
    expect(screen.queryByText('Pasto Intruso')).not.toBeInTheDocument();
    expect(await screen.findByText('Dados de 3 dias atrás')).toBeInTheDocument();

    fireEvent.click(origem);
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    // Destino: o outro pasto disponível (a origem sai da lista)
    expect(await screen.findByRole('button', { name: /Pasto 2/ })).toBeInTheDocument();
    expect(screen.queryByText('Pasto Intruso')).not.toBeInTheDocument();
    esperarNenhumaLeituraNoServidor();
  });

  it('Histórico de transferências: mostra as do aparelho, com aviso', async () => {
    await prepararAparelhoTresDiasDepois();
    const listar = vi.spyOn(TransferService, 'listarTransferencias');
    render(<TransferHistoryPage profile={admin} />);

    expect(await screen.findByText(AVISO_HISTORICO_DO_APARELHO)).toBeInTheDocument();
    expect(screen.getByText(/1\s+transferência registrada/)).toBeInTheDocument();
    expect(screen.queryByText(/Pasto Intruso/)).not.toBeInTheDocument();
    expect(listar).not.toHaveBeenCalled();
    esperarNenhumaLeituraNoServidor();
  });

  it('Aprovações: avisa que precisa de internet, sem lista vazia nem erro', async () => {
    await prepararAparelhoTresDiasDepois();
    const listar = vi.spyOn(TransferService, 'listarAprovacoesPendentes');
    const assinar = vi.spyOn(TransferService, 'subscribeApprovals');
    render(<TransferApprovals profile={admin} mostrarVazio />);

    expect(await screen.findByText(AVISO_APROVACOES_OFFLINE)).toBeInTheDocument();
    expect(screen.queryByText(/Nenhuma transferência aguardando/)).not.toBeInTheDocument();
    expect(listar).not.toHaveBeenCalled();
    expect(assinar).not.toHaveBeenCalled();
    esperarNenhumaLeituraNoServidor();
  });
});

describe('isolamento por escopo e aparelho sem pacote', { timeout: 20_000 }, () => {
  it('o escopo de outra fazenda no mesmo banco não aparece nos serviços', async () => {
    await prepararAparelhoTresDiasDepois();

    const pastos = await PastoService.listarDisponiveis(FAZENDA_A, ADMIN_A);
    expect(pastos.map((p) => p.nome)).toEqual(['Pasto 1', 'Pasto 2']);
    expect(pastos.every((p) => p.farm_id === FAZENDA_A)).toBe(true);
    expect(pastos[0]).not.toHaveProperty('escopo');

    const daOutra = await PastoService.listarDisponiveis(FAZENDA_B, ADMIN_A);
    expect(daOutra.map((p) => p.nome)).toEqual(['Pasto Intruso']);

    const retiros = await PastoService.listarRetiros(FAZENDA_A, ADMIN_A);
    expect(retiros.map((r) => r.name)).toEqual(['Retiro Fundo', 'Retiro Sede']);

    const rota = await lerDadosDoCampo(FAZENDA_A, admin);
    expect(rota.farm?.id).toBe(FAZENDA_A);
    expect(rota.lots.map((l) => l.name).sort()).toEqual(['Lote Engorda', 'Lote Recria']);
    expect(rota.pastures.map((p) => p.name)).toEqual(['Pasto 1', 'Pasto 2', 'Pasto 10']);
    esperarNenhumaLeituraNoServidor();
  });

  it('usuário sem pacote neste aparelho e sem internet vê "Sem dados do campo" (Pastos e Modo Campo)', async () => {
    await prepararAparelhoTresDiasDepois();
    const semPacote: Profile = { ...admin, id: 'usuario-novo' };

    const { unmount } = render(
      <MemoryRouter>
        <PasturesPage profile={semPacote} />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Conecte-se para preparar.')).toBeInTheDocument();
    unmount();

    render(<MemoryRouter><FieldModePage profile={semPacote} /></MemoryRouter>);
    const vazio = await screen.findByRole('heading', { name: /Sem dados do campo neste aparelho/ });
    expect(within(vazio.parentElement as HTMLElement).getByText('Conecte-se para preparar.')).toBeInTheDocument();
    expect(screen.queryByText('Retiro Sede')).not.toBeInTheDocument();
    esperarNenhumaLeituraNoServidor();
  });

  it('online, o histórico continua paginado no servidor (sem aviso)', async () => {
    await prepararAparelhoTresDiasDepois();
    definirOnline(true);
    const listar = vi.spyOn(TransferService, 'listarTransferencias').mockResolvedValue([]);
    render(<TransferHistoryPage profile={admin} />);

    await screen.findByText('Nenhuma transferência registrada');
    expect(listar).toHaveBeenCalledWith({ farmId: FAZENDA_A });
    expect(screen.queryByText(AVISO_HISTORICO_DO_APARELHO)).not.toBeInTheDocument();
  });

  it('online com erro de rede, o histórico cai para as transferências do aparelho', async () => {
    await prepararAparelhoTresDiasDepois();
    definirOnline(true);
    vi.spyOn(TransferService, 'listarTransferencias').mockRejectedValue(new TypeError('Failed to fetch'));
    render(<TransferHistoryPage profile={admin} />);

    expect(await screen.findByText(AVISO_HISTORICO_DO_APARELHO)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText(/1\s+transferência registrada/)).toBeInTheDocument());
  });
});
