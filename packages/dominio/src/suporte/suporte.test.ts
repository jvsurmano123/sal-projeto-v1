import { describe, expect, it } from 'vitest';
import type { ProcedimentoOperacional } from '../padroes/padroesDocumentais.ts';
import { popsDaTela, popsDoPublico, rotaCasaComATela } from './ajudaDaTela.ts';
import { dadosTecnicosSemSegredo, rotaSemSegredo, semSegredos } from './chamado.ts';

function pop(codigo: string, extra: Partial<ProcedimentoOperacional> = {}): ProcedimentoOperacional {
  return {
    codigo,
    titulo: `POP ${codigo}`,
    blocos: [{ tipo: 'texto', texto: 'Faça assim.' }],
    moduloDoCampo: 'Batida',
    quemVe: [],
    midia: '',
    vinculo: '',
    ...extra,
  };
}

describe('dados técnicos do chamado sem segredo (D-962)', () => {
  it('remove token JWT, Bearer, chave do Supabase e senha do texto', () => {
    const texto = semSegredos(
      'falhou eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.abc123 Bearer abc.def sb_secret_abcdefghij senha=minhaSenha token: xyz',
    );
    expect(texto).not.toMatch(/eyJ|abc\.def|sb_secret_abcdefghij|minhaSenha|xyz/u);
    expect(texto).toContain('[removido]');
  });

  it('remove segredo da consulta da rota e corta a consulta inteira', () => {
    expect(rotaSemSegredo('/despesas?token=abc#x')).toBe('/despesas');
  });

  it('limpa e corta cada campo permitido', () => {
    const limpos = dadosTecnicosSemSegredo({
      versao: 'abc123',
      aparelho: 'Android 13',
      tela: '360x800',
      conexao: 'offline',
      ultimoErro: `access_token=segredo ${'x'.repeat(400)}`,
    });
    expect(limpos.ultimoErro).not.toContain('segredo');
    expect(limpos.ultimoErro?.length).toBe(300);
    expect(Object.keys(limpos)).toEqual(['versao', 'aparelho', 'tela', 'conexao', 'ultimoErro']);
  });
});

describe('POP da tela (D-961)', () => {
  it('casa a rota com o padrão da tela, com parâmetro', () => {
    expect(rotaCasaComATela('/fazenda/abc/ajuda', '/fazenda/:fazendaId/ajuda')).toBe(true);
    expect(rotaCasaComATela('/fazenda/abc/ajuda/x', '/fazenda/:fazendaId/ajuda')).toBe(false);
    expect(rotaCasaComATela('/despesas?x=1', '/despesas')).toBe(true);
    expect(rotaCasaComATela('/despesas', '')).toBe(false);
  });

  it('devolve só os POPs ligados à tela', () => {
    const pops = [pop('A', { telas: ['/despesas'] }), pop('B'), pop('C', { telas: ['/carteira', '/despesas'] })];
    expect(popsDaTela(pops, '/despesas').map(({ codigo }) => codigo)).toEqual(['A', 'C']);
    expect(popsDaTela(pops, '/nada')).toEqual([]);
  });

  it('a fazenda não vê o POP que é só da equipe Máxima', () => {
    const pops = [pop('A', { quemVe: ['Consultor'] }), pop('B', { quemVe: ['Capataz', 'Consultor'] }), pop('C')];
    expect(popsDoPublico(pops, 'fazenda').map(({ codigo }) => codigo)).toEqual(['B', 'C']);
    expect(popsDoPublico(pops, 'consultor')).toHaveLength(3);
  });
});
