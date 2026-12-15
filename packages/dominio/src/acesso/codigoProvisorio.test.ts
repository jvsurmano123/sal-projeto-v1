import { describe, expect, it } from 'vitest';
import {
  codigoProvisorioValido,
  codigoProvisorioVencido,
  deveAvisarODono,
  esperaEmMinutosDepoisDoErro,
  expiraEmDoCodigoProvisorio,
} from './codigoProvisorio.ts';

describe('código provisório do primeiro acesso (D-986 e D-1001)', () => {
  it('aceita somente seis números', () => {
    expect(codigoProvisorioValido('123456')).toBe(true);
    expect(codigoProvisorioValido('12345')).toBe(false);
    expect(codigoProvisorioValido('12345a')).toBe(false);
  });

  it('cresce a espera a cada erro e mantém o teto de quinze minutos', () => {
    expect(esperaEmMinutosDepoisDoErro(0)).toBe(0);
    expect(esperaEmMinutosDepoisDoErro(1)).toBe(1);
    expect(esperaEmMinutosDepoisDoErro(2)).toBe(5);
    expect(esperaEmMinutosDepoisDoErro(3)).toBe(15);
    expect(esperaEmMinutosDepoisDoErro(4)).toBe(60);
    expect(esperaEmMinutosDepoisDoErro(5)).toBe(240);
    expect(esperaEmMinutosDepoisDoErro(9)).toBe(240);
  });

  it('avisa o dono uma única vez, no quinto erro', () => {
    expect(deveAvisarODono(4)).toBe(false);
    expect(deveAvisarODono(5)).toBe(true);
    expect(deveAvisarODono(6)).toBe(false);
  });

  it('o código do vaqueiro e dos outros perfis vence sete dias depois de criado', () => {
    const criadoEm = '2026-12-01T12:00:00.000Z';
    expect(expiraEmDoCodigoProvisorio(criadoEm, 'vaqueiro')).toBe('2026-12-08T12:00:00.000Z');
    expect(expiraEmDoCodigoProvisorio(criadoEm, 'gerente')).toBe('2026-12-08T12:00:00.000Z');
    expect(codigoProvisorioVencido('2026-12-08T12:00:00.000Z', criadoEm)).toBe(false);
    expect(codigoProvisorioVencido('2026-12-08T11:59:59.999Z', '2026-12-08T12:00:00.000Z')).toBe(true);
  });

  it('D-1039 · o código do dono ou admin da fazenda vence 24 horas depois de criado', () => {
    const criadoEm = '2026-12-15T09:30:00.000Z';
    expect(expiraEmDoCodigoProvisorio(criadoEm, 'admin')).toBe('2026-12-16T09:30:00.000Z');
    expect(codigoProvisorioVencido('2026-12-16T09:30:00.000Z', '2026-12-16T09:29:59.999Z')).toBe(false);
    expect(codigoProvisorioVencido('2026-12-16T09:30:00.000Z', '2026-12-16T09:30:00.000Z')).toBe(true);
  });
});
