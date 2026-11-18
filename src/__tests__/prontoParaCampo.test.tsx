/**
 * Tela "Pronto para o campo" e o card resumido da home:
 * - status geral (sem pacote, pacote velho, pronto);
 * - data e contagens do último pacote gravado no banco local;
 * - botão "Preparar para o campo" chamando `atualizar({ forcar: true })` e
 *   cada mensagem de falha;
 * - pendências de envio (`definirContadorDePendencias`);
 * - app instalado e armazenamento persistente com as APIs do navegador falsas.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, configure } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { usarBancoLocalDeTeste, criarPacoteFalso, FAZENDA_A, ADMIN_A } from './helpers/bancoLocalDeTeste';

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
  }),
}));

const atualizar = vi.fn();
const estadoDoHook = { atualizando: false };

vi.mock('@/hooks/usePacoteDeCampo', () => ({
  usePacoteDeCampo: vi.fn(() => ({
    escopo: null,
    meta: undefined,
    carregandoMeta: false,
    atualizando: estadoDoHook.atualizando,
    ultimoResultado: null,
    atualizar,
  })),
}));

import { toast } from 'sonner';
import { definirContadorDePendencias, gravarPacote, TABELAS_DO_PACOTE, TABELAS_OPCIONAIS_DO_PACOTE, type MetaEscopo } from '@/lib/bancoLocal';
import { ProntoParaCampoPage } from '@/features/field/components/ProntoParaCampoPage';
import { CardProntoParaCampo } from '@/features/field/components/CardProntoParaCampo';
import {
  appEstaInstalado,
  avaliarStatusDoCampo,
  CONJUNTOS_DO_CAMPO,
  bytesParaMb,
  lerEstimativa,
  lerPersistencia,
  mensagemDeFalha,
  montarContagens,
  pedirPersistencia,
} from '@/features/field/lib/statusDoAparelho';

// IndexedDB falso + useLiveQuery podem passar de 1 s no primeiro teste (abrir o banco) com a máquina carregada.
configure({ asyncUtilTimeout: 15_000 });
vi.setConfig({ testTimeout: 30_000 });

const profile = { id: ADMIN_A, farm_id: FAZENDA_A };
const MB = 1024 * 1024;

// ─── APIs do navegador falsas ───────────────────────────────────────────────

function definirInstalado(instalado: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn((consulta: string) => ({
      matches: instalado && consulta === '(display-mode: standalone)',
      media: consulta,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
}

function definirArmazenamento(valor: unknown) {
  Object.defineProperty(navigator, 'storage', { configurable: true, value: valor });
}

function armazenamentoFalso(opcoes: { persistido: boolean; usoMb?: number; cotaMb?: number }) {
  let persistido = opcoes.persistido;
  return {
    persisted: vi.fn(async () => persistido),
    persist: vi.fn(async () => {
      persistido = true;
      return true;
    }),
    estimate: vi.fn(async () => ({ usage: (opcoes.usoMb ?? 12) * MB, quota: (opcoes.cotaMb ?? 2048) * MB })),
  };
}

const INSUMO = { id: 'insumo-1', farm_id: FAZENDA_A, name: 'Milho', stock_kg: 100 };
const FORMULA = { id: 'formula-1', farm_id: FAZENDA_A, supplement_id: 'sup-1', ingredient_id: 'insumo-1', percentage: 100 };
/** Conjuntos de fabricação mínimos para o admin do pacote falso ficar "completo". */
const FABRICACAO = { supplement_ingredients: [INSUMO], supplement_formulas: [FORMULA] };

async function gravarPacoteDeTeste(conjuntos: Record<string, Record<string, unknown>[]> = FABRICACAO): Promise<MetaEscopo> {
  return gravarPacote(criarPacoteFalso({ farmId: FAZENDA_A, userId: ADMIN_A, conjuntos }), {
    farmId: FAZENDA_A,
    userId: ADMIN_A,
  });
}

function renderPagina() {
  return render(
    <MemoryRouter>
      <ProntoParaCampoPage profile={profile} />
    </MemoryRouter>,
  );
}

