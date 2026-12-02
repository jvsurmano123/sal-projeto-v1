import { describe, expect, it } from 'vitest';
import { decidirAcessoACentral, ehPapelNaEquipeMaxima } from './acessoACentral.ts';

describe('D-910 · D-715 · quem entra na Central no núcleo', () => {
  it('consultor ativo na equipe Máxima entra na Central', () => {
    expect(decidirAcessoACentral(['consultor'])).toEqual({ tipo: 'liberado', papeis: ['consultor'] });
  });

  it('diretoria técnica entra para editar os padrões', () => {
    expect(decidirAcessoACentral(['diretoria_tecnica'])).toEqual({ tipo: 'liberado', papeis: ['diretoria_tecnica'] });
  });

  it('quem tem mais de um papel entra com todos eles, sem repetir', () => {
    expect(decidirAcessoACentral(['gestor', 'consultor', 'gestor'])).toEqual({
      tipo: 'liberado',
      papeis: ['gestor', 'consultor'],
    });
  });

  it('sem papel na equipe Máxima, o acesso é pelo app atual', () => {
    expect(decidirAcessoACentral([])).toEqual({ tipo: 'pelo_app_atual' });
  });
});

describe('D-715 · papéis da equipe Máxima', () => {
  it.each(['consultor', 'gestor', 'diretoria', 'diretoria_tecnica'])('"%s" é papel da equipe Máxima', (papel) => {
    expect(ehPapelNaEquipeMaxima(papel)).toBe(true);
  });

  it.each(['admin', 'capataz', '', 'Consultor'])('"%s" não é papel da equipe Máxima', (papel) => {
    expect(ehPapelNaEquipeMaxima(papel)).toBe(false);
  });
});
