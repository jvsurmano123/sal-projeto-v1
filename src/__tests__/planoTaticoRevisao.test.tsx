/**
 * Plano tático: limites de dias/cabeças/datas, aviso de dados do aparelho,
 * mensagens de vínculo (23503) e reenvio sem duplicar (revisão do PR #136).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { respeitarRange } from './helpers/rangeDoPostgrest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { toast } from 'sonner';
import { resetIdbStore, mockSupabase } from './setup';
import { usarBancoLocalDeTeste, criarPacoteFalso, FAZENDA_A, ADMIN_A } from './helpers/bancoLocalDeTeste';
import { gravarPacote } from '@/lib/bancoLocal';
import { PlanoTaticoPage } from '@/features/plano-tatico';
import type { EntradaPlanejada, SistemaTerminacao } from '@/features/plano-tatico';
import { somarDias, cronogramaMensal } from '@/features/plano-tatico/lib/planoTatico';
import { ehDiaValido, lerInteiroPositivo } from '@/features/plano-tatico/components/formatar';
import { DIAS_MAXIMO } from '@/features/plano-tatico/lib/limites';
import * as servico from '@/features/plano-tatico/services/planoTaticoService';
import * as pacote from '@/lib/pacoteDeCampo';
import type { Profile } from '@/types';

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() }),
}));

const HOJE = new Date('2026-03-10T12:00:00');

function perfil(role: Profile['role']): Profile {
  return { id: ADMIN_A, farm_id: FAZENDA_A, role, full_name: 'Fulano', created_at: '2026-01-01T00:00:00Z' };
}

function sistema(parcial: Partial<SistemaTerminacao> & Pick<SistemaTerminacao, 'id' | 'nome'>): SistemaTerminacao {
  return { farm_id: FAZENDA_A, dias_padrao: null, capacidade: null, ativo: true, ...parcial };
}

function entrada(parcial: Partial<EntradaPlanejada> & Pick<EntradaPlanejada, 'id' | 'sistema_id' | 'data_entrada' | 'cabecas' | 'dias'>): EntradaPlanejada {
  return {
    farm_id: FAZENDA_A,
    retiro_id: null,
    categoria: null,
    sexo: null,
    peso_entrada_kg: null,
    gmd_kg: null,
    observacao: null,
    situacao: 'planejada',
    data_entrada_real: null,
    cabecas_reais: null,
    ...parcial,
  };
}

const SISTEMAS = [
  sistema({ id: 'conf', nome: 'Confinamento', dias_padrao: 100, capacidade: 100 }),
  sistema({ id: 'semi', nome: 'Semiconfinamento' }),
];
// 120 cabeças no confinamento (capacidade 100) de 05/04 a 14/07: abril passa da capacidade.
const ENTRADAS = [
  entrada({ id: 'e1', sistema_id: 'conf', data_entrada: '2026-04-05', cabecas: 120, dias: 100 }),
  entrada({ id: 'e2', sistema_id: 'semi', data_entrada: '2026-05-01', cabecas: 50, dias: 90 }),
];

interface Resposta {
  data: unknown;
  error: { code?: string; message: string } | null;
}

/**
 * Builder encadeável do supabase-js: leitura devolve `leituras[tabela]`;
 * insert/update/delete devolvem `escritas[tabela]` (padrão: 1 linha alterada).
 */
function servidorResponde(leituras: Record<string, unknown[]>, escritas: Record<string, Resposta> = {}) {
  mockSupabase.from.mockImplementation((tabela: string) => {
    let escrita = false;
    const builder: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'in', 'gte', 'lte', 'order', 'range', 'abortSignal', 'limit']) builder[m] = () => builder;
    for (const m of ['insert', 'update', 'delete']) {
      builder[m] = () => {
        escrita = true;
        return builder;
      };
    }
    builder.then = (ok: (r: unknown) => unknown, falha?: (e: unknown) => unknown) => {
      const resposta: Resposta = escrita
        ? escritas[tabela] ?? { data: [{ id: 'x' }], error: null }
        : { data: leituras[tabela] ?? [], error: null };
      return Promise.resolve(resposta).then(ok, falha);
    };
    return respeitarRange(builder);
  });
}

function definirOnline(valor: boolean) {
  Object.defineProperty(navigator, 'onLine', { get: () => valor, configurable: true });
}

/** Radix Tabs troca de aba no mousedown (fireEvent.click não basta). */
function abrirAba(nome: string) {
  fireEvent.mouseDown(screen.getByRole('tab', { name: nome }));
}

