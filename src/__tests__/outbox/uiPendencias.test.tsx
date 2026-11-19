/**
 * UI única de pendências da outbox: contador global, tela /pendencias e
 * logout bloqueado com lançamentos não enviados.
 * O núcleo da outbox é simulado (`vi.mock('@/lib/outbox')`).
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import type { ItemOutboxVisivel, ResumoPendencias } from '@/lib/outbox';

const outbox = vi.hoisted(() => ({
  contarPendencias: vi.fn(),
  assinarPendencias: vi.fn(),
  listarPendencias: vi.fn(),
  tentarDeNovo: vi.fn(),
  corrigir: vi.fn(),
  efeitosPendentes: vi.fn(),
  descartar: vi.fn(),
  exportarPendencias: vi.fn(),
  contarItensSemDono: vi.fn(),
  adotarItensSemDono: vi.fn(),
}));

vi.mock('@/lib/outbox', () => ({ ...outbox, AVISO_OUTBOX: 500 }));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

import { ContadorPendencias } from '@/features/pendencias/components/ContadorPendencias';
import { PendenciasPage } from '@/features/pendencias';
import { ROTA_ENTRADA_ESTOQUE } from '@/features/supplements/components/BatidasEmConflito';
import { nomeArquivoPendencias } from '@/features/pendencias/lib/exportar';
import { useSair } from '@/features/auth/hooks/useSair';
import { authService } from '@/features/auth/services/authService';

// ─── Auxiliares ──────────────────────────────────────────────────────────────

function resumo(aguardando: number, comProblema = 0, bloqueados = 0): ResumoPendencias {
  return { aguardando, comProblema, total: aguardando + comProblema, bloqueados };
}

const AGORA = new Date(2026, 10, 17, 10, 0).getTime();

function item(extra: Partial<ItemOutboxVisivel> & { id: string; seq: number }): ItemOutboxVisivel {
  return {
    tipo: 'morte',
    payload: { lot_id: 'l1', quantidade: 1 },
    estado: 'pendente',
    tentativas: 0,
    proximaTentativa: 0,
    criadoEm: AGORA - 60 * 60_000,
    rotulo: 'Morte',
    descricao: '1 animal · Lote Recria',
    editavel: true,
    ...extra,
  };
}

/** Item com problema (A), um bloqueado por ele (B), um que depende de B (C), um em espera (D) e um normal (E). */
function cenario(): ItemOutboxVisivel[] {
  return [
    item({
      id: 'A', seq: 1, tipo: 'lote_criar', rotulo: 'Novo lote', descricao: 'Lote Recria',
      estado: 'falhou', tentativas: 1,
      erro: { classe: 'permanente', mensagem: 'Já existe um lote com esse nome.', codigo: 'NOME_DUPLICADO', em: AGORA },
      payload: { nome: 'Lote Recria', animal_count: 10 },
    }),
    item({ id: 'B', seq: 2, dependeDe: ['A'], bloqueadoPor: 'A', rotulo: 'Morte', descricao: '1 animal · Lote Recria' }),
    item({ id: 'C', seq: 3, dependeDe: ['B'], bloqueadoPor: 'A', rotulo: 'Transferência', descricao: '3 animais' }),
    item({
      id: 'D', seq: 4, rotulo: 'Abastecimento', descricao: 'Pasto 7 · 120 kg',
      tentativas: 2, proximaTentativa: AGORA + 5 * 60_000,
      erro: { classe: 'temporario', mensagem: 'Servidor ocupado.', em: AGORA },
    }),
    item({ id: 'E', seq: 5, rotulo: 'Nascimento', descricao: '2 bezerros' }),
  ];
}

let avisar: ((r: ResumoPendencias) => void) | undefined;

beforeEach(() => {
  vi.clearAllMocks();
  avisar = undefined;
  outbox.assinarPendencias.mockImplementation((fn: (r: ResumoPendencias) => void) => {
    avisar = fn;
    return () => { avisar = undefined; };
  });
  outbox.contarPendencias.mockResolvedValue(resumo(0));
  outbox.listarPendencias.mockResolvedValue([]);
  outbox.tentarDeNovo.mockResolvedValue(undefined);
  outbox.corrigir.mockResolvedValue(undefined);
  outbox.efeitosPendentes.mockResolvedValue([]);
  outbox.descartar.mockResolvedValue({ descartados: [] });
  outbox.exportarPendencias.mockResolvedValue('[{"id":"A"}]');
  outbox.contarItensSemDono.mockResolvedValue(0);
  outbox.adotarItensSemDono.mockResolvedValue(0);
});

