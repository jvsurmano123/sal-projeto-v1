import { describe, expect, it } from 'vitest';
import { podeAbrirArea, podeAbrirAreaDaFazenda } from './areasDaCentral.ts';

describe('D-050 · D-046 · inventário 1.2 · áreas da Máxima por papel', () => {
  it('o consultor só abre a rotina', () => {
    expect(podeAbrirArea(['consultor'], 'rotina')).toBe(true);
    expect(podeAbrirArea(['consultor'], 'gestao')).toBe(false);
    expect(podeAbrirArea(['consultor'], 'padroes')).toBe(false);
  });

  it('o gestor soma a gestão e não abre a diretoria', () => {
    expect(podeAbrirArea(['gestor'], 'gestao')).toBe(true);
    expect(podeAbrirArea(['gestor'], 'diretoria')).toBe(false);
  });

  it('a diretoria soma a margem e o custo de IA e não mantém os padrões', () => {
    expect(podeAbrirArea(['diretoria'], 'diretoria')).toBe(true);
    expect(podeAbrirArea(['diretoria'], 'padroes')).toBe(false);
  });

  it('a diretoria técnica mantém os padrões', () => {
    expect(podeAbrirArea(['diretoria_tecnica'], 'padroes')).toBe(true);
  });

  it('D-999 · só o papel suporte abre a fila do suporte, e o suporte não abre a rotina', () => {
    expect(podeAbrirArea(['suporte'], 'suporte')).toBe(true);
    expect(podeAbrirArea(['suporte'], 'rotina')).toBe(false);
    expect(podeAbrirArea(['diretoria', 'diretoria_tecnica', 'gestor', 'consultor'], 'suporte')).toBe(false);
  });

  it('quem tem dois papéis soma as áreas e quem não tem papel não abre nenhuma', () => {
    expect(podeAbrirArea(['consultor', 'diretoria_tecnica'], 'padroes')).toBe(true);
    expect(podeAbrirArea([], 'rotina')).toBe(false);
  });
});

describe('D-054 · D-058 · áreas da fazenda por perfil', () => {
  it('dono e admin abrem tudo', () => {
    expect(podeAbrirAreaDaFazenda('dono_cliente', 'equipe')).toBe(true);
    expect(podeAbrirAreaDaFazenda('admin', 'aprovacoes')).toBe(true);
  });

  it('o gerente vê valores e aprova, mas não mexe na equipe', () => {
    expect(podeAbrirAreaDaFazenda('gerente', 'valores')).toBe(true);
    expect(podeAbrirAreaDaFazenda('gerente', 'aprovacoes')).toBe(true);
    expect(podeAbrirAreaDaFazenda('gerente', 'equipe')).toBe(false);
  });

  it('só leitura vê o painel sem valores e o campo não vê o painel', () => {
    expect(podeAbrirAreaDaFazenda('leitura', 'painel')).toBe(true);
    expect(podeAbrirAreaDaFazenda('leitura', 'valores')).toBe(false);
    expect(podeAbrirAreaDaFazenda('capataz', 'painel')).toBe(false);
    expect(podeAbrirAreaDaFazenda('vaqueiro', 'campo')).toBe(true);
  });
});
