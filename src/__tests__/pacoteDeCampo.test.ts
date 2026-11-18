/**
 * Download do pacote de campo: atomicidade, respostas ruins da RPC,
 * concorrência, pré-condições (internet/sessão) e gatilhos automáticos.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { resetIdbStore, mockSupabase } from './setup';
import { espiarListeners, type EspiaDeListeners } from './helpers/listeners';
import { usarBancoLocalDeTeste, criarPacoteFalso, FAZENDA_A, FAZENDA_B, ADMIN_A } from './helpers/bancoLocalDeTeste';
import {
  definirReaplicadorOtimista,
  escopoDe,
  gravarPacote,
  lerMeta,
  lerTabela,
  TABELAS_DO_PACOTE,
  type MetaEscopo,
} from '@/lib/bancoLocal';
import {
  atualizarPacoteDeCampo,
  iniciarAtualizacaoAutomatica,
  pacotePrecisaAtualizar,
  estadoDaAtualizacao,
  _reiniciarPacoteDeCampoParaTeste,
  DEBOUNCE_GATILHOS_MS,
  IDADE_MAXIMA_AO_VOLTAR_MS,
} from '@/lib/pacoteDeCampo';
import { temInternetDeVerdade } from '@/lib/rede';
import { garantirSessaoPronta } from '@/lib/sessaoPronta';

import { garantirEventosReais } from './helpers/eventosReais';
// Listeners reais (independe de o setup.ts ainda stubar os eventos).
garantirEventosReais();

vi.mock('@/lib/rede', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/rede')>()),
  temInternetDeVerdade: vi.fn(),
}));
vi.mock('@/lib/sessaoPronta', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/sessaoPronta')>()),
  garantirSessaoPronta: vi.fn(),
}));

const alvo = { farmId: FAZENDA_A, userId: ADMIN_A };
const escopo = escopoDe(FAZENDA_A, ADMIN_A);

interface RespostaRpc {
  data: unknown;
  error: { message: string; hint?: string } | null;
}

function rpcResponde(resposta: RespostaRpc | Promise<RespostaRpc>) {
  mockSupabase.rpc.mockReturnValue({ abortSignal: vi.fn(() => Promise.resolve(resposta)) });
}

function sessaoDe(userId: string) {
  mockSupabase.auth.getSession.mockResolvedValue({ data: { session: { user: { id: userId } } }, error: null });
}

/** Foto de todas as tabelas do escopo, ordenada por id. */
async function fotografar(esc: string) {
  const foto: Record<string, unknown[]> = {};
  for (const t of TABELAS_DO_PACOTE) {
    const linhas = (await lerTabela(t, esc)) as { id: string }[];
    foto[t] = [...linhas].sort((a, b) => a.id.localeCompare(b.id));
  }
  return foto;
}

/** Deixa promessas, IndexedDB (setImmediate) e microtarefas andarem. */
async function deixarRodar(vezes = 30) {
  for (let i = 0; i < vezes; i++) await new Promise<void>((r) => setImmediate(r));
}

async function esperarAte(cond: () => boolean, vezes = 300) {
  for (let i = 0; i < vezes && !cond(); i++) await new Promise<void>((r) => setImmediate(r));
  expect(cond()).toBe(true);
}

/** Pacote "novo" bem diferente do antigo (lotes e pastos trocados). */
function pacoteNovo(extra: Record<string, Record<string, unknown>[]> = {}) {
  return criarPacoteFalso({
    ...alvo,
    conjuntos: {
      lots: [{ id: 'lote-novo', farm_id: FAZENDA_A, name: 'Lote Novo', pasture_id: null, animal_count: 99, arquivado_em: null }],
      pastures: [{ id: 'pasto-novo', retiro_id: `${FAZENDA_A}:retiro-1`, name: 'Pasto Novo', capacity: 1 }],
      mortes: [],
      ...extra,
    },
  });
}

