/**
 * Regra única de retiros do capataz (issue #51): falha fechada.
 * Capataz sem retiros (vazio/ausente) não enxerga nenhum retiro nem pasto.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { resetIdbStore } from './setup';
import { usarBancoLocalDeTeste, criarPacoteFalso, FAZENDA_A, ADMIN_A } from './helpers/bancoLocalDeTeste';
import { escopoDe, gravarPacote } from '@/lib/bancoLocal';
import { retirosDoCapataz, lerRetirosLocais, lerPastosComRetiro } from '@/lib/gestaoLocal';
import { retirosDaFazenda, pastosDaFazenda } from '@/features/pastures/lib/leituraLocal';
import { lerTabela } from '@/lib/bancoLocal';

describe('retirosDoCapataz', () => {
  it('capataz com [] ou undefined: conjunto vazio (falha fechada)', () => {
    expect(retirosDoCapataz({ role: 'foreman', retiro_ids: [] })).toEqual(new Set());
    expect(retirosDoCapataz({ role: 'foreman', retiro_ids: undefined })).toEqual(new Set());
    expect(retirosDoCapataz({ role: 'foreman' })).toEqual(new Set());
  });
  it('capataz com 1 e com 2 retiros: só esses', () => {
    expect(retirosDoCapataz({ role: 'foreman', retiro_ids: ['a'] })).toEqual(new Set(['a']));
    expect(retirosDoCapataz({ role: 'foreman', retiro_ids: ['a', 'b'] })).toEqual(new Set(['a', 'b']));
  });
  it('admin, controller, role nulo ou perfil ausente: null (todos)', () => {
    expect(retirosDoCapataz({ role: 'admin' })).toBeNull();
    expect(retirosDoCapataz({ role: 'controller', retiro_ids: [] })).toBeNull();
    expect(retirosDoCapataz({ role: null })).toBeNull();
    expect(retirosDoCapataz({})).toBeNull();
    expect(retirosDoCapataz(null)).toBeNull();
    expect(retirosDoCapataz(undefined)).toBeNull();
  });
});

describe('leitores locais com capataz sem retiros e tabelas cheias', () => {
  const esc = escopoDe(FAZENDA_A, ADMIN_A);
  const semRetiros = { farm_id: FAZENDA_A, role: 'foreman' as const, retiro_ids: [] as string[] };
  const ausente = { farm_id: FAZENDA_A, role: 'foreman' as const };

  beforeEach(async () => {
    resetIdbStore();
    usarBancoLocalDeTeste();
    await gravarPacote(criarPacoteFalso({ farmId: FAZENDA_A, userId: ADMIN_A, role: 'admin' }), {
      farmId: FAZENDA_A,
      userId: ADMIN_A,
    });
  });

  it('lerRetirosLocais e lerPastosComRetiro devolvem vazio; admin vê tudo', async () => {
    expect((await lerTabela('retiros', esc)).length).toBeGreaterThan(0);
    expect((await lerTabela('pastures', esc)).length).toBeGreaterThan(0);
    expect(await lerRetirosLocais(esc, semRetiros)).toEqual([]);
    expect(await lerRetirosLocais(esc, ausente)).toEqual([]);
    expect(await lerPastosComRetiro(esc, semRetiros)).toEqual([]);
    expect(await lerPastosComRetiro(esc, ausente)).toEqual([]);
    expect((await lerRetirosLocais(esc, { farm_id: FAZENDA_A, role: 'admin' })).length).toBeGreaterThan(0);
    expect((await lerPastosComRetiro(esc, { farm_id: FAZENDA_A, role: 'admin' })).length).toBeGreaterThan(0);
  });

  it('retirosDaFazenda e pastosDaFazenda (campo) também devolvem vazio', async () => {
    const retiros = await lerTabela('retiros', esc);
    const pastos = await lerTabela('pastures', esc);
    expect(retirosDaFazenda(retiros, FAZENDA_A, semRetiros)).toEqual([]);
    expect(pastosDaFazenda(pastos, retiros, FAZENDA_A, ausente)).toEqual([]);
    expect(retirosDaFazenda(retiros, FAZENDA_A, { role: 'admin' }).length).toBeGreaterThan(0);
  });
});