/** Texto quebrado em vários elementos (ex.: `<span>3</span> registros…`). */
function textoDoParagrafo(texto: string) {
  return (_: string, el: Element | null) => el?.tagName === 'P' && el.textContent === texto;
}

beforeEach(() => {
  usarBancoLocalDeTeste();
  definirContadorDePendencias(null);
  atualizar.mockReset();
  estadoDoHook.atualizando = false;
  vi.mocked(toast.success).mockClear();
  vi.mocked(toast.warning).mockClear();
  definirInstalado(false);
  definirArmazenamento(armazenamentoFalso({ persistido: true }));
});

afterEach(() => {
  definirContadorDePendencias(null);
});

// ─── Tela ───────────────────────────────────────────────────────────────────

describe('ProntoParaCampoPage', () => {
  it('sem pacote no aparelho mostra que não está pronto', async () => {
    renderPagina();
    expect(await screen.findByRole('heading', { name: 'Ainda não está pronto' })).toBeInTheDocument();
    expect(screen.getByText('Este aparelho ainda não tem dados do campo')).toBeInTheDocument();
    expect(screen.getByText('Baixar os dados do campo neste aparelho.')).toBeInTheDocument();
    expect(screen.getByText('Instalar o app na tela inicial do celular.')).toBeInTheDocument();
  });

  it('pacote gravado sem nenhuma linha: não está pronto e diz que o aparelho não tem dados', async () => {
    definirInstalado(true);
    const vazios: Record<string, Record<string, unknown>[]> = {};
    for (const t of TABELAS_DO_PACOTE) if (!TABELAS_OPCIONAIS_DO_PACOTE.has(t)) vazios[t] = [];
    await gravarPacoteDeTeste(vazios);
    renderPagina();
    expect(await screen.findByRole('heading', { name: 'Ainda não está pronto' })).toBeInTheDocument();
    expect(screen.getByText('Este aparelho ainda não tem dados do campo')).toBeInTheDocument();
  });

  it('com pacote gravado e app instalado mostra pronto, data e contagens', async () => {
    definirInstalado(true);
    const meta = await gravarPacoteDeTeste();
    renderPagina();

    expect(await screen.findByRole('heading', { name: 'Pronto para o campo' })).toBeInTheDocument();
    expect(screen.getByText(new Date(meta.ultimoPacoteEm).toLocaleString('pt-BR'))).toBeInTheDocument();
    expect(screen.getByText('Dados atualizados agora')).toBeInTheDocument();

    expect(screen.getByText('Lotes')).toBeInTheDocument();
    expect(screen.getByTestId('contagem-lots')).toHaveTextContent('3');
    expect(screen.getByTestId('contagem-pastures')).toHaveTextContent('3');
    expect(screen.getByTestId('contagem-retiros')).toHaveTextContent('2');
    expect(screen.getByTestId('contagem-supplements')).toHaveTextContent('1');
    expect(screen.getByTestId('contagem-breeds')).toHaveTextContent('2');
    expect(screen.getByText('Mortes (365 dias)')).toBeInTheDocument();
    expect(screen.getByTestId('contagem-transferencias')).toHaveTextContent('1');
    // Opcionais zerados ficam escondidos; os com linhas aparecem.
    expect(screen.queryByText('Avaliações de pasto')).not.toBeInTheDocument();
    expect(screen.getByTestId('contagem-pastos_disponiveis')).toHaveTextContent('2');
    expect(screen.getByTestId('contagem-supplement_ingredients')).toHaveTextContent('1');
    expect(screen.getByTestId('contagem-supplement_formulas')).toHaveTextContent('1');
    expect(screen.getByText('App instalado')).toBeInTheDocument();
  });

  it('pacote sem insumos/fórmulas (servidor antigo) mostra "faltando" e não fica pronto', async () => {
    definirInstalado(true);
    await gravarPacoteDeTeste({});
    renderPagina();

    expect(await screen.findByRole('heading', { name: 'Ainda não está pronto' })).toBeInTheDocument();
    expect(screen.getByTestId('contagem-supplement_ingredients')).toHaveTextContent('faltando');
    expect(screen.getByTestId('contagem-supplement_formulas')).toHaveTextContent('faltando');
    expect(screen.getByText(/Peça atualização do servidor/i)).toBeInTheDocument();
  });

  it('pacote com lotes vazios lista o que falta', async () => {
    definirInstalado(true);
    await gravarPacoteDeTeste({ ...FABRICACAO, lots: [] });
    renderPagina();
    expect(await screen.findByRole('heading', { name: 'Ainda não está pronto' })).toBeInTheDocument();
    expect(screen.getByText(/Cadastre ou vincule lotes/)).toBeInTheDocument();
  });

  it('download ok mas pacote incompleto não mostra toast de sucesso', async () => {
    definirInstalado(true);
    const meta = await gravarPacoteDeTeste({ ...FABRICACAO, lots: [] });
    atualizar.mockResolvedValue({ ok: true, meta });
    renderPagina();

    fireEvent.click(await screen.findByRole('button', { name: /Preparar para o campo/ }));

    expect(await screen.findByText(/ainda falta algo para sair/)).toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.warning).toHaveBeenCalled();
  });

  it('com pacote mas sem o app instalado ainda não está pronto', async () => {
    await gravarPacoteDeTeste();
    renderPagina();
    expect(await screen.findByRole('heading', { name: 'Ainda não está pronto' })).toBeInTheDocument();
    expect(screen.getByText('Instalar o app na tela inicial do celular.')).toBeInTheDocument();
    expect(screen.queryByText('Baixar os dados do campo neste aparelho.')).not.toBeInTheDocument();
    expect(screen.getByText(/Instalar app/)).toBeInTheDocument();
  });

  it('o botão chama atualizar({ forcar: true }), pede persistência e avisa o sucesso', async () => {
    const armazenamento = armazenamentoFalso({ persistido: false });
    definirArmazenamento(armazenamento);
    const meta = await gravarPacoteDeTeste();
    atualizar.mockResolvedValue({ ok: true, meta });
    definirInstalado(true);
    renderPagina();

    fireEvent.click(await screen.findByRole('button', { name: /Preparar para o campo/ }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Pronto! Dados salvos no aparelho.'));
    expect(atualizar).toHaveBeenCalledWith({ forcar: true });
    expect(armazenamento.persist).toHaveBeenCalled();
    expect(await screen.findByText('Dados protegidos no aparelho')).toBeInTheDocument();
  });

  it.each([
    ['sem-internet', 'Sem internet. Conecte-se ao Wi-Fi da sede e tente de novo.'],
    ['sem-sessao', 'Sua sessão expirou. Entre de novo com internet.'],
    ['erro', 'Não foi possível baixar os dados. Os dados que já estavam no aparelho foram mantidos.'],
  ] as const)('mostra a mensagem de falha "%s"', async (motivo, mensagem) => {
    atualizar.mockResolvedValue({ ok: false, motivo, erro: 'detalhe' });
    renderPagina();

    fireEvent.click(await screen.findByRole('button', { name: /Preparar para o campo/ }));

    const aviso = await screen.findByText(mensagem);
    expect(aviso).toHaveAttribute('aria-live', 'polite');
    expect(aviso).toHaveClass('text-destructive');
    expect(atualizar).toHaveBeenCalledWith({ forcar: true });
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('sem-espaco: mostra a mensagem própria e a ação (enviar pendências, liberar espaço)', async () => {
    atualizar.mockResolvedValue({ ok: false, motivo: 'sem-espaco', erro: 'QuotaExceededError' });
    renderPagina();

    fireEvent.click(await screen.findByRole('button', { name: /Preparar para o campo/ }));

    expect(await screen.findByText(mensagemDeFalha('sem-espaco'))).toHaveClass('text-destructive');
    expect(mensagemDeFalha('sem-espaco')).toMatch(/sem espaço/);
    expect(screen.getByText(/apague fotos, vídeos e apps/)).toBeInTheDocument();
  });

  it('enquanto baixa mostra o aviso e desabilita o botão', async () => {
    estadoDoHook.atualizando = true;
    renderPagina();
    const botao = await screen.findByRole('button', { name: /Preparar para o campo/ });
    expect(botao).toBeDisabled();
    expect(screen.getByText('Baixando dados do campo…')).toHaveAttribute('aria-live', 'polite');
  });

  it('mostra as pendências de envio do contador registrado', async () => {
    definirContadorDePendencias(async () => ({ aguardando: 3, comProblema: 1 }));
    renderPagina();
    expect(await screen.findByText(textoDoParagrafo('3 registros aguardando envio'))).toBeInTheDocument();
    expect(screen.getByText(textoDoParagrafo('1 com problema'))).toHaveClass('text-destructive');
  });

  it('sem pendências mostra zero', async () => {
    renderPagina();
    expect(await screen.findByText(textoDoParagrafo('0 registros aguardando envio'))).toBeInTheDocument();
    expect(screen.getByText(textoDoParagrafo('0 com problema'))).toBeInTheDocument();
  });

  it('lê a instalação pelo navigator.standalone (iPhone)', async () => {
    Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: undefined });
    Object.defineProperty(navigator, 'standalone', { configurable: true, value: true });
    try {
      renderPagina();
      expect(await screen.findByText('App instalado')).toBeInTheDocument();
    } finally {
      Object.defineProperty(navigator, 'standalone', { configurable: true, value: undefined });
    }
  });

  it('dados não protegidos: mostra uso/cota e o botão protege', async () => {
    const armazenamento = armazenamentoFalso({ persistido: false, usoMb: 12.5, cotaMb: 2048 });
    definirArmazenamento(armazenamento);
    renderPagina();

    expect(await screen.findByText(/Dados não protegidos/)).toBeInTheDocument();
    expect(await screen.findByText(/Usando 12,5 MB de 2\.048 MB/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Proteger dados no aparelho/ }));
    expect(await screen.findByText('Dados protegidos no aparelho')).toBeInTheDocument();
    expect(armazenamento.persist).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: /Proteger dados no aparelho/ })).not.toBeInTheDocument();
  });

  it('sem a API de armazenamento avisa que o navegador não informa', async () => {
    definirArmazenamento(undefined);
    renderPagina();
    expect(await screen.findByText('Este navegador não informa se os dados estão protegidos.')).toBeInTheDocument();
    expect(screen.getByText('Espaço usado: não informado por este navegador.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Proteger dados no aparelho/ })).not.toBeInTheDocument();
  });
});