beforeEach(() => {
  resetIdbStore();
  usarBancoLocalDeTeste();
  _reiniciarPacoteDeCampoParaTeste();
  definirReaplicadorOtimista(null);
  vi.mocked(temInternetDeVerdade).mockResolvedValue(true);
  vi.mocked(garantirSessaoPronta).mockResolvedValue(true);
  sessaoDe(ADMIN_A);
});

afterEach(() => {
  definirReaplicadorOtimista(null);
  vi.useRealTimers();
});

describe('atualizarPacoteDeCampo — sucesso', () => {
  it('chama a RPC com a fazenda, grava o pacote e avisa', async () => {
    rpcResponde({ data: pacoteNovo(), error: null });
    // Listener real: o aviso chega de verdade a quem escuta.
    const avisos: CustomEvent[] = [];
    const ouvinte = (e: Event) => { avisos.push(e as CustomEvent); };
    window.addEventListener('app:pacote-de-campo-atualizado', ouvinte);

    const r = await atualizarPacoteDeCampo(alvo).finally(() =>
      window.removeEventListener('app:pacote-de-campo-atualizado', ouvinte),
    );

    expect(r.ok).toBe(true);
    expect(mockSupabase.rpc).toHaveBeenCalledWith('pacote_de_campo', { p_farm_id: FAZENDA_A });
    expect((await lerTabela('lots', escopo)).map((l) => l.id)).toEqual(['lote-novo']);
    const meta = await lerMeta(escopo);
    expect(meta?.origem).toBe('servidor');
    expect(avisos).toHaveLength(1);
    expect(avisos[0].detail.escopo).toBe(escopo);
    expect(estadoDaAtualizacao(escopo)).toMatchObject({ atualizando: false, ultimoResultado: { ok: true } });
  });
});

describe('atualizarPacoteDeCampo — sem espaço', () => {
  it('QuotaExceededError ao gravar: motivo sem-espaco e dados antigos mantidos', async () => {
    await gravarPacote(criarPacoteFalso(alvo), alvo);
    const antes = await fotografar(escopo);

    definirReaplicadorOtimista(async () => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    });
    rpcResponde({ data: pacoteNovo(), error: null });

    const r = await atualizarPacoteDeCampo(alvo);

    expect(r).toMatchObject({ ok: false, motivo: 'sem-espaco' });
    expect(await fotografar(escopo)).toEqual(antes);
  });
});

describe('atualizarPacoteDeCampo — atomicidade (falha DENTRO da transação)', () => {
  it('reaplicador otimista lançando erro depois de trocar as tabelas: tudo volta ao antigo', async () => {
    await gravarPacote(criarPacoteFalso(alvo), alvo);
    const antes = await fotografar(escopo);
    const metaAntes = await lerMeta(escopo);

    definirReaplicadorOtimista(async (esc, banco) => {
      // Confirma que a troca já aconteceu dentro da transação antes de falhar.
      const lotes = await banco.lots.where('escopo').equals(esc).toArray();
      expect(lotes.map((l) => l.id)).toEqual(['lote-novo']);
      throw new Error('falha no reaplicador');
    });
    rpcResponde({ data: pacoteNovo(), error: null });

    const r = await atualizarPacoteDeCampo(alvo);

    expect(r).toMatchObject({ ok: false, motivo: 'erro', erro: 'falha no reaplicador' });
    expect(await fotografar(escopo)).toEqual(antes);
    expect(await lerMeta(escopo)).toEqual(metaAntes);
  });

  it('linha que quebra o bulkPut da ÚLTIMA tabela: as 15 já trocadas voltam', async () => {
    await gravarPacote(criarPacoteFalso(alvo), alvo);
    const antes = await fotografar(escopo);
    const metaAntes = await lerMeta(escopo);

    // Função não é clonável: o IndexedDB recusa a linha no bulkPut.
    const ultima = TABELAS_DO_PACOTE[TABELAS_DO_PACOTE.length - 1];
    rpcResponde({
      data: pacoteNovo({ [ultima]: [{ id: 'quebra', farm_id: FAZENDA_A, naoClonavel: () => 1 }] }),
      error: null,
    });

    const r = await atualizarPacoteDeCampo(alvo);

    expect(r).toMatchObject({ ok: false, motivo: 'erro' });
    expect(await fotografar(escopo)).toEqual(antes);
    expect(await lerMeta(escopo)).toEqual(metaAntes);
  });
});

