/**
 * Telas do Plano tático (issue #135) com o hook real, o Supabase simulado e o
 * banco do aparelho em memória:
 * - abas visíveis; capataz sem nenhum botão de escrita; admin/controller com eles;
 * - formulário mostra a saída para abate calculada ao preencher data + dias;
 * - mês acima da capacidade destacado com o texto do pico × capacidade;
 * - offline: mostra os dados do aparelho e desabilita a escrita;
 * - apagar sistema com entradas (23503) mostra a orientação de desativar.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { respeitarRange } from './helpers/rangeDoPostgrest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { resetIdbStore, mockSupabase } from './setup';
import { usarBancoLocalDeTeste, criarPacoteFalso, FAZENDA_A, ADMIN_A } from './helpers/bancoLocalDeTeste';
import { gravarPacote } from '@/lib/bancoLocal';
import { PlanoTaticoPage } from '@/features/plano-tatico';
import type { EntradaPlanejada, SistemaTerminacao } from '@/features/plano-tatico';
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

describe('Plano tático — abas e papéis', () => {
  it('mostra as três abas e lê o servidor filtrando pela fazenda', async () => {
    render(<PlanoTaticoPage profile={perfil('admin')} />);
    expect(await screen.findByRole('tab', { name: 'Cronograma de abates' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Entradas' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Sistemas' })).toBeInTheDocument();
    expect(mockSupabase.from).toHaveBeenCalledWith('sistemas_terminacao');
    expect(mockSupabase.from).toHaveBeenCalledWith('entradas_planejadas');
  });

  it('capataz vê cronograma, entradas e sistemas, mas nenhum botão de escrita', async () => {
    render(<PlanoTaticoPage profile={perfil('foreman')} />);
    expect(await screen.findByText('mar/2026')).toBeInTheDocument();

    abrirAba('Entradas');
    expect(await screen.findByText('14/07/2026')).toBeInTheDocument(); // saída de e1
    abrirAba('Sistemas');
    expect(await screen.findByText('Semiconfinamento')).toBeInTheDocument();

    for (const nome of BOTOES_DE_ESCRITA) expect(screen.queryByRole('button', { name: nome })).toBeNull();
    abrirAba('Entradas');
    await screen.findByText('14/07/2026');
    for (const nome of BOTOES_DE_ESCRITA) expect(screen.queryByRole('button', { name: nome })).toBeNull();
    expect(screen.queryByText('Editar o plano exige internet', { exact: false })).toBeNull();
  });

  it.each([['admin'], ['controller']] as const)('%s vê os botões de escrita habilitados', async (papel) => {
    render(<PlanoTaticoPage profile={perfil(papel)} />);
    await screen.findByText('mar/2026');

    abrirAba('Entradas');
    expect(await screen.findByRole('button', { name: /Nova entrada/ })).toBeEnabled();
    expect(screen.getAllByRole('button', { name: 'Editar' })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Marcar realizada' })[0]).toBeEnabled();
    expect(screen.getAllByRole('button', { name: 'Apagar entrada' })[0]).toBeEnabled();

    abrirAba('Sistemas');
    expect(await screen.findByRole('button', { name: /Novo sistema/ })).toBeEnabled();
    expect(screen.getAllByRole('button', { name: 'Desativar sistema' })[0]).toBeEnabled();
  });
});

describe('Plano tático — formulário de entrada', () => {
  it('mostra a saída para abate calculada ao preencher data e dias, e peso/@ com peso e GMD', async () => {
    render(<PlanoTaticoPage profile={perfil('controller')} />);
    await screen.findByText('mar/2026');
    abrirAba('Entradas');
    fireEvent.click(await screen.findByRole('button', { name: /Nova entrada/ }));

    const dialogo = await screen.findByRole('dialog');
    fireEvent.change(within(dialogo).getByLabelText('Data de entrada'), { target: { value: '2026-01-05' } });
    fireEvent.change(within(dialogo).getByLabelText('Dias de terminação'), { target: { value: '100' } });
    expect(within(dialogo).getByTestId('saida-calculada')).toHaveTextContent('15/04/2026');

    fireEvent.change(within(dialogo).getByLabelText('Cabeças'), { target: { value: '10' } });
    fireEvent.change(within(dialogo).getByLabelText('Peso médio de entrada (kg)'), { target: { value: '400' } });
    fireEvent.change(within(dialogo).getByLabelText('GMD esperado (kg/dia)'), { target: { value: '1,2' } });
    // 400 + 1,2 × 100 = 520 kg → 17,3 @/cab → 173 @ em 10 cabeças
    expect(within(dialogo).getByText('520 kg/cab')).toBeInTheDocument();
    expect(within(dialogo).getByText('17,3 @/cab')).toBeInTheDocument();
    expect(within(dialogo).getByText('173 @')).toBeInTheDocument();
  });
});

describe('Plano tático — cronograma', () => {
  it('destaca o mês em que o pico passa da capacidade, com pico × capacidade', async () => {
    const { container } = render(<PlanoTaticoPage profile={perfil('admin')} />);
    expect(await screen.findAllByText(/Confinamento: pico 120 × capacidade 100 cab\./)).toHaveLength(4);

    const destacados = Array.from(container.querySelectorAll('[data-acima-da-capacidade="true"]')).map((el) =>
      el.getAttribute('data-mes'),
    );
    // Abril a julho (a saída é 14/07): 120 > 100 em todos.
    expect(destacados).toEqual(['2026-04', '2026-05', '2026-06', '2026-07']);
    expect(container.querySelector('[data-mes="2026-03"]')).not.toHaveAttribute('data-acima-da-capacidade');
  });

  it('abre o mês por sistema e navega 12 meses', async () => {
    render(<PlanoTaticoPage profile={perfil('admin')} />);
    const maio = await screen.findByRole('button', { name: 'mai/2026: abrir por sistema' });
    fireEvent.click(maio);
    expect(screen.getByRole('button', { name: 'mai/2026: fechar por sistema' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByText('Semiconfinamento').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: 'Avançar 12 meses' }));
    expect(await screen.findByText('mar/2027')).toBeInTheDocument();
    expect(screen.queryByText('mar/2026')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Voltar 12 meses' }));
    expect(await screen.findByText('mar/2026')).toBeInTheDocument();
  });
});

describe('Plano tático — sem internet', () => {
  it('mostra os dados do aparelho e desabilita a escrita com a explicação', async () => {
    await gravarPacote(
      criarPacoteFalso({
        farmId: FAZENDA_A,
        userId: ADMIN_A,
        conjuntos: {
          sistemas_terminacao: SISTEMAS as unknown as Record<string, unknown>[],
          entradas_planejadas: ENTRADAS as unknown as Record<string, unknown>[],
        },
      }),
      { farmId: FAZENDA_A, userId: ADMIN_A },
    );
    definirOnline(false);
    mockSupabase.from.mockImplementation(() => {
      throw new Error('Failed to fetch');
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});

    render(<PlanoTaticoPage profile={perfil('admin')} />);
    expect((await screen.findAllByText(/Confinamento: pico 120 × capacidade 100/)).length).toBeGreaterThan(0);
    expect(screen.getByText(/Editar o plano exige internet/)).toBeInTheDocument();
    expect(screen.getByText(/dados salvos no aparelho/)).toBeInTheDocument();

    abrirAba('Entradas');
    const nova = await screen.findByRole('button', { name: /Nova entrada/ });
    expect(nova).toBeDisabled();
    expect(nova).toHaveAttribute('title', 'Editar o plano exige internet');
    expect(screen.getByText('14/07/2026')).toBeInTheDocument();
    for (const b of screen.getAllByRole('button', { name: 'Editar' })) expect(b).toBeDisabled();

    abrirAba('Sistemas');
    expect(await screen.findByRole('button', { name: /Novo sistema/ })).toBeDisabled();
    for (const b of screen.getAllByRole('button', { name: 'Apagar sistema' })) expect(b).toBeDisabled();
  });
});

describe('Plano tático — erros de escrita', () => {
  it('apagar sistema com entradas (23503) orienta a desativar', async () => {
    servidorResponde(
      { sistemas_terminacao: SISTEMAS, entradas_planejadas: ENTRADAS, retiros: [] },
      { sistemas_terminacao: { data: null, error: { code: '23503', message: 'foreign key violation' } } },
    );
    render(<PlanoTaticoPage profile={perfil('admin')} />);
    await screen.findByText('mar/2026');
    abrirAba('Sistemas');
    fireEvent.click((await screen.findAllByRole('button', { name: 'Apagar sistema' }))[0]);
    const alerta = await screen.findByRole('alertdialog');
    fireEvent.click(within(alerta).getByRole('button', { name: 'Apagar' }));
    expect(await within(alerta).findByRole('alert')).toHaveTextContent('Este sistema já tem entradas: desative em vez de apagar');
  });

  it('update que a RLS barra (0 linhas) vira erro', async () => {
    servidorResponde(
      { sistemas_terminacao: SISTEMAS, entradas_planejadas: ENTRADAS, retiros: [] },
      { entradas_planejadas: { data: [], error: null } },
    );
    render(<PlanoTaticoPage profile={perfil('admin')} />);
    await screen.findByText('mar/2026');
    abrirAba('Entradas');
    fireEvent.click((await screen.findAllByRole('button', { name: 'Cancelar entrada' }))[0]);
    const alerta = await screen.findByRole('alertdialog');
    fireEvent.click(within(alerta).getByRole('button', { name: 'Cancelar entrada' }));
    await waitFor(() =>
      expect(within(alerta).getByRole('alert')).toHaveTextContent('Sem permissão ou o item não existe mais'),
    );
  });
});