const BOTOES_DE_ESCRITA = [
  'Nova entrada',
  'Novo sistema',
  'Editar',
  'Marcar realizada',
  'Cancelar entrada',
  'Apagar entrada',
  'Editar sistema',
  'Desativar sistema',
  'Apagar sistema',
];

beforeEach(() => {
  vi.clearAllMocks();
  resetIdbStore();
  usarBancoLocalDeTeste();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(HOJE);
  definirOnline(true);
  servidorResponde({ sistemas_terminacao: SISTEMAS, entradas_planejadas: ENTRADAS, retiros: [] });
});

afterEach(() => {
  vi.useRealTimers();
  definirOnline(true);
});

describe('limites de dias, cabeças e datas', () => {
  it('recusa número acima do máximo', () => {
    expect(lerInteiroPositivo(String(DIAS_MAXIMO), DIAS_MAXIMO)).toBe(DIAS_MAXIMO);
    expect(lerInteiroPositivo(String(DIAS_MAXIMO + 1), DIAS_MAXIMO)).toBeNull();
    expect(lerInteiroPositivo('100000000')).toBeNull();
  });

  it.each(['0206-11-10', '1999-12-31', '2101-01-01'])('recusa a data fora de 2000–2100: %s', (d) => {
    expect(ehDiaValido(d)).toBe(false);
  });

  it('um valor absurdo vindo do banco nunca derruba o cálculo', () => {
    expect(() => somarDias('2026-11-10', 100_000_000)).not.toThrow();
    expect(somarDias('2026-11-10', 100_000_000)).toBe('');
    const ruim = entrada({ id: 'r', sistema_id: 'conf', data_entrada: '2026-04-05', cabecas: 7, dias: 100_000_000 });
    const meses = cronogramaMensal({ entradas: [ruim, ENTRADAS[0]], sistemas: SISTEMAS, inicio: '2026-04', meses: 2 });
    expect(meses[0].entram).toBe(120);
  });

  it('digitar um número enorme de dias não quebra o formulário e não salva', async () => {
    render(<PlanoTaticoPage profile={perfil('admin')} />);
    await screen.findByText('mar/2026');
    abrirAba('Entradas');
    fireEvent.click(await screen.findByRole('button', { name: /Nova entrada/ }));
    const dialogo = await screen.findByRole('dialog');
    fireEvent.change(within(dialogo).getByLabelText('Data de entrada'), { target: { value: '2026-01-05' } });
    fireEvent.change(within(dialogo).getByLabelText('Dias de terminação'), { target: { value: '100000000' } });
    expect(within(dialogo).queryByTestId('saida-calculada')).toBeNull();
    fireEvent.click(within(dialogo).getByRole('button', { name: /Salvar|Lançar/ }));
    expect(await within(dialogo).findByText(/Informe os dias de terminação.*1 a 1\.000/)).toBeInTheDocument();
  });
});

