import { describe, expect, it } from 'vitest';
import type { UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import { conferirPerfilERetiros, podeCriarPessoaSemEmail } from './pessoaSemEmail.ts';

const FAZENDA = 'fazenda-1';
const OUTRA_FAZENDA = 'fazenda-2';

const DONO: UsuarioParaAutorizar = {
  id: 'dono',
  equipeMaxima: [],
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'admin', retiros: [] }],
};
const GERENTE: UsuarioParaAutorizar = {
  id: 'gerente',
  equipeMaxima: [],
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'gerente', retiros: [] }],
};

describe('criação da pessoa sem e-mail (B3)', () => {
  it('só o dono ou o admin da fazenda cria', () => {
    expect(podeCriarPessoaSemEmail(DONO, FAZENDA).ok).toBe(true);
    expect(podeCriarPessoaSemEmail(GERENTE, FAZENDA).ok).toBe(false);
    expect(podeCriarPessoaSemEmail(DONO, OUTRA_FAZENDA).ok).toBe(false);
  });

  it('o capataz exige ao menos um retiro e os demais perfis não recebem retiro', () => {
    expect(conferirPerfilERetiros('capataz', []).ok).toBe(false);
    expect(conferirPerfilERetiros('capataz', ['retiro-1']).ok).toBe(true);
    expect(conferirPerfilERetiros('vaqueiro', ['retiro-1']).ok).toBe(false);
    expect(conferirPerfilERetiros('vaqueiro', []).ok).toBe(true);
  });

  it('B4 · aceita o admin (dono) sem retiro e recusa admin com retiro', () => {
    expect(conferirPerfilERetiros('admin', []).ok).toBe(true);
    expect(conferirPerfilERetiros('admin', ['retiro-1']).ok).toBe(false);
  });
});
