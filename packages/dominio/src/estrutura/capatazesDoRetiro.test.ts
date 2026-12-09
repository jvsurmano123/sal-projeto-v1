import { describe, expect, it } from 'vitest';
import { conferirCapatazesDoRetiro, type PessoaNaFazendaParaCapataz } from './capatazesDoRetiro.ts';

const PESSOAS: ReadonlyArray<PessoaNaFazendaParaCapataz> = [
  { usuarioId: 'capataz-a', perfil: 'capataz', ativo: true },
  { usuarioId: 'capataz-b', perfil: 'capataz', ativo: true },
  { usuarioId: 'gerente', perfil: 'gerente', ativo: true },
  { usuarioId: 'capataz-saiu', perfil: 'capataz', ativo: false },
];

describe('D-991 · capatazes atribuídos ao retiro', () => {
  it('aceita mais de um capataz ativo da fazenda', () => {
    expect(conferirCapatazesDoRetiro(PESSOAS, ['capataz-a', 'capataz-b'])).toEqual({
      ok: true,
      valor: ['capataz-a', 'capataz-b'],
    });
  });

  it('recusa pessoa da fazenda que não tem perfil de capataz', () => {
    expect(conferirCapatazesDoRetiro(PESSOAS, ['gerente'])).toEqual({
      ok: false,
      erro: { codigo: 'pessoa_nao_e_capataz', usuarioId: 'gerente' },
    });
  });

  it('recusa capataz inativo', () => {
    expect(conferirCapatazesDoRetiro(PESSOAS, ['capataz-saiu'])).toEqual({
      ok: false,
      erro: { codigo: 'pessoa_nao_e_capataz', usuarioId: 'capataz-saiu' },
    });
  });

  it('recusa usuário que não é da fazenda', () => {
    expect(conferirCapatazesDoRetiro(PESSOAS, ['de-outra-fazenda'])).toEqual({
      ok: false,
      erro: { codigo: 'capataz_fora_da_fazenda', usuarioId: 'de-outra-fazenda' },
    });
  });

  it('remove repetição da lista escolhida', () => {
    expect(conferirCapatazesDoRetiro(PESSOAS, ['capataz-a', 'capataz-a'])).toEqual({
      ok: true,
      valor: ['capataz-a'],
    });
  });

  it('aceita retiro sem capataz', () => {
    expect(conferirCapatazesDoRetiro(PESSOAS, [])).toEqual({ ok: true, valor: [] });
  });
});