describe('aviso quando o servidor falha com internet', () => {
  it('não diz "Offline": avisa que o servidor não respondeu e oferece tentar de novo', async () => {
    await gravarPacote(
      criarPacoteFalso({ farmId: FAZENDA_A, userId: ADMIN_A, conjuntos: {
        sistemas_terminacao: SISTEMAS as unknown as Record<string, unknown>[],
        entradas_planejadas: ENTRADAS as unknown as Record<string, unknown>[],
      } }),
      { farmId: FAZENDA_A, userId: ADMIN_A },
    );
    mockSupabase.from.mockImplementation(() => { throw new Error('relation does not exist'); });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<PlanoTaticoPage profile={perfil('admin')} />);
    expect(await screen.findByText(/Não foi possível buscar no servidor/)).toBeInTheDocument();
    expect(screen.queryByText(/^Offline:/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument();
  });
});

describe('erros de escrita', () => {
  const DADOS = { sistema_id: 'conf', retiro_id: 'r1', data_entrada: '2026-04-05', cabecas: 1, dias: 10,
    categoria: null, sexo: null, peso_entrada_kg: null, gmd_kg: null, observacao: null };

  it('23503 ao salvar entrada fala do sistema/retiro, não de "desative em vez de apagar"', async () => {
    servidorResponde({}, { entradas_planejadas: { data: null, error: { code: '23503', message: 'fk retiro' } } });
    await expect(servico.criarEntrada(FAZENDA_A, DADOS, 'id-1')).rejects.toThrow(/não existe mais/);
    await expect(servico.atualizarEntrada('id-1', DADOS)).rejects.toThrow(/não existe mais/);
  });

  it('reenvio de uma entrada já gravada (mesmo id) atualiza em vez de duplicar', async () => {
    const chamadas: string[] = [];
    mockSupabase.from.mockImplementation(() => {
      let op = '';
      const b: Record<string, unknown> = {};
      for (const m of ['select', 'eq']) b[m] = () => b;
      b.insert = (linha: { id?: string }) => { op = 'insert'; chamadas.push(`insert ${linha.id}`); return b; };
      b.update = () => { op = 'update'; chamadas.push('update'); return b; };
      b.then = (ok: (r: unknown) => unknown) => Promise.resolve(
        op === 'insert'
          ? { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "entradas_planejadas_pkey"' } }
          : { data: [{ id: 'id-1' }], error: null },
      ).then(ok);
      return b;
    });
    await expect(servico.criarEntrada(FAZENDA_A, DADOS, 'id-1')).resolves.toBeUndefined();
    expect(chamadas).toEqual(['insert id-1', 'update']);
  });

  it('nome de sistema repetido continua avisando', async () => {
    servidorResponde({}, { sistemas_terminacao: { data: null, error: { code: '23505', message: 'violates unique constraint "sistemas_terminacao_farm_nome_uidx"' } } });
    await expect(servico.criarSistema(FAZENDA_A, { nome: 'Confinamento', dias_padrao: null, capacidade: null }, 'id-2')).rejects.toThrow(/Já existe/);
  });

  it('o formulário reenvia com o MESMO id depois de uma falha', async () => {
    const ids: string[] = [];
    mockSupabase.from.mockImplementation((tabela: string) => {
      let escrita = false;
      const b: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'in', 'gte', 'lte', 'order', 'range', 'abortSignal', 'limit']) b[m] = () => b;
      b.insert = (linha: { id: string }) => { escrita = true; ids.push(linha.id); return b; };
      b.then = (ok: (r: unknown) => unknown) => Promise.resolve(
        escrita ? { data: null, error: { message: 'tempo esgotado' } }
          : { data: tabela === 'sistemas_terminacao' ? SISTEMAS : tabela === 'entradas_planejadas' ? ENTRADAS : [], error: null },
      ).then(ok);
      return respeitarRange(b);
    });
    render(<PlanoTaticoPage profile={perfil('admin')} />);
    await screen.findByText('mar/2026');
    abrirAba('Sistemas');
    fireEvent.click(await screen.findByRole('button', { name: /Novo sistema/ }));
    const dialogo = await screen.findByRole('dialog');
    fireEvent.change(within(dialogo).getByLabelText('Nome'), { target: { value: 'Novo' } });
    const salvar = within(dialogo).getByRole('button', { name: 'Salvar sistema' });
    fireEvent.click(salvar);
    await waitFor(() => expect(ids).toHaveLength(1));
    await waitFor(() => expect(salvar).toBeEnabled());
    fireEvent.click(salvar);
    await waitFor(() => expect(ids).toHaveLength(2));
    expect(ids[0]).toBeTruthy();
    expect(ids[1]).toBe(ids[0]);
    expect(toast.error).toHaveBeenCalled();
  });
});

describe('cópia offline do plano', () => {
  async function criarSistemaPelaTela() {
    render(<PlanoTaticoPage profile={perfil('admin')} />);
    await screen.findByText('mar/2026');
    abrirAba('Sistemas');
    fireEvent.click(await screen.findByRole('button', { name: /Novo sistema/ }));
    const dialogo = await screen.findByRole('dialog');
    fireEvent.change(within(dialogo).getByLabelText('Nome'), { target: { value: 'Novo' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Salvar sistema' }));
  }

  it('depois de gravar, baixa o pacote do aparelho de novo', async () => {
    const baixar = vi.spyOn(pacote, 'atualizarPacoteDeCampo').mockResolvedValue({ ok: false, motivo: 'erro', erro: 'x' });
    await criarSistemaPelaTela();
    await waitFor(() =>
      expect(baixar).toHaveBeenCalledWith({ farmId: FAZENDA_A, userId: ADMIN_A }, { forcar: true }),
    );
    // A falha ao baixar o pacote não vira erro da gravação.
    expect(toast.success).toHaveBeenCalledWith('Sistema cadastrado.');
  });

  it('gravação recusada não baixa o pacote', async () => {
    servidorResponde(
      { sistemas_terminacao: SISTEMAS, entradas_planejadas: ENTRADAS, retiros: [] },
      { sistemas_terminacao: { data: null, error: { code: '42501', message: 'rls' } } },
    );
    const baixar = vi.spyOn(pacote, 'atualizarPacoteDeCampo').mockResolvedValue({ ok: false, motivo: 'erro', erro: 'x' });
    await criarSistemaPelaTela();
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(baixar).not.toHaveBeenCalled();
  });
});