describe('atualizarPacoteDeCampo — resposta ruim nunca apaga nada', () => {
  const casos: [string, RespostaRpc, string][] = [
    ['RPC com erro', { data: null, error: { message: 'timeout' } }, 'erro'],
    ['data null', { data: null, error: null }, 'erro'],
    ['data {}', { data: {}, error: null }, 'erro'],
    ['pacote de outra fazenda', { data: criarPacoteFalso({ farmId: FAZENDA_B, userId: ADMIN_A }), error: null }, 'erro'],
    ['pacote de outro usuário', { data: criarPacoteFalso({ farmId: FAZENDA_A, userId: 'outro' }), error: null }, 'erro'],
    ['NAO_AUTENTICADO', { data: null, error: { message: 'sem sessão', hint: 'NAO_AUTENTICADO' } }, 'sem-sessao'],
    ['PERMISSAO_NEGADA', { data: null, error: { message: 'negado', hint: 'PERMISSAO_NEGADA' } }, 'erro'],
  ];

  it.each(casos)('%s', async (_nome, resposta, motivo) => {
    await gravarPacote(criarPacoteFalso(alvo), alvo);
    const antes = await fotografar(escopo);
    const metaAntes = await lerMeta(escopo);
    rpcResponde(resposta);

    const r = await atualizarPacoteDeCampo(alvo);

    expect(r).toMatchObject({ ok: false, motivo });
    expect(await fotografar(escopo)).toEqual(antes);
    expect(await lerMeta(escopo)).toEqual(metaAntes);
  });
});

describe('atualizarPacoteDeCampo — concorrência e pré-condições', () => {
  it('chamadas simultâneas fazem UMA RPC e recebem a mesma promessa', async () => {
    let liberar!: (r: RespostaRpc) => void;
    rpcResponde(new Promise<RespostaRpc>((r) => (liberar = r)));

    const p1 = atualizarPacoteDeCampo(alvo);
    const p2 = atualizarPacoteDeCampo(alvo);
    const p3 = atualizarPacoteDeCampo(alvo);
    expect(p2).toBe(p1);
    expect(p3).toBe(p1);
    await deixarRodar();
    expect(estadoDaAtualizacao(escopo).atualizando).toBe(true);

    liberar({ data: pacoteNovo(), error: null });
    const [r1, r2] = await Promise.all([p1, p2, p3]);
    expect(r1.ok).toBe(true);
    expect(r2).toBe(r1);
    expect(mockSupabase.rpc).toHaveBeenCalledTimes(1);
  });

  it('forcar com uma em andamento roda outra DEPOIS (nunca em paralelo)', async () => {
    let liberar!: (r: RespostaRpc) => void;
    rpcResponde(new Promise<RespostaRpc>((r) => (liberar = r)));
    const p1 = atualizarPacoteDeCampo(alvo);
    const p2 = atualizarPacoteDeCampo(alvo, { forcar: true });
    const p3 = atualizarPacoteDeCampo(alvo, { forcar: true });
    expect(p3).toBe(p2);
    await deixarRodar();
    expect(mockSupabase.rpc).toHaveBeenCalledTimes(1);

    rpcResponde({ data: pacoteNovo(), error: null });
    liberar({ data: pacoteNovo(), error: null });
    await Promise.all([p1, p2]);
    expect(mockSupabase.rpc).toHaveBeenCalledTimes(2);
  });

  it('sem internet: não chama a RPC', async () => {
    vi.mocked(temInternetDeVerdade).mockResolvedValue(false);
    const r = await atualizarPacoteDeCampo(alvo);
    expect(r).toEqual({ ok: false, motivo: 'sem-internet' });
    expect(mockSupabase.rpc).not.toHaveBeenCalled();
  });

  it('sem sessão pronta: não chama a RPC', async () => {
    vi.mocked(garantirSessaoPronta).mockResolvedValue(false);
    const r = await atualizarPacoteDeCampo(alvo);
    expect(r).toEqual({ ok: false, motivo: 'sem-sessao' });
    expect(mockSupabase.rpc).not.toHaveBeenCalled();
  });

  it('sessão de OUTRO usuário: não chama a RPC', async () => {
    sessaoDe('outro-usuario');
    const r = await atualizarPacoteDeCampo(alvo);
    expect(r).toEqual({ ok: false, motivo: 'sem-sessao' });
    expect(mockSupabase.rpc).not.toHaveBeenCalled();
  });

  it('nunca rejeita, mesmo com o ping lançando erro', async () => {
    vi.mocked(temInternetDeVerdade).mockRejectedValue(new Error('boom'));
    await expect(atualizarPacoteDeCampo(alvo)).resolves.toMatchObject({ ok: false, motivo: 'erro' });
  });
});

