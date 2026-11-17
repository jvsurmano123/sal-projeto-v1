/**
 * Estoque (entrada/ajuste pelas RPCs da 0039), fórmulas, batidas recusadas por
 * estoque, exclusão de retiro (excluir_retiro) e desvínculo de capataz.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { resetIdbStore, mockSupabase } from './setup';
import {
  supplementsService,
  lerQuantidadeKg,
  percentuaisDeInclusao,
  podeGerirEstoque,
} from '@/features/supplements/services/supplementsService';
import { BatidasEmConflito, ROTA_ENTRADA_ESTOQUE, ROTA_PENDENCIAS } from '@/features/supplements/components/BatidasEmConflito';
import { pastureService, ExclusaoRetiroRecusadaError } from '@/features/pastures/services/pastureService';
import { usersService } from '@/features/users/services/usersService';
import { ErroRpc, ErroSemInternet } from '@/lib/acoesOnline';

const pendencias = vi.hoisted(() => ({ itens: [] as unknown[] }));
vi.mock('@/lib/outbox', () => ({
  enfileirar: vi.fn(),
  listarPendencias: vi.fn(async () => pendencias.itens),
  assinarPendencias: vi.fn(() => () => undefined),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

function definirOnline(valor: boolean) {
  Object.defineProperty(navigator, 'onLine', { get: () => valor, configurable: true });
}

beforeEach(() => {
  resetIdbStore();
  definirOnline(true);
});

describe('Estoque: entrada e ajuste de saldo', () => {
  it('registrarEntrada chama registrar_entrada_estoque com kg e observação', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: true, code: 'ESTOQUE_ATUALIZADO', message: 'Entrada lançada.', current_stock: 1500 },
      error: null,
    });
    const r = await supplementsService.registrarEntrada('ing-1', 1250, '  NF 123 ');
    expect(mockSupabase.rpc).toHaveBeenCalledWith('registrar_entrada_estoque', {
      p_ingredient_id: 'ing-1', p_quantidade: 1250, p_observacao: 'NF 123',
    });
    expect(r.current_stock).toBe(1500);

    await supplementsService.registrarEntrada('ing-1', 10, '   ');
    expect(mockSupabase.rpc).toHaveBeenLastCalledWith('registrar_entrada_estoque', {
      p_ingredient_id: 'ing-1', p_quantidade: 10, p_observacao: null,
    });
  });

  it('ajustarSaldo chama ajustar_estoque e repassa a recusa do servidor', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: { success: false, code: 'PERMISSAO_NEGADA', message: 'Só administrador ou controlador ajusta o estoque.' },
      error: null,
    });
    const erro = await supplementsService.ajustarSaldo('ing-1', 0, ' inventário ').catch((e) => e);
    expect(mockSupabase.rpc).toHaveBeenCalledWith('ajustar_estoque', {
      p_ingredient_id: 'ing-1', p_novo_saldo: 0, p_motivo: 'inventário',
    });
    expect(erro).toBeInstanceOf(ErroRpc);
    expect(erro.code).toBe('PERMISSAO_NEGADA');
  });

  it('exige internet (não enfileira)', async () => {
    definirOnline(false);
    await expect(supplementsService.registrarEntrada('ing-1', 5)).rejects.toBeInstanceOf(ErroSemInternet);
    expect(mockSupabase.rpc).not.toHaveBeenCalled();
  });

  it('só admin e controller gerem o estoque', () => {
    expect(podeGerirEstoque('admin')).toBe(true);
    expect(podeGerirEstoque('controller')).toBe(true);
    expect(podeGerirEstoque('foreman')).toBe(false);
    expect(podeGerirEstoque(undefined)).toBe(false);
  });

  it('atualizarInsumo não regrava a unidade nem o estoque', async () => {
    const select = vi.fn().mockResolvedValue({ data: [{ id: 'ing-1' }], error: null });
    const eq = vi.fn(() => ({ select }));
    const update = vi.fn(() => ({ eq }));
    mockSupabase.from.mockReturnValue({ update });

    await supplementsService.atualizarInsumo('ing-1', { name: ' Milho ', unit_cost: 900, min_stock: 100, current_stock: 5 });

    const enviado = (update.mock.calls[0] as unknown[])[0] as Record<string, unknown>;
    expect(enviado).not.toHaveProperty('unit');
    expect(enviado).not.toHaveProperty('current_stock');
    expect(enviado.name).toBe('Milho');
  });

  it('lerQuantidadeKg entende pt-BR e en', () => {
    expect(lerQuantidadeKg('1.250')).toBe(1250);
    expect(lerQuantidadeKg('1.250,5')).toBe(1250.5);
    expect(lerQuantidadeKg('1250,5')).toBe(1250.5);
    expect(lerQuantidadeKg('1250.5')).toBe(1250.5);
    expect(lerQuantidadeKg('')).toBeNaN();
    expect(lerQuantidadeKg('abc')).toBeNaN();
  });

  it('percentuaisDeInclusao usa 2 casas (sem zerar ingrediente pequeno)', () => {
    expect(percentuaisDeInclusao([1, 1, 1])).toEqual([33.33, 33.33, 33.33]);
    expect(percentuaisDeInclusao([999, 1])).toEqual([99.9, 0.1]);
    expect(percentuaisDeInclusao([0, 0])).toEqual([0, 0]);
  });
});

describe('BatidasEmConflito aponta para a entrada de estoque', () => {
  function Local() {
    const l = useLocation();
    return <p data-testid="local">{l.pathname + l.search}</p>;
  }

  /** Batida que a outbox marcou como `falhou` (o que a tela de Pendências lista). */
  const conflito = (codigo: string, extra: Record<string, unknown> = {}) => ({
    id: 'b1',
    seq: 1,
    tipo: 'batida',
    estado: 'falhou',
    tentativas: 1,
    proximaTentativa: 0,
    criadoEm: Date.parse('2026-11-17T10:00:00Z'),
    rotulo: 'Batida',
    descricao: 'Batida 1 · 300 kg · 17/11/2026',
    payload: {
      farm_id: 'f1', supplement_id: 's1', batch_name: 'Batida 1', batch_date: '2026-11-17', total_cost: 0,
      bags_produced: 1, bag_weight_kg: 30, notes: null, created_by: 'u1',
      ingredients: [{ ingredient_id: 'i1', quantity_used: 300, unit_cost_at_time: 1 }],
    },
    erro: { classe: 'permanente', mensagem: 'Estoque insuficiente de MILHO.', codigo, em: 0 },
    ...extra,
  });

  beforeEach(() => {
    pendencias.itens = [];
  });

  it('ESTOQUE_INSUFICIENTE mostra "Entrada de estoque" e leva à aba de insumos', async () => {
    pendencias.itens = [conflito('ESTOQUE_INSUFICIENTE')];
    render(
      <MemoryRouter initialEntries={['/suplementos/fabricacao']}>
        <Routes>
          <Route path="/suplementos/fabricacao" element={<BatidasEmConflito />} />
          <Route path="/suplementos/estoque" element={<Local />} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByRole('button', { name: /Entrada de estoque/ }));
    expect(screen.getByTestId('local').textContent).toBe(ROTA_ENTRADA_ESTOQUE);
  });

  it('na página de Estoque usa a ação local; outros códigos não mostram o botão', async () => {
    pendencias.itens = [conflito('ESTOQUE_INSUFICIENTE')];
    const onReporEstoque = vi.fn();
    const { unmount } = render(<MemoryRouter><BatidasEmConflito onReporEstoque={onReporEstoque} /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: /Entrada de estoque/ }));
    expect(onReporEstoque).toHaveBeenCalledTimes(1);
    unmount();

    pendencias.itens = [conflito('PERMISSAO_NEGADA')];
    render(<MemoryRouter><BatidasEmConflito /></MemoryRouter>);
    expect(await screen.findByText('Estoque insuficiente de MILHO.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Entrada de estoque/ })).toBeNull();
  });

  it('leva às Pendências, onde se corrige, tenta de novo ou descarta', async () => {
    pendencias.itens = [conflito('DADOS_INVALIDOS')];
    render(
      <MemoryRouter initialEntries={['/suplementos/fabricacao']}>
        <Routes>
          <Route path="/suplementos/fabricacao" element={<BatidasEmConflito />} />
          <Route path="/pendencias" element={<Local />} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByRole('link', { name: /Ver pendências/ }));
    expect(screen.getByTestId('local').textContent).toBe(ROTA_PENDENCIAS);
  });

  it('não aparece sem batida com problema (pendentes e outros tipos não contam)', async () => {
    pendencias.itens = [
      conflito('ESTOQUE_INSUFICIENTE', { estado: 'pendente' }),
      conflito('PERMISSAO_NEGADA', { id: 'm1', tipo: 'morte' }),
    ];
    const { container } = render(<MemoryRouter><BatidasEmConflito /></MemoryRouter>);
    await Promise.resolve();
    await Promise.resolve();
    expect(container).toBeEmptyDOMElement();
  });
});