// ─── Contador global ─────────────────────────────────────────────────────────

describe('Contador global de pendências', () => {
  function renderizar() {
    return render(<MemoryRouter><ContadorPendencias /></MemoryRouter>);
  }

  it('some quando não há nada pendente', async () => {
    renderizar();
    await waitFor(() => expect(outbox.contarPendencias).toHaveBeenCalled());
    await act(async () => {});
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByText(/aguardando envio/)).toBeNull();
  });

  it('mostra os dois números com link para /pendencias, numa região viva', async () => {
    outbox.contarPendencias.mockResolvedValue(resumo(3, 1));
    renderizar();
    const link = await screen.findByRole('link', { name: /3 aguardando envio/ });
    expect(link).toHaveAttribute('href', '/pendencias');
    expect(link).toHaveTextContent('3 aguardando envio');
    expect(link).toHaveTextContent('1 com problema');
    const regiao = screen.getByRole('status');
    expect(regiao).toHaveAttribute('aria-live', 'polite');
    expect(regiao).toContainElement(link);
  });

  it('aparece e some conforme os avisos de assinarPendencias', async () => {
    renderizar();
    await waitFor(() => expect(avisar).toBeDefined());
    await act(async () => {});
    expect(screen.queryByRole('link')).toBeNull();

    act(() => avisar!(resumo(2, 0)));
    expect(screen.getByRole('link')).toHaveTextContent('2 aguardando envio');
    expect(screen.getByRole('link')).toHaveTextContent('0 com problema');

    act(() => avisar!(resumo(0, 0)));
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('avisa quando o acumulado chega a AVISO_OUTBOX (500)', async () => {
    outbox.contarPendencias.mockResolvedValue(resumo(499));
    renderizar();
    await screen.findByRole('link', { name: /499 aguardando envio/ });
    expect(screen.queryByText(/Muitos lançamentos acumulados/)).toBeNull();

    act(() => avisar!(resumo(500)));
    expect(screen.getByText(/Muitos lançamentos acumulados/)).toBeInTheDocument();
  });

  it('não derruba a tela se a outbox falhar', async () => {
    outbox.contarPendencias.mockRejectedValue(new Error('IndexedDB indisponível'));
    outbox.assinarPendencias.mockImplementation(() => { throw new Error('núcleo indisponível'); });
    renderizar();
    await waitFor(() => expect(outbox.contarPendencias).toHaveBeenCalled());
    await act(async () => {});
    expect(screen.queryByRole('link')).toBeNull();
  });
});

// ─── Tela /pendencias ────────────────────────────────────────────────────────

describe('Tela de Pendências', () => {
  beforeEach(() => {
    vi.spyOn(Date, 'now').mockReturnValue(AGORA);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.mocked(Date.now).mockRestore();
  });

  function renderizar() {
    return render(<MemoryRouter><PendenciasPage /></MemoryRouter>);
  }

  async function comCenario() {
    outbox.contarPendencias.mockResolvedValue(resumo(4, 1, 2));
    outbox.listarPendencias.mockResolvedValue(cenario());
    renderizar();
    return screen.findAllByRole('listitem');
  }

  it('lançamentos antigos sem dono: aviso à parte e só entram na fila ao tocar em "Assumir como meus" (#15)', async () => {
    outbox.contarItensSemDono.mockResolvedValue(2);
    outbox.adotarItensSemDono.mockResolvedValue(2);
    renderizar();
    expect(await screen.findByText(/2 lançamentos antigos sem dono/)).toBeInTheDocument();
    expect(outbox.adotarItensSemDono).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Assumir como meus' }));
    await waitFor(() => expect(outbox.adotarItensSemDono).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByText(/lançamentos antigos sem dono/)).toBeNull());
  });

  it('sem itens sem dono não mostra o aviso', async () => {
    renderizar();
    await screen.findByRole('heading', { name: 'Nada aguardando envio' });
    expect(screen.queryByText(/sem dono/)).toBeNull();
  });

  it('estado vazio: "Nada aguardando envio"', async () => {
    renderizar();
    expect(await screen.findByRole('heading', { name: 'Nada aguardando envio' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Exportar pendências/ })).toBeDisabled();
  });

  it('lista em ordem com rótulo, descrição, data/hora e estado de cada item', async () => {
    const linhas = await comCenario();
    expect(linhas).toHaveLength(5);
    expect(linhas.map((l) => within(l).getAllByText(/./)[0].textContent)).toEqual([
      'Novo lote', 'Morte', 'Transferência', 'Abastecimento', 'Nascimento',
    ]);

    const [a, b, c, d, e] = linhas;
    expect(a).toHaveTextContent('Lote Recria');
    expect(a).toHaveTextContent('Com problema');
    expect(a).toHaveTextContent('Já existe um lote com esse nome.');
    expect(within(a).getByText(/Lançado em/).tagName).toBe('TIME');
    expect(a).toHaveTextContent('17/11/2026');

    expect(b).toHaveTextContent('Bloqueado por outro lançamento');
    expect(b).toHaveTextContent('Novo lote');
    expect(c).toHaveTextContent('Bloqueado por outro lançamento');
    expect(d).toHaveTextContent('Tentando de novo em 5 min');
    expect(d).toHaveTextContent('Servidor ocupado.');
    expect(e).toHaveTextContent('Aguardando envio');

    // "Tentar de novo" e "Corrigir" só nos itens com problema.
    expect(within(a).getByRole('button', { name: /Tentar de novo/ })).toBeInTheDocument();
    expect(within(a).getByRole('button', { name: /Corrigir/ })).toBeInTheDocument();
    expect(within(e).queryByRole('button', { name: /Tentar de novo/ })).toBeNull();
    expect(within(e).queryByRole('button', { name: /Corrigir/ })).toBeNull();
    // Item bloqueado e editável também pode ser corrigido (sai do bloqueio sem descartar).
    expect(within(b).getByRole('button', { name: /Corrigir/ })).toBeInTheDocument();
    expect(within(b).queryByRole('button', { name: /Tentar de novo/ })).toBeNull();
    expect(screen.getByText('4 aguardando envio · 1 com problema')).toBeInTheDocument();
  });

  it('item em backoff com tentativas > 0 oferece Tentar de novo, Corrigir e Descartar (issue #53)', async () => {
    const [, , , d] = await comCenario();
    expect(within(d).getByRole('button', { name: /Tentar de novo/ })).toBeInTheDocument();
    expect(within(d).getByRole('button', { name: /Corrigir/ })).toBeInTheDocument();
    expect(within(d).getByRole('button', { name: /Descartar/ })).toBeInTheDocument();
  });

  it('item falhou por estouro de tentativas oferece as três ações', async () => {
    outbox.contarPendencias.mockResolvedValue(resumo(0, 1));
    outbox.listarPendencias.mockResolvedValue([
      item({
        id: 'T', seq: 1, estado: 'falhou', tentativas: 8,
        erro: {
          classe: 'temporario',
          mensagem: 'Não foi possível enviar depois de 8 tentativas. Último motivo: boom',
          em: AGORA,
        },
      }),
    ]);
    renderizar();
    const [t] = await screen.findAllByRole('listitem');
    expect(t).toHaveTextContent('Com problema');
    expect(t).toHaveTextContent('depois de 8 tentativas');
    expect(within(t).getByRole('button', { name: /Tentar de novo/ })).toBeInTheDocument();
    expect(within(t).getByRole('button', { name: /Corrigir/ })).toBeInTheDocument();
    expect(within(t).getByRole('button', { name: /Descartar/ })).toBeInTheDocument();
  });

  it('"Tentar de novo" chama tentarDeNovo com o id do item', async () => {
    const [a] = await comCenario();
    fireEvent.click(within(a).getByRole('button', { name: /Tentar de novo/ }));
    await waitFor(() => expect(outbox.tentarDeNovo).toHaveBeenCalledWith('A'));
  });

  it('"Descartar" pede confirmação dizendo quantos dependentes vão junto e que não tem volta', async () => {
    outbox.descartar.mockResolvedValue({ descartados: ['A', 'B', 'C'] });
    const [a] = await comCenario();
    fireEvent.click(within(a).getByRole('button', { name: /Descartar/ }));

    const dialogo = await screen.findByRole('alertdialog');
    expect(dialogo).toHaveTextContent('Também serão descartados 2 lançamentos que dependem deste.');
    expect(dialogo).toHaveTextContent('não tem como desfazer');
    expect(outbox.descartar).not.toHaveBeenCalled();

    // Desistir não descarta.
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Manter' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(outbox.descartar).not.toHaveBeenCalled();

    fireEvent.click(within(a).getByRole('button', { name: /Descartar/ }));
    const dialogo2 = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialogo2).getByRole('button', { name: 'Descartar 3 lançamentos' }));
    await waitFor(() => expect(outbox.descartar).toHaveBeenCalledWith('A'));
  });

  it('descartar item sem dependentes fala só dele', async () => {
    const linhas = await comCenario();
    fireEvent.click(within(linhas[4]).getByRole('button', { name: /Descartar/ }));
    const dialogo = await screen.findByRole('alertdialog');
    expect(dialogo).not.toHaveTextContent('dependem deste');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Descartar' }));
    await waitFor(() => expect(outbox.descartar).toHaveBeenCalledWith('E'));
  });

  it('"Corrigir" abre um formulário e envia o payload editado para corrigir()', async () => {
    const [a] = await comCenario();
    fireEvent.click(within(a).getByRole('button', { name: /Corrigir/ }));
    const dialogo = await screen.findByRole('dialog');
    fireEvent.change(within(dialogo).getByLabelText('nome'), { target: { value: 'Lote Recria 2' } });
    fireEvent.change(within(dialogo).getByLabelText('animal_count'), { target: { value: '12' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Salvar e enviar' }));
    await waitFor(() =>
      expect(outbox.corrigir).toHaveBeenCalledWith('A', { nome: 'Lote Recria 2', animal_count: 12 }),
    );
  });

  it('"Corrigir" mostra a recusa do núcleo (validarCorrecao) no próprio formulário', async () => {
    outbox.corrigir.mockRejectedValue(new Error('A quantidade precisa ser maior que zero.'));
    const [a] = await comCenario();
    fireEvent.click(within(a).getByRole('button', { name: /Corrigir/ }));
    const dialogo = await screen.findByRole('dialog');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Salvar e enviar' }));
    expect(await within(dialogo).findByRole('alert')).toHaveTextContent('A quantidade precisa ser maior que zero.');
  });

  describe('"Corrigir" por tipo', () => {
    const batida = (extra: Partial<ItemOutboxVisivel> = {}) =>
      item({
        id: 'BAT', seq: 1, tipo: 'batida', rotulo: 'Batida', descricao: 'Batida 1', estado: 'falhou',
        erro: { classe: 'permanente', mensagem: 'Estoque insuficiente de milho.', codigo: 'ESTOQUE_INSUFICIENTE', em: AGORA },
        payload: {
          farm_id: 'f1', supplement_id: 's1', batch_name: 'Batida 1', batch_date: '2026-11-17',
          total_cost: 150, bags_produced: 10, bag_weight_kg: 25, notes: null, created_by: 'u1',
          ingredients: [
            { ingredient_id: 'i1', quantity_used: 100, unit_cost_at_time: 1 },
            { ingredient_id: 'i2', quantity_used: 50, unit_cost_at_time: 1 },
          ],
        },
        ...extra,
      });
    const transferencia = (tipo: 'parcial' | 'total' = 'parcial') =>
      item({
        id: 'TR', seq: 1, tipo: 'transferencia', rotulo: 'Transferência', descricao: '10 animais', estado: 'falhou',
        erro: { classe: 'permanente', mensagem: 'Recusada.', em: AGORA },
        payload: {
          id: 'TR', farm_id: 'f1', usuario_id: 'u1', lote_origem_id: 'l1', pasture_origem_id: 'p0',
          tipo, quantidade_total: 10,
          destinos: [
            { pasture_destino_id: 'p1', pasture_destino_nome: 'Pasto 1', quantidade: 6 },
            { pasture_destino_id: 'p2', pasture_destino_nome: 'Pasto 2', quantidade: 4 },
          ],
        },
      });
    async function abrir(i: ItemOutboxVisivel) {
      outbox.contarPendencias.mockResolvedValue(resumo(0, 1));
      outbox.listarPendencias.mockResolvedValue([i]);
      renderizar();
      fireEvent.click(await screen.findByRole('button', { name: /Corrigir/ }));
      return screen.findByRole('dialog');
    }

    it('batida com ESTOQUE_INSUFICIENTE lista ingredientes, sugere Entrada de estoque e salva quantidade menor', async () => {
      const dialogo = await abrir(batida());
      expect(dialogo).toHaveTextContent('Estoque insuficiente de milho.');
      expect(within(dialogo).getByRole('link', { name: /Entrada de estoque/ })).toHaveAttribute('href', ROTA_ENTRADA_ESTOQUE);
      fireEvent.change(within(dialogo).getByLabelText('Ingrediente 1 (kg)'), { target: { value: '80' } });
      fireEvent.click(within(dialogo).getByRole('button', { name: 'Salvar e enviar' }));
      await waitFor(() => expect(outbox.corrigir).toHaveBeenCalledTimes(1));
      const [id, payload] = outbox.corrigir.mock.calls[0];
      expect(id).toBe('BAT');
      expect(payload.ingredients).toEqual([
        { ingredient_id: 'i1', quantity_used: 80, unit_cost_at_time: 1 },
        { ingredient_id: 'i2', quantity_used: 50, unit_cost_at_time: 1 },
      ]);
      expect(payload.farm_id).toBe('f1');
      expect(payload.created_by).toBe('u1');
      expect(payload.total_cost).toBe(130);
    });

    it('batida: total_cost é recalculado mesmo quando estava desatualizado', async () => {
      const dialogo = await abrir(batida({ payload: { ...(batida().payload as object), total_cost: 999 } }));
      fireEvent.change(within(dialogo).getByLabelText('Ingrediente 1 (kg)'), { target: { value: '80' } });
      fireEvent.click(within(dialogo).getByRole('button', { name: 'Salvar e enviar' }));
      await waitFor(() => expect(outbox.corrigir).toHaveBeenCalledTimes(1));
      expect(outbox.corrigir.mock.calls[0][1].total_cost).toBe(130);
    });

    it('batida: custo unitário nulo mantém o total_cost original (não zera)', async () => {
      const base = batida().payload as { ingredients: Array<Record<string, unknown>> };
      const dialogo = await abrir(batida({ payload: {
        ...base,
        ingredients: [{ ...base.ingredients[0], unit_cost_at_time: null }, base.ingredients[1]],
      } }));
      fireEvent.change(within(dialogo).getByLabelText('Ingrediente 1 (kg)'), { target: { value: '80' } });
      fireEvent.click(within(dialogo).getByRole('button', { name: 'Salvar e enviar' }));
      await waitFor(() => expect(outbox.corrigir).toHaveBeenCalledTimes(1));
      expect(outbox.corrigir.mock.calls[0][1].total_cost).toBe(150);
    });

    it('transferência total: editar quantidades mantém tipo "total" e atualiza o total', async () => {
      const dialogo = await abrir(transferencia('total'));
      fireEvent.change(within(dialogo).getByLabelText('Pasto 1 (animais)'), { target: { value: '5' } });
      fireEvent.click(within(dialogo).getByRole('button', { name: 'Salvar e enviar' }));
      await waitFor(() => expect(outbox.corrigir).toHaveBeenCalledTimes(1));
      const payload = outbox.corrigir.mock.calls[0][1];
      expect(payload.tipo).toBe('total');
      expect(payload.quantidade_total).toBe(9);
    });

    it('batida: quantidade inválida barra o envio com a mensagem no campo', async () => {
      const dialogo = await abrir(batida());
      fireEvent.change(within(dialogo).getByLabelText('Ingrediente 2 (kg)'), { target: { value: '0' } });
      fireEvent.click(within(dialogo).getByRole('button', { name: 'Salvar e enviar' }));
      expect(await within(dialogo).findByRole('alert')).toHaveTextContent('Ingrediente 2');
      expect(within(dialogo).getByLabelText('Ingrediente 2 (kg)')).toHaveAttribute('aria-invalid', 'true');
      expect(outbox.corrigir).not.toHaveBeenCalled();
    });

    it('nenhum identificador vira campo editável (batida, transferência e genérico)', async () => {
      const ids = /^(id|farm_id|usuario_id|created_by|supplement_id|lote_origem_id|pasture_origem_id|lot_id)$/;
      for (const i of [batida(), transferencia(), item({ id: 'G', seq: 1, estado: 'falhou', payload: { id: 'x', farm_id: 'f', lot_id: 'l', quantidade: 2 }, erro: { classe: 'permanente', mensagem: 'x', em: AGORA } })]) {
        outbox.contarPendencias.mockResolvedValue(resumo(0, 1));
        outbox.listarPendencias.mockResolvedValue([i]);
        const view = renderizar();
        fireEvent.click(await screen.findByRole('button', { name: /Corrigir/ }));
        const dialogo = await screen.findByRole('dialog');
        for (const campo of within(dialogo).queryAllByRole('textbox')) {
          const rotulo = (campo as HTMLInputElement).labels?.[0]?.textContent ?? '';
          expect(rotulo).not.toMatch(ids);
        }
        view.unmount();
      }
    });

    it('transferência corrige a quantidade por destino e recalcula o total', async () => {
      const dialogo = await abrir(transferencia());
      fireEvent.change(within(dialogo).getByLabelText('Pasto 1 (animais)'), { target: { value: '5' } });
      expect(dialogo).toHaveTextContent('Total: 9 animais');
      fireEvent.click(within(dialogo).getByRole('button', { name: 'Salvar e enviar' }));
      await waitFor(() => expect(outbox.corrigir).toHaveBeenCalledTimes(1));
      const payload = outbox.corrigir.mock.calls[0][1];
      expect(payload.quantidade_total).toBe(9);
      expect(payload.destinos.map((d: { quantidade: number }) => d.quantidade)).toEqual([5, 4]);
      expect(payload.destinos[0].pasture_destino_id).toBe('p1');
      expect(payload.farm_id).toBe('f1');
    });

    it('transferência: quantidade fracionada é barrada no campo', async () => {
      const dialogo = await abrir(transferencia());
      fireEvent.change(within(dialogo).getByLabelText('Pasto 2 (animais)'), { target: { value: '2,5' } });
      fireEvent.click(within(dialogo).getByRole('button', { name: 'Salvar e enviar' }));
      expect(await within(dialogo).findByRole('alert')).toHaveTextContent('Pasto 2');
      expect(outbox.corrigir).not.toHaveBeenCalled();
    });
  });

  it('CONFLITO_QUANTIDADE: mostra a contagem atual e reenfileira o ajuste rebaseado na contagem atual (a base antiga não vale mais)', async () => {
    const { supabase } = await import('@/lib/supabase');
    const maybeSingle = vi.fn().mockResolvedValue({ data: { animal_count: 8 }, error: null });
    (supabase.from as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
      select: () => ({ eq: () => ({ maybeSingle }) }),
    });
    outbox.contarPendencias.mockResolvedValue(resumo(0, 1));
    const payload = {
      lote_id: 'L1',
      campos: {},
      ajuste_quantidade: { nova_quantidade: 12, motivo: 'contagem', quantidade_base: 10 },
    };
    outbox.listarPendencias.mockResolvedValue([
      item({
        id: 'X', seq: 1, tipo: 'lote_editar', rotulo: 'Edição de lote', estado: 'falhou', payload,
        erro: { classe: 'permanente', mensagem: 'O lote mudou.', codigo: 'CONFLITO_QUANTIDADE', em: AGORA },
      }),
    ]);
    renderizar();
    fireEvent.click(await screen.findByRole('button', { name: /Corrigir/ }));
    const dialogo = await screen.findByRole('dialog');
    await waitFor(() => expect(dialogo).toHaveTextContent('Quantidade atual no servidor: 8'));
    expect(dialogo).toHaveTextContent('Seu ajuste vai definir: 12');
    fireEvent.click(within(dialogo).getByRole('button', { name: /Aplicar este ajuste mesmo assim/ }));
    await waitFor(() =>
      expect(outbox.corrigir).toHaveBeenCalledWith('X', {
        ...payload,
        ajuste_quantidade: { nova_quantidade: 12, motivo: 'contagem', quantidade_base: 8, itens_na_base: [] },
      }),
    );
  });

  it('CONFLITO_QUANTIDADE (item lote_ajustar_quantidade, payload plano): mostra a contagem atual e reenfileira o ajuste rebaseado na contagem atual (a base antiga não vale mais)', async () => {
    const { supabase } = await import('@/lib/supabase');
    const maybeSingle = vi.fn().mockResolvedValue({ data: { animal_count: 8 }, error: null });
    (supabase.from as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
      select: () => ({ eq: () => ({ maybeSingle }) }),
    });
    outbox.contarPendencias.mockResolvedValue(resumo(0, 1));
    const payload = { lote_id: 'L1', nova_quantidade: 12, motivo: 'contagem', quantidade_base: 10 };
    outbox.listarPendencias.mockResolvedValue([
      item({
        id: 'X', seq: 1, tipo: 'lote_ajustar_quantidade', rotulo: 'Ajuste de quantidade do lote', estado: 'falhou', payload,
        erro: { classe: 'permanente', mensagem: 'O lote mudou.', codigo: 'CONFLITO_QUANTIDADE', em: AGORA },
      }),
    ]);
    renderizar();
    fireEvent.click(await screen.findByRole('button', { name: /Corrigir/ }));
    const dialogo = await screen.findByRole('dialog');
    await waitFor(() => expect(dialogo).toHaveTextContent('Quantidade atual no servidor: 8'));
    expect(dialogo).toHaveTextContent('Seu ajuste vai definir: 12');
    fireEvent.click(within(dialogo).getByRole('button', { name: /Aplicar este ajuste mesmo assim/ }));
    await waitFor(() =>
      expect(outbox.corrigir).toHaveBeenCalledWith('X', {
        lote_id: 'L1',
        nova_quantidade: 12,
        motivo: 'contagem',
        quantidade_base: 8, // rebaseado na contagem atual do servidor: nunca sobrescreve em silêncio
        itens_na_base: [],
      }),
    );
  });

  it('CONFLITO_QUANTIDADE: com morte pendente no mesmo lote, "Aplicar mesmo assim" é recusado e não chama corrigir (#34)', async () => {
    const { supabase } = await import('@/lib/supabase');
    (supabase.from as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
      select: () => ({ eq: () => ({ maybeSingle: vi.fn().mockResolvedValue({ data: { animal_count: 8 }, error: null }) }) }),
    });
    outbox.efeitosPendentes.mockResolvedValue([{ tipo: 'animais_lote', loteId: 'L1', delta: -2, itemId: 'M' }]);
    outbox.contarPendencias.mockResolvedValue(resumo(0, 1));
    outbox.listarPendencias.mockResolvedValue([
      item({
        id: 'X', seq: 2, tipo: 'lote_ajustar_quantidade', rotulo: 'Ajuste de quantidade do lote', estado: 'falhou',
        payload: { lote_id: 'L1', nova_quantidade: 12, motivo: 'contagem', quantidade_base: 10 },
        erro: { classe: 'permanente', mensagem: 'O lote mudou.', codigo: 'CONFLITO_QUANTIDADE', em: AGORA },
      }),
    ]);
    renderizar();
    fireEvent.click(await screen.findByRole('button', { name: /Corrigir/ }));
    const dialogo = await screen.findByRole('dialog');
    await waitFor(() => expect(dialogo).toHaveTextContent('Quantidade atual no servidor: 8'));
    fireEvent.click(within(dialogo).getByRole('button', { name: /Aplicar este ajuste mesmo assim/ }));
    await waitFor(() => expect(dialogo).toHaveTextContent(/aguardando envio/i));
    expect(outbox.corrigir).not.toHaveBeenCalled();
  });

  it('"Corrigir" explica quando o lançamento não é editável', async () => {
    outbox.contarPendencias.mockResolvedValue(resumo(0, 1));
    outbox.listarPendencias.mockResolvedValue([
      item({ id: 'X', seq: 1, estado: 'falhou', payload: 'opaco', erro: { classe: 'permanente', mensagem: 'Recusado.', em: AGORA } }),
    ]);
    renderizar();
    fireEvent.click(await screen.findByRole('button', { name: /Corrigir/ }));
    const dialogo = await screen.findByRole('dialog');
    expect(dialogo).toHaveTextContent('não pode ser corrigido aqui');
    expect(within(dialogo).queryByRole('button', { name: 'Salvar e enviar' })).toBeNull();
  });

  it('"Exportar pendências" baixa o JSON de exportarPendencias() como pendencias-AAAA-MM-DD.json', async () => {
    const criarUrl = vi.fn(() => 'blob:pendencias');
    const revogar = vi.fn();
    Object.assign(URL, { createObjectURL: criarUrl, revokeObjectURL: revogar });
    let baixado: { nome: string; href: string } | undefined;
    const clicar = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      baixado = { nome: this.download, href: this.href };
    });

    // Congela só o Date (não os timers, para o waitFor seguir funcionando): o componente usa `new Date()`.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(AGORA);

    await comCenario();
    fireEvent.click(screen.getByRole('button', { name: /Exportar pendências/ }));

    await waitFor(() => expect(outbox.exportarPendencias).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(baixado).toBeDefined());
    expect(baixado!.nome).toBe(nomeArquivoPendencias(new Date(AGORA)));
    expect(baixado!.nome).toBe('pendencias-2026-11-17.json');
    expect(baixado!.href).toBe('blob:pendencias');
    const blob = (criarUrl.mock.calls[0] as unknown[])[0] as Blob;
    expect(blob.type).toBe('application/json');
    expect(await blob.text()).toBe('[{"id":"A"}]');
    clicar.mockRestore();
  });

  it('avisa na tela quando há 500 ou mais aguardando', async () => {
    outbox.contarPendencias.mockResolvedValue(resumo(500));
    outbox.listarPendencias.mockResolvedValue([item({ id: 'E', seq: 1 })]);
    renderizar();
    expect(await screen.findByRole('alert')).toHaveTextContent('Há 500 lançamentos acumulados');
  });
});