describe('pacotePrecisaAtualizar', () => {
  const base = { ultimoPacoteEm: 1_000_000 } as MetaEscopo;
  it('sem pacote → sim', () => expect(pacotePrecisaAtualizar(undefined)).toBe(true));
  it('menos de 1 h → não', () => expect(pacotePrecisaAtualizar(base, 1_000_000 + 59 * 60_000)).toBe(false));
  it('mais de 1 h → sim', () =>
    expect(pacotePrecisaAtualizar(base, 1_000_000 + IDADE_MAXIMA_AO_VOLTAR_MS + 1)).toBe(true));
  it('veio do cache antigo → sim', () =>
    expect(pacotePrecisaAtualizar({ ...base, origem: 'cache-antigo' }, 1_000_000)).toBe(true));
});

describe('iniciarAtualizacaoAutomatica — gatilhos', () => {
  const INICIO = new Date('2026-11-17T08:00:00Z').getTime();

  /** Dispara o evento DE VERDADE na window (o listener registrado reage). */
  function dispararNaWindow(evento: string): () => void {
    return () => { window.dispatchEvent(new Event(evento)); };
  }

  function ficarVisivel() {
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }

  async function iniciarEEsperarPrimeiroDownload() {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    vi.setSystemTime(INICIO);
    rpcResponde({ data: pacoteNovo(), error: null });
    const parar = iniciarAtualizacaoAutomatica(alvo);
    await esperarAte(() => mockSupabase.rpc.mock.calls.length === 1);
    await esperarAte(() => estadoDaAtualizacao(escopo).ultimoResultado?.ok === true);
    return parar;
  }

  it('baixa logo ao iniciar (login / abertura do app)', async () => {
    const parar = await iniciarEEsperarPrimeiroDownload();
    expect((await lerMeta(escopo))?.ultimoPacoteEm).toBe(INICIO);
    parar();
  });

  it('online: baixa depois do debounce, uma vez só para vários eventos', async () => {
    const parar = await iniciarEEsperarPrimeiroDownload();
    const online = dispararNaWindow('online');
    online();
    online();
    await vi.advanceTimersByTimeAsync(DEBOUNCE_GATILHOS_MS - 100);
    online(); // reinicia o debounce
    await vi.advanceTimersByTimeAsync(DEBOUNCE_GATILHOS_MS - 100);
    await deixarRodar();
    expect(mockSupabase.rpc).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(200);
    await esperarAte(() => mockSupabase.rpc.mock.calls.length === 2);
    await deixarRodar();
    expect(mockSupabase.rpc).toHaveBeenCalledTimes(2);
    parar();
  });

  it('app:data-synced: baixa de novo', async () => {
    const parar = await iniciarEEsperarPrimeiroDownload();
    dispararNaWindow('app:data-synced')();
    await vi.advanceTimersByTimeAsync(DEBOUNCE_GATILHOS_MS);
    await esperarAte(() => mockSupabase.rpc.mock.calls.length === 2);
    parar();
  });

  it('visibilitychange com pacote de MAIS de 1 h: baixa', async () => {
    const parar = await iniciarEEsperarPrimeiroDownload();
    vi.setSystemTime(INICIO + IDADE_MAXIMA_AO_VOLTAR_MS + 60_000);
    ficarVisivel();
    await vi.advanceTimersByTimeAsync(DEBOUNCE_GATILHOS_MS);
    await esperarAte(() => mockSupabase.rpc.mock.calls.length === 2);
    parar();
  });

  it('visibilitychange com pacote de MENOS de 1 h: não baixa', async () => {
    const parar = await iniciarEEsperarPrimeiroDownload();
    vi.setSystemTime(INICIO + 30 * 60_000);
    ficarVisivel();
    await vi.advanceTimersByTimeAsync(DEBOUNCE_GATILHOS_MS * 2);
    await deixarRodar(100);
    expect(mockSupabase.rpc).toHaveBeenCalledTimes(1);
    parar();
  });

  it('app:sessao-pronta: só baixa se o pacote precisar (evita laço com o próprio download)', async () => {
    const parar = await iniciarEEsperarPrimeiroDownload();
    const sessaoPronta = dispararNaWindow('app:sessao-pronta');

    sessaoPronta();
    await vi.advanceTimersByTimeAsync(DEBOUNCE_GATILHOS_MS);
    await deixarRodar(100);
    expect(mockSupabase.rpc).toHaveBeenCalledTimes(1);

    vi.setSystemTime(INICIO + IDADE_MAXIMA_AO_VOLTAR_MS + 60_000);
    sessaoPronta();
    await vi.advanceTimersByTimeAsync(DEBOUNCE_GATILHOS_MS);
    await esperarAte(() => mockSupabase.rpc.mock.calls.length === 2);
    parar();
  });

  it('depois de parar, nenhum gatilho baixa', async () => {
    const parar = await iniciarEEsperarPrimeiroDownload();
    const online = dispararNaWindow('online');
    parar();
    online();
    vi.setSystemTime(INICIO + 2 * IDADE_MAXIMA_AO_VOLTAR_MS);
    ficarVisivel();
    await vi.advanceTimersByTimeAsync(DEBOUNCE_GATILHOS_MS * 2);
    await deixarRodar(100);
    expect(mockSupabase.rpc).toHaveBeenCalledTimes(1);
  });

  it('visibilitychange para "hidden" não baixa, mesmo com o pacote velho', async () => {
    const parar = await iniciarEEsperarPrimeiroDownload();
    vi.setSystemTime(INICIO + 2 * IDADE_MAXIMA_AO_VOLTAR_MS);
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(DEBOUNCE_GATILHOS_MS * 2);
    await deixarRodar(100);
    expect(mockSupabase.rpc).toHaveBeenCalledTimes(1);
    ficarVisivel(); // volta a ficar visível: aí sim baixa (retoma)
    await vi.advanceTimersByTimeAsync(DEBOUNCE_GATILHOS_MS);
    await esperarAte(() => mockSupabase.rpc.mock.calls.length === 2);
    parar();
  });

  describe('cleanup dos listeners', () => {
    let espia: EspiaDeListeners;
    beforeEach(() => { espia = espiarListeners(); });
    afterEach(() => { espia.limpar(); });

    it('registra online, app:data-synced, app:sessao-pronta e visibilitychange; parar() remove todos', async () => {
      const parar = await iniciarEEsperarPrimeiroDownload();
      expect([...espia.pendentes()].sort()).toEqual([
        'document:visibilitychange',
        'window:app:data-synced',
        'window:app:sessao-pronta',
        'window:online',
      ]);
      parar();
      // Falha se algum removeEventListener sumir ou usar outra referência.
      expect(espia.pendentes()).toEqual([]);
    });

    it('dois ciclos iniciar/parar não acumulam listeners (sem registro em dobro)', async () => {
      const parar1 = await iniciarEEsperarPrimeiroDownload();
      parar1();
      const parar2 = await iniciarEEsperarPrimeiroDownload();
      expect(espia.pendentes()).toHaveLength(4);
      parar2();
      expect(espia.pendentes()).toEqual([]);
    });
  });
});