describe('Retiros e equipe', () => {
  it('excluirRetiro usa a RPC excluir_retiro e devolve a recusa com os pastos', async () => {
    mockSupabase.rpc.mockResolvedValue({
      data: {
        success: false, code: 'RETIRO_COM_ANIMAIS',
        message: 'Estes pastos do retiro ainda têm animais: S 15. Transfira os animais antes de excluir.',
        pastos_com_animais: ['S 15'],
      },
      error: null,
    });
    const erro = await pastureService.excluirRetiro('r1').catch((e) => e);
    expect(mockSupabase.rpc).toHaveBeenCalledWith('excluir_retiro', { p_retiro_id: 'r1' });
    expect(erro).toBeInstanceOf(ExclusaoRetiroRecusadaError);
    expect(erro.code).toBe('RETIRO_COM_ANIMAIS');
    expect(erro.pastos).toEqual(['S 15']);
    expect(mockSupabase.from).not.toHaveBeenCalled();
  });

  it('excluirRetiro exige internet', async () => {
    definirOnline(false);
    await expect(pastureService.excluirRetiro('r1')).rejects.toThrow(/internet/);
  });

  it('desvincular capataz apaga pelo par (perfil, retiro), nunca por id undefined', async () => {
    const select = vi.fn().mockResolvedValue({ data: [{ retiro_id: 'r1' }], error: null });
    const eq2 = vi.fn(() => ({ select }));
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const del = vi.fn(() => ({ eq: eq1 }));
    mockSupabase.from.mockReturnValue({ delete: del });

    await usersService.removeRetiro('perfil-1', 'r1');

    expect(mockSupabase.from).toHaveBeenCalledWith('retiro_capatazes');
    expect(eq1).toHaveBeenCalledWith('profile_id', 'perfil-1');
    expect(eq2).toHaveBeenCalledWith('retiro_id', 'r1');
  });

  it('desvincular sem linha afetada vira erro claro', async () => {
    const select = vi.fn().mockResolvedValue({ data: [], error: null });
    mockSupabase.from.mockReturnValue({ delete: vi.fn(() => ({ eq: vi.fn(() => ({ eq: vi.fn(() => ({ select })) })) })) });
    await expect(usersService.removeRetiro('perfil-1', 'r1')).rejects.toThrow(/não encontrado/);
  });
});
