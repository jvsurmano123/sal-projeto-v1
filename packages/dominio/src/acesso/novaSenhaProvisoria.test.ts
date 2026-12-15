import { describe, expect, it } from 'vitest';
import { podeGerarNovaSenhaProvisoria } from './pessoaSemEmail.ts';

describe('B3 · quem pode receber uma nova senha provisória do dono da fazenda', () => {
  it('a pessoa ativa só nesta fazenda pode', () => {
    expect(podeGerarNovaSenhaProvisoria({ ativa: true, emOutraFazenda: false, daEquipeMaxima: false }).ok).toBe(true);
  });

  it('a pessoa que também está em outra fazenda não pode, mesmo ativa: a conta é uma só', () => {
    const resultado = podeGerarNovaSenhaProvisoria({ ativa: true, emOutraFazenda: true, daEquipeMaxima: false });
    expect(resultado.ok ? 'ok' : resultado.erro.codigo).toBe('pessoa_em_outra_fazenda');
  });

  it('a pessoa inativa não pode', () => {
    const resultado = podeGerarNovaSenhaProvisoria({ ativa: false, emOutraFazenda: false, daEquipeMaxima: false });
    expect(resultado.ok ? 'ok' : resultado.erro.codigo).toBe('pessoa_inativa');
  });

  it('quem é da equipe Máxima não recebe nova senha pela fazenda, mesmo com perfil nela', () => {
    const resultado = podeGerarNovaSenhaProvisoria({ ativa: true, emOutraFazenda: false, daEquipeMaxima: true });
    expect(resultado.ok ? 'ok' : resultado.erro.codigo).toBe('pessoa_da_equipe_maxima');
  });

  it('em outra fazenda e inativa, vale a recusa mais grave', () => {
    const resultado = podeGerarNovaSenhaProvisoria({ ativa: false, emOutraFazenda: true, daEquipeMaxima: false });
    expect(resultado.ok ? 'ok' : resultado.erro.codigo).toBe('pessoa_em_outra_fazenda');
  });
});