// ─── Card da home ───────────────────────────────────────────────────────────

describe('CardProntoParaCampo', () => {
  it('sem pacote: não está pronto e leva para a tela de detalhes', async () => {
    render(
      <MemoryRouter>
        <CardProntoParaCampo profile={profile} />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { name: 'Ainda não está pronto' })).toBeInTheDocument();
    expect(screen.getByText('Este aparelho ainda não tem dados do campo')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ver detalhes/ })).toHaveAttribute('href', '/pronto-para-o-campo');
  });

  it('com pacote e app instalado: pronto e idade dos dados', async () => {
    definirInstalado(true);
    await gravarPacoteDeTeste();
    render(
      <MemoryRouter>
        <CardProntoParaCampo profile={profile} />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { name: 'Pronto para o campo' })).toBeInTheDocument();
    expect(screen.getByText('Dados atualizados agora')).toBeInTheDocument();
  });
});

// ─── Lógica sem UI ──────────────────────────────────────────────────────────

describe('statusDoAparelho', () => {
  const COMPLETO = { lots: 3, pastures: 5, supplement_ingredients: 4, supplement_formulas: 2 };
  const agoraT = Date.UTC(2026, 10, 17, 12);
  const h = 60 * 60 * 1000;
  const metaBase = (ultimoPacoteEm: number): MetaEscopo => ({
    escopo: `${FAZENDA_A}:${ADMIN_A}`,
    farmId: FAZENDA_A,
    userId: ADMIN_A,
    ultimoPacoteEm,
    geradoNoServidorEm: new Date(ultimoPacoteEm).toISOString(),
    versaoPacote: 1,
    perfil: { id: ADMIN_A, farm_id: FAZENDA_A, role: 'admin', full_name: null, retiro_ids: [] },
    contagens: { ...COMPLETO },
    janelas: {},
  });
  const comContagens = (ms: number, contagens: MetaEscopo['contagens'], role: MetaEscopo['perfil']['role'] = 'admin'): MetaEscopo => ({
    ...metaBase(ms),
    perfil: { id: ADMIN_A, farm_id: FAZENDA_A, role, full_name: null, retiro_ids: [] },
    contagens,
  });

  it('pronto só com pacote de menos de 24 h e app instalado', () => {
    const agora = Date.UTC(2026, 10, 17, 12);
    const hora = 60 * 60 * 1000;
    expect(avaliarStatusDoCampo({ meta: metaBase(agora - 2 * hora), instalado: true, agora })).toMatchObject({
      pronto: true,
      falta: [],
    });
    const velho = avaliarStatusDoCampo({ meta: metaBase(agora - 25 * hora), instalado: true, agora });
    expect(velho.pronto).toBe(false);
    expect(velho.falta).toEqual(['Os dados têm mais de 24 horas. Baixe de novo antes de sair.']);
    expect(avaliarStatusDoCampo({ meta: undefined, instalado: false, agora }).falta).toHaveLength(2);
  });

  it('pacote fresco com lotes vazios nunca fica pronto', () => {
    const r = avaliarStatusDoCampo({ meta: comContagens(agoraT - h, { ...COMPLETO, lots: 0 }), instalado: true, agora: agoraT });
    expect(r.pronto).toBe(false);
    expect(r.falta.join(' ')).toMatch(/lotes/);
  });

  it('pacote fresco sem pastos nunca fica pronto', () => {
    const r = avaliarStatusDoCampo({ meta: comContagens(agoraT - h, { ...COMPLETO, pastures: 0 }), instalado: true, agora: agoraT });
    expect(r.pronto).toBe(false);
    expect(r.falta.join(' ')).toMatch(/pastos/);
  });

  it('pacote fresco completo e app instalado fica pronto', () => {
    expect(avaliarStatusDoCampo({ meta: comContagens(agoraT - h, COMPLETO), instalado: true, agora: agoraT }).pronto).toBe(true);
  });

  it('fabricante: conjunto ausente pede atualização do servidor, vazio pede cadastro', () => {
    const ausente = avaliarStatusDoCampo({
      meta: comContagens(agoraT - h, { lots: 3, pastures: 5 }),
      instalado: true,
      agora: agoraT,
    });
    expect(ausente.pronto).toBe(false);
    expect(ausente.falta.join(' ')).toMatch(/atualização do servidor/);
    const vazio = avaliarStatusDoCampo({
      meta: comContagens(agoraT - h, { ...COMPLETO, supplement_ingredients: 0, supplement_formulas: 0 }),
      instalado: true,
      agora: agoraT,
    });
    expect(vazio.pronto).toBe(false);
    expect(vazio.falta.join(' ')).toMatch(/Cadastre insumos/);
    expect(vazio.falta.join(' ')).toMatch(/Cadastre fórmulas/);
    expect(vazio.falta.join(' ')).not.toMatch(/servidor/);
  });

  it('devolve motivos tipados, na mesma ordem do texto', () => {
    const r = avaliarStatusDoCampo({ meta: undefined, instalado: false, agora: agoraT });
    expect(r.motivos).toEqual(['sem-pacote', 'app-nao-instalado']);
    expect(r.motivos).toHaveLength(r.falta.length);
    const so = avaliarStatusDoCampo({ meta: comContagens(agoraT - h, { ...COMPLETO, lots: 0, pastures: 0 }), instalado: false, agora: agoraT });
    expect(so.motivos).toEqual(['sem-lotes', 'sem-pastos', 'app-nao-instalado']);
  });

  it('fazenda/capataz sem lotes e pastos é orientado a pedir, não a cadastrar', () => {
    for (const role of ['foreman', 'cowboy'] as const) {
      const meta = comContagens(agoraT - h, { ...COMPLETO, lots: 0, pastures: 0 }, role);
      const r = avaliarStatusDoCampo({ meta, instalado: true, agora: agoraT });
      expect(r.motivos).toEqual(['sem-lotes', 'sem-pastos']);
      expect(r.falta.join(' ')).not.toMatch(/Cadastre/);
      expect(r.falta.join(' ')).toMatch(/Peça a um administrador/);
    }
    const insumos = avaliarStatusDoCampo({
      meta: comContagens(agoraT - h, { lots: 1, pastures: 1, supplement_ingredients: 0, supplement_formulas: 0 }, 'foreman'),
      instalado: true,
      agora: agoraT,
    });
    expect(insumos.motivos).toEqual(['sem-insumos', 'sem-formulas']);
    expect(insumos.falta.join(' ')).not.toMatch(/Cadastre/);
    const admin = avaliarStatusDoCampo({ meta: comContagens(agoraT - h, { ...COMPLETO, lots: 0 }, 'admin'), instalado: true, agora: agoraT });
    expect(admin.falta.join(' ')).toMatch(/Cadastre ou vincule lotes/);
  });

  it('o papel informado vale mais que o do pacote', () => {
    const meta = comContagens(agoraT - h, { lots: 3, pastures: 5 }, 'cowboy');
    expect(avaliarStatusDoCampo({ meta, instalado: true, agora: agoraT }).pronto).toBe(true);
    expect(avaliarStatusDoCampo({ meta, instalado: true, agora: agoraT, papel: 'foreman' }).pronto).toBe(false);
  });

  it('perfil que não fabrica fica pronto sem estoque', () => {
    for (const role of ['cowboy', 'supplementer', 'viewer'] as const) {
      const meta = comContagens(agoraT - h, { lots: 3, pastures: 5 }, role);
      expect(avaliarStatusDoCampo({ meta, instalado: true, agora: agoraT }).pronto).toBe(true);
    }
  });

  it('CONJUNTOS_DO_CAMPO inclui insumos e fórmulas; ausente vira "faltando" (null), vazio vira 0', () => {
    expect(CONJUNTOS_DO_CAMPO.map((c) => c.tabela)).toEqual(
      expect.arrayContaining(['supplement_ingredients', 'supplement_formulas']),
    );
    const ausente = montarContagens({ lots: 1 });
    expect(ausente.find((c) => c.tabela === 'supplement_ingredients')?.quantidade).toBeNull();
    const vazio = montarContagens({ lots: 1, supplement_ingredients: 0, supplement_formulas: 7 });
    expect(vazio.find((c) => c.tabela === 'supplement_ingredients')?.quantidade).toBe(0);
    expect(vazio.find((c) => c.tabela === 'supplement_formulas')?.quantidade).toBe(7);
  });

  it('appEstaInstalado trata matchMedia e navigator.standalone ausentes', () => {
    expect(appEstaInstalado({})).toBe(false);
    expect(appEstaInstalado({ matchMedia: () => ({ matches: true }) })).toBe(true);
    expect(appEstaInstalado({ navigator: { standalone: true } })).toBe(true);
    expect(
      appEstaInstalado({
        matchMedia: () => {
          throw new Error('sem suporte');
        },
      }),
    ).toBe(false);
  });

  it('APIs de armazenamento ausentes devolvem null', async () => {
    expect(await lerPersistencia({})).toBeNull();
    expect(await pedirPersistencia({})).toBeNull();
    expect(await lerEstimativa({})).toBeNull();
    expect(await lerEstimativa({ estimate: async () => ({}) })).toBeNull();
    expect(await lerEstimativa({ estimate: async () => ({ usage: 5 * MB, quota: 100 * MB }) })).toEqual({
      usoMb: 5,
      cotaMb: 100,
    });
    expect(bytesParaMb(1.25 * MB)).toBe(1.3);
  });

  it('montarContagens esconde só os opcionais zerados', () => {
    const rotulos = montarContagens({ lots: 2 }).map((c) => c.rotulo);
    expect(rotulos).toContain('Lotes');
    expect(rotulos).toContain('Nascimentos (365 dias)');
    expect(rotulos).not.toContain('Confinamento');
    expect(montarContagens({ confinement_data: 4 }).find((c) => c.tabela === 'confinement_data')?.quantidade).toBe(4);
  });

  it('mensagens de falha em pt-BR', () => {
    expect(mensagemDeFalha('sem-internet')).toMatch(/Wi-Fi da sede/);
    expect(mensagemDeFalha('em-andamento')).toMatch(/Aguarde/);
  });
});
