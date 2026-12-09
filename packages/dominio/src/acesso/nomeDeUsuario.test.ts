import { describe, expect, it } from 'vitest';
import { normalizarNomeDeUsuario, sugerirNomeDeUsuario, validarNomeDeUsuario } from './nomeDeUsuario.ts';

describe('nome de usuário da pessoa sem e-mail (D-986)', () => {
  it('normaliza para minúsculas sem espaços nas pontas', () => {
    expect(normalizarNomeDeUsuario('  Joao.Silva ')).toBe('joao.silva');
  });

  it('sugere um nome a partir do nome completo, sem acento', () => {
    expect(sugerirNomeDeUsuario('José da Silva')).toBe('jose.da.silva');
    expect(sugerirNomeDeUsuario('  Ana  ')).toBe('ana');
  });

  it('recusa nome curto, com espaço ou com caractere fora do alfabeto', () => {
    expect(validarNomeDeUsuario('jo').ok).toBe(false);
    expect(validarNomeDeUsuario('joao silva').ok).toBe(false);
    expect(validarNomeDeUsuario('joao@fazenda').ok).toBe(false);
  });

  it('aceita o nome válido já normalizado', () => {
    const resultado = validarNomeDeUsuario('  Joao.Silva-2 ');
    expect(resultado.ok && resultado.valor).toBe('joao.silva-2');
  });
});
