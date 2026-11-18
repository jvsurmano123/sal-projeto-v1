/**
 * Isolamento do banco local: dois usuários e duas fazendas no mesmo aparelho.
 * O pacote de um nunca apaga nem aparece no escopo do outro.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { resetIdbStore, mockSupabase } from './setup';
import {
  usarBancoLocalDeTeste,
  criarPacoteFalso,
  FAZENDA_A,
  FAZENDA_B,
  ADMIN_A,
  CAPATAZ_A,
} from './helpers/bancoLocalDeTeste';
import { escopoDe, gravarPacote, lerMeta, lerTabela, TABELAS_DO_PACOTE } from '@/lib/bancoLocal';
import { atualizarPacoteDeCampo, _reiniciarPacoteDeCampoParaTeste } from '@/lib/pacoteDeCampo';
import { temInternetDeVerdade } from '@/lib/rede';
import { garantirSessaoPronta } from '@/lib/sessaoPronta';

vi.mock('@/lib/rede', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/rede')>()),
  temInternetDeVerdade: vi.fn(),
}));
vi.mock('@/lib/sessaoPronta', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/sessaoPronta')>()),
  garantirSessaoPronta: vi.fn(),
}));

const adminA = { farmId: FAZENDA_A, userId: ADMIN_A };
const capatazA = { farmId: FAZENDA_A, userId: CAPATAZ_A };
const adminB = { farmId: FAZENDA_B, userId: ADMIN_A }; // mesmo usuário, outra fazenda

const eA = escopoDe(FAZENDA_A, ADMIN_A);
const eCap = escopoDe(FAZENDA_A, CAPATAZ_A);
const eB = escopoDe(FAZENDA_B, ADMIN_A);

async function fotografar(esc: string) {
  const foto: Record<string, unknown[]> = {};
  for (const t of TABELAS_DO_PACOTE) {
    const linhas = (await lerTabela(t, esc)) as { id: string }[];
    foto[t] = [...linhas].sort((a, b) => a.id.localeCompare(b.id));
  }
  return foto;
}

function rpcResponde(data: unknown) {
  mockSupabase.rpc.mockReturnValue({ abortSignal: vi.fn(() => Promise.resolve({ data, error: null })) });
}

function sessaoDe(userId: string) {
  mockSupabase.auth.getSession.mockResolvedValue({ data: { session: { user: { id: userId } } }, error: null });
}

beforeEach(async () => {
  resetIdbStore();
  usarBancoLocalDeTeste();
  _reiniciarPacoteDeCampoParaTeste();
  vi.mocked(temInternetDeVerdade).mockResolvedValue(true);
  vi.mocked(garantirSessaoPronta).mockResolvedValue(true);

  await gravarPacote(criarPacoteFalso(adminA), adminA);
  await gravarPacote(
    criarPacoteFalso({ ...capatazA, role: 'foreman', retiroIds: [`${FAZENDA_A}:retiro-1`], conjuntos: { lots: [{ id: `${FAZENDA_A}:lote-1`, farm_id: FAZENDA_A, name: 'Só do capataz', animal_count: 7 }] } }),
    capatazA,
  );
  await gravarPacote(criarPacoteFalso(adminB), adminB);
});

describe('isolamento do banco local', () => {
  it('cada escopo enxerga só as próprias linhas, mesmo com ids iguais', async () => {
    const lotesA = await lerTabela('lots', eA);
    const lotesCap = await lerTabela('lots', eCap);
    const lotesB = await lerTabela('lots', eB);

    expect(lotesA).toHaveLength(3);
    expect(lotesCap.map((l) => [l.id, l.name, l.animal_count])).toEqual([[`${FAZENDA_A}:lote-1`, 'Só do capataz', 7]]);
    expect(lotesB.every((l) => l.id.startsWith(`${FAZENDA_B}:`))).toBe(true);
    // Mesmo id (`fazenda-a:lote-1`) em dois escopos: linhas diferentes.
    expect(lotesA.find((l) => l.id === `${FAZENDA_A}:lote-1`)?.animal_count).toBe(40);

    expect((await lerMeta(eCap))?.perfil).toMatchObject({ role: 'foreman', retiro_ids: [`${FAZENDA_A}:retiro-1`] });
    expect((await lerMeta(eA))?.perfil.role).toBe('admin');
  });

  it('pacote novo de um escopo não apaga nem aparece nos outros', async () => {
    const fotoA = await fotografar(eA);
    const fotoB = await fotografar(eB);

    // Capataz desvinculado de todos os retiros: lotes e pastos zerados são legítimos.
    await gravarPacote(
      criarPacoteFalso({ ...capatazA, role: 'foreman', retiroIds: [], conjuntos: { lots: [], pastures: [] } }),
      capatazA,
    );

    expect(await lerTabela('lots', eCap)).toEqual([]);
    expect(await lerTabela('pastures', eCap)).toEqual([]);
    expect(await fotografar(eA)).toEqual(fotoA);
    expect(await fotografar(eB)).toEqual(fotoB);
  });

  it('pacote de admin com lotes e pastos zerados é recusado e não toca nenhum escopo', async () => {
    const fotoA = await fotografar(eA);
    const fotoCap = await fotografar(eCap);
    const fotoB = await fotografar(eB);

    await expect(
      gravarPacote(criarPacoteFalso({ ...adminA, conjuntos: { lots: [], pastures: [] } }), adminA),
    ).rejects.toThrow(/suspeito/);

    expect(await fotografar(eA)).toEqual(fotoA);
    expect(await fotografar(eCap)).toEqual(fotoCap);
    expect(await fotografar(eB)).toEqual(fotoB);
  });

  it('download pela RPC troca só o escopo do usuário logado', async () => {
    const fotoCap = await fotografar(eCap);
    const fotoB = await fotografar(eB);
    sessaoDe(ADMIN_A);
    rpcResponde(criarPacoteFalso({ ...adminA, conjuntos: { lots: [{ id: 'novo', farm_id: FAZENDA_A, name: 'Novo' }] } }));

    expect((await atualizarPacoteDeCampo(adminA)).ok).toBe(true);
    expect((await lerTabela('lots', eA)).map((l) => l.id)).toEqual(['novo']);
    expect(await fotografar(eCap)).toEqual(fotoCap);
    expect(await fotografar(eB)).toEqual(fotoB);
  });

  it('pacote de OUTRO usuário é recusado e nada muda em escopo nenhum', async () => {
    const fotos = { a: await fotografar(eA), cap: await fotografar(eCap), b: await fotografar(eB) };

    // Direto no banco: recusado na validação.
    await expect(gravarPacote(criarPacoteFalso(capatazA), adminA)).rejects.toThrow(/outro usuário/);

    // Pela RPC: o servidor (por engano) devolve o pacote do capataz para o admin.
    sessaoDe(ADMIN_A);
    rpcResponde(criarPacoteFalso({ ...capatazA, role: 'foreman' }));
    expect(await atualizarPacoteDeCampo(adminA)).toMatchObject({ ok: false, motivo: 'erro' });

    expect(await fotografar(eA)).toEqual(fotos.a);
    expect(await fotografar(eCap)).toEqual(fotos.cap);
    expect(await fotografar(eB)).toEqual(fotos.b);
  });

  it('sessão do capataz não baixa para o escopo do admin', async () => {
    sessaoDe(CAPATAZ_A);
    expect(await atualizarPacoteDeCampo(adminA)).toEqual({ ok: false, motivo: 'sem-sessao' });
    expect(mockSupabase.rpc).not.toHaveBeenCalled();
  });

  it('pacote de outra fazenda é recusado', async () => {
    const fotoA = await fotografar(eA);
    sessaoDe(ADMIN_A);
    rpcResponde(criarPacoteFalso(adminB));
    expect(await atualizarPacoteDeCampo(adminA)).toMatchObject({ ok: false, motivo: 'erro' });
    expect(await fotografar(eA)).toEqual(fotoA);
  });
});
