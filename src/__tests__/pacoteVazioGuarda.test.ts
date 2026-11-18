/**
 * Guarda "nunca trocar pacote bom por vazio" (issue #49): gravarPacote recusa
 * o pacote vazio sobre dados recentes e o download converte o erro em falha.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { resetIdbStore, mockSupabase } from './setup';
import { usarBancoLocalDeTeste, criarPacoteFalso, FAZENDA_A, ADMIN_A } from './helpers/bancoLocalDeTeste';
import {
  escopoDe,
  gravarPacote,
  lerMeta,
  lerTabela,
  PacoteSuspeitoError,
  TABELAS_DO_PACOTE,
  TABELAS_OPCIONAIS_DO_PACOTE,
} from '@/lib/bancoLocal';
import { atualizarPacoteDeCampo, _reiniciarPacoteDeCampoParaTeste, MENSAGEM_PACOTE_VAZIO } from '@/lib/pacoteDeCampo';
import { temInternetDeVerdade } from '@/lib/rede';
import { garantirSessaoPronta } from '@/lib/sessaoPronta';
import { mensagemDeFalha } from '@/features/field/lib/statusDoAparelho';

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
const DIA = 24 * 60 * 60 * 1000;

function pacoteTotalmenteVazio() {
  const conjuntos: Record<string, Record<string, unknown>[]> = {};
  for (const t of TABELAS_DO_PACOTE) {
    if (!TABELAS_OPCIONAIS_DO_PACOTE.has(t)) conjuntos[t] = [];
  }
  return criarPacoteFalso({ ...alvo, conjuntos });
}

async function fotografar() {
  const foto: Record<string, unknown[]> = {};
  for (const t of TABELAS_DO_PACOTE) {
    const linhas = (await lerTabela(t, escopo)) as { id: string }[];
    foto[t] = [...linhas].sort((a, b) => a.id.localeCompare(b.id));
  }
  return foto;
}

beforeEach(() => {
  resetIdbStore();
  usarBancoLocalDeTeste();
  _reiniciarPacoteDeCampoParaTeste();
  vi.mocked(temInternetDeVerdade).mockResolvedValue(true);
  vi.mocked(garantirSessaoPronta).mockResolvedValue(true);
  mockSupabase.auth.getSession.mockResolvedValue({ data: { session: { user: { id: ADMIN_A } } }, error: null });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('gravarPacote — guarda contra pacote vazio', () => {
  it('recusa pacote todo vazio sobre meta com contagens > 0, sem tocar em linhas nem meta', async () => {
    await gravarPacote(criarPacoteFalso(alvo), alvo);
    const antes = await fotografar();
    const metaAntes = await lerMeta(escopo);

    await expect(gravarPacote(pacoteTotalmenteVazio(), alvo)).rejects.toBeInstanceOf(PacoteSuspeitoError);

    expect(await fotografar()).toEqual(antes);
    expect(await lerMeta(escopo)).toEqual(metaAntes);
  });

  it('recusa quando lotes e pastos zeram (capataz sem vínculo) mesmo com farms/retiros/profiles vindo', async () => {
    await gravarPacote(criarPacoteFalso(alvo), alvo);
    const antes = await fotografar();

    const semVinculo = criarPacoteFalso({
      ...alvo,
      conjuntos: { lots: [], pastures: [], distribuicoes: [], pastos_disponiveis: [] },
    });
    await expect(gravarPacote(semVinculo, alvo)).rejects.toBeInstanceOf(PacoteSuspeitoError);
    expect(await fotografar()).toEqual(antes);
  });

  it('recusa admin com lotes e pastos zerados (pacote anterior com dados)', async () => {
    await gravarPacote(criarPacoteFalso(alvo), alvo);
    const antes = await fotografar();
    const semCampo = criarPacoteFalso({ ...alvo, conjuntos: { lots: [], pastures: [] } });
    await expect(gravarPacote(semCampo, alvo)).rejects.toBeInstanceOf(PacoteSuspeitoError);
    expect(await fotografar()).toEqual(antes);
  });

  it('capataz que tinha retiros e agora vem sem nenhum (desvinculado) é aceito com lotes/pastos vazios', async () => {
    await gravarPacote(criarPacoteFalso({ ...alvo, role: 'foreman', retiroIds: ['r1'] }), alvo);
    const desvinculado = criarPacoteFalso({
      ...alvo,
      role: 'foreman',
      retiroIds: [],
      conjuntos: { lots: [], pastures: [], distribuicoes: [], pastos_disponiveis: [] },
    });
    await gravarPacote(desvinculado, alvo);
    expect(await lerTabela('lots', escopo)).toEqual([]);
    expect(await lerTabela('pastures', escopo)).toEqual([]);
    expect((await lerMeta(escopo))?.perfil.retiro_ids).toEqual([]);
  });

  it('capataz que continua vinculado e vem com lotes/pastos zerados é recusado', async () => {
    await gravarPacote(criarPacoteFalso({ ...alvo, role: 'foreman', retiroIds: ['r1'] }), alvo);
    const suspeito = criarPacoteFalso({
      ...alvo,
      role: 'foreman',
      retiroIds: ['r1'],
      conjuntos: { lots: [], pastures: [], distribuicoes: [], pastos_disponiveis: [] },
    });
    await expect(gravarPacote(suspeito, alvo)).rejects.toBeInstanceOf(PacoteSuspeitoError);
  });

  it('aceita pacote vazio em aparelho virgem (sem meta)', async () => {
    const meta = await gravarPacote(pacoteTotalmenteVazio(), alvo);
    expect(meta.contagens.lots).toBe(0);
    expect(await lerMeta(escopo)).toBeDefined();
  });

  it('pacote anterior com mais de 30 dias não bloqueia', async () => {
    await gravarPacote(criarPacoteFalso(alvo), alvo, { recebidoEm: Date.now() - 31 * DIA });
    await gravarPacote(pacoteTotalmenteVazio(), alvo);
    expect(await lerTabela('lots', escopo)).toEqual([]);
  });

  it('pacote parcialmente menor é aceito', async () => {
    await gravarPacote(criarPacoteFalso(alvo), alvo);
    const menor = criarPacoteFalso({
      ...alvo,
      conjuntos: { lots: [], mortes: [], distribuicoes: [] },
    });
    await gravarPacote(menor, alvo);
    expect(await lerTabela('lots', escopo)).toEqual([]);
    expect((await lerTabela('pastures', escopo)).length).toBe(3);
  });
});

describe('atualizarPacoteDeCampo — pacote suspeito', () => {
  it('converte o erro em falha com mensagem clara e mantém os dados antigos', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await gravarPacote(criarPacoteFalso(alvo), alvo);
    const antes = await fotografar();
    mockSupabase.rpc.mockReturnValue({
      abortSignal: vi.fn(() => Promise.resolve({ data: pacoteTotalmenteVazio(), error: null })),
    });

    const r = await atualizarPacoteDeCampo(alvo);

    expect(r).toEqual({ ok: false, motivo: 'pacote-suspeito', erro: MENSAGEM_PACOTE_VAZIO });
    expect(mensagemDeFalha('pacote-suspeito')).toBe(MENSAGEM_PACOTE_VAZIO);
    expect(MENSAGEM_PACOTE_VAZIO).toContain('O servidor devolveu um pacote vazio — confira seus vínculos de retiro');
    expect(await fotografar()).toEqual(antes);
  });
});
