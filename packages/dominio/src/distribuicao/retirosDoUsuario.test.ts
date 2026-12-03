import { describe, expect, it } from 'vitest';
import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import { retirosQueOUsuarioDistribui } from './retirosDoUsuario.ts';

const FAZENDA = { id: 'fazenda-exemplo' };
const RETIROS = ['retiro-sede', 'retiro-corrego', 'retiro-serra'];

function daFazenda(perfil: 'admin' | 'capataz' | 'suplementador' | 'vaqueiro', retiros: ReadonlyArray<string> = []) {
  return {
    id: `usuario-${perfil}`,
    vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA.id, perfil, retiros }],
    equipeMaxima: [],
  } as const satisfies UsuarioParaAutorizar;
}

describe('D-057 · cochos do dia só nos retiros que o usuário pode distribuir', () => {
  it('o capataz vê só os retiros dele', () => {
    expect(retirosQueOUsuarioDistribui(daFazenda('capataz', ['retiro-corrego']), FAZENDA, RETIROS)).toEqual([
      'retiro-corrego',
    ]);
  });

  it('capataz sem retiro não vê nenhum', () => {
    expect(retirosQueOUsuarioDistribui(daFazenda('capataz'), FAZENDA, RETIROS)).toEqual([]);
  });

  it('o admin vê todos os retiros da fazenda', () => {
    expect(retirosQueOUsuarioDistribui(daFazenda('admin'), FAZENDA, RETIROS)).toEqual(RETIROS);
  });

  it('quem não tem vínculo com a fazenda não vê nenhum retiro', () => {
    const deOutra = { id: 'fora', vinculos: [], equipeMaxima: [] } as const satisfies UsuarioParaAutorizar;

    expect(retirosQueOUsuarioDistribui(deOutra, FAZENDA, RETIROS)).toEqual([]);
  });
});
