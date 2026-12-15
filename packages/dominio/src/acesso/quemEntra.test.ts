import { describe, expect, it } from 'vitest';
import { DOMINIO_INTERNO } from './emailInterno.ts';
import { identificarQuemEntra, senhaPodeSerCodigoProvisorio } from './quemEntra.ts';

describe('D-986 · T-002 · um campo só para e-mail ou usuário', () => {
  it('com "@" é e-mail e segue como foi digitado, sem espaços nas pontas', () => {
    expect(identificarQuemEntra('  consultor@maxima.test ')).toEqual({ tipo: 'email', email: 'consultor@maxima.test' });
  });

  it('sem "@" é nome de usuário: normaliza e deriva o e-mail interno', () => {
    expect(identificarQuemEntra(' Tonho.Vaqueiro ')).toEqual({
      tipo: 'usuario',
      usuario: 'tonho.vaqueiro',
      email: `tonho.vaqueiro@${DOMINIO_INTERNO}`,
    });
  });

  it('só quem entra por usuário com 6 dígitos na senha pode estar no primeiro acesso', () => {
    expect(senhaPodeSerCodigoProvisorio(identificarQuemEntra('tonho'), '482913')).toBe(true);
    expect(senhaPodeSerCodigoProvisorio(identificarQuemEntra('tonho'), 'senha-longa')).toBe(false);
    expect(senhaPodeSerCodigoProvisorio(identificarQuemEntra('tonho'), '48291')).toBe(false);
    expect(senhaPodeSerCodigoProvisorio(identificarQuemEntra('tonho@fazenda.test'), '482913')).toBe(false);
  });
});