// ─── Logout bloqueado ────────────────────────────────────────────────────────

describe('Logout com pendências', () => {
  function Tela() {
    const { pedirSaida, dialogoSaida } = useSair();
    return (
      <>
        <button onClick={() => void pedirSaida()}>Sair</button>
        {dialogoSaida}
      </>
    );
  }

  function renderizar() {
    return render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<Tela />} />
          <Route path="/pendencias" element={<p>pagina:Pendencias</p>} />
        </Routes>
      </MemoryRouter>,
    );
  }

  it('sem pendências, sai direto', async () => {
    const sair = vi.spyOn(authService, 'sair').mockResolvedValue({ ok: true, falhas: [], bloqueados: [] });
    renderizar();
    fireEvent.click(screen.getByRole('button', { name: 'Sair' }));
    await waitFor(() => expect(sair).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('com pendências, explica a perda e só sai com confirmação explícita', async () => {
    outbox.contarPendencias.mockResolvedValue(resumo(2, 1));
    const sair = vi.spyOn(authService, 'sair').mockResolvedValue({ ok: true, falhas: [], bloqueados: [] });
    renderizar();

    fireEvent.click(screen.getByRole('button', { name: 'Sair' }));
    const dialogo = await screen.findByRole('alertdialog');
    expect(dialogo).toHaveTextContent('Há 3 lançamentos que ainda não chegaram ao servidor.');
    expect(dialogo).toHaveTextContent('serão perdidos');

    const botaoSair = within(dialogo).getByRole('button', { name: 'Sair e perder os lançamentos' });
    expect(botaoSair).toBeDisabled();
    fireEvent.click(botaoSair);
    expect(sair).not.toHaveBeenCalled();

    fireEvent.click(within(dialogo).getByRole('checkbox', { name: 'Entendo que 3 lançamentos serão perdidos.' }));
    expect(botaoSair).toBeEnabled();
    fireEvent.click(botaoSair);
    await waitFor(() => expect(sair).toHaveBeenCalledTimes(1));
  });

  it('"Exportar" baixa as pendências sem sair', async () => {
    outbox.contarPendencias.mockResolvedValue(resumo(1));
    Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:x'), revokeObjectURL: vi.fn() });
    const clicar = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const sair = vi.spyOn(authService, 'sair').mockResolvedValue({ ok: true, falhas: [], bloqueados: [] });
    renderizar();

    fireEvent.click(screen.getByRole('button', { name: 'Sair' }));
    const dialogo = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Exportar' }));
    await waitFor(() => expect(outbox.exportarPendencias).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(clicar).toHaveBeenCalled());
    expect(sair).not.toHaveBeenCalled();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    clicar.mockRestore();
  });

  it('"Ver pendências" leva à tela /pendencias sem sair', async () => {
    outbox.contarPendencias.mockResolvedValue(resumo(1));
    const sair = vi.spyOn(authService, 'sair').mockResolvedValue({ ok: true, falhas: [], bloqueados: [] });
    renderizar();

    fireEvent.click(screen.getByRole('button', { name: 'Sair' }));
    const dialogo = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialogo).getByRole('link', { name: 'Ver pendências' }));
    expect(await screen.findByText('pagina:Pendencias')).toBeInTheDocument();
    expect(sair).not.toHaveBeenCalled();
  });

  it('se não der para conferir a outbox, não sai direto: pede confirmação', async () => {
    outbox.contarPendencias.mockRejectedValue(new Error('IndexedDB indisponível'));
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const sair = vi.spyOn(authService, 'sair').mockResolvedValue({ ok: true, falhas: [], bloqueados: [] });
    renderizar();

    fireEvent.click(screen.getByRole('button', { name: 'Sair' }));
    const dialogo = await screen.findByRole('alertdialog');
    expect(dialogo).toHaveTextContent('Não foi possível conferir');
    expect(sair).not.toHaveBeenCalled();
    aviso.mockRestore();
  });
});
