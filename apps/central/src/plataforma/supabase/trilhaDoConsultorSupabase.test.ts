import { describe, expect, it } from 'vitest';
import { trilhaDasLinhas, type LinhasDaTrilha } from './trilhaDoConsultorSupabase.ts';

const VIGENCIAS = ['2026-01-01', '2026-12-01', '2027-01-01'];

function versao(id: string, numero: number, artigos: ReadonlyArray<string>) {
  const conteudo = {
    tipo: 'trilha',
    artigos: artigos.map((artigo) => ({
      id: artigo,
      titulo: `Artigo ${artigo}`,
      trilha: 'Primeiro mês',
      publico: 'Consultor novo',
    })),
  };
  return { id, numero, vigente_desde: VIGENCIAS[numero - 1] ?? null, padrao_documento: [{ conteudo }] };
}

const LINHAS: LinhasDaTrilha = {
  hoje: '2026-12-03',
  versoes: [versao('v1', 1, ['a', 'b']), versao('v2', 2, ['a', 'c']), versao('v3', 3, ['d'])],
  concluidos: [
    { padrao_versao_id: 'v1', artigo_id: 'b' },
    { padrao_versao_id: 'v2', artigo_id: 'a' },
  ],
};

describe('T-109 · trilha de formação vigente', () => {
  it('lê a maior versão já vigente e marca só o que foi concluído nela', () => {
    const lida = trilhaDasLinhas(LINHAS);
    expect(lida.ok && lida.valor).toEqual({
      origem: 'banco',
      titulo: 'Trilha de formação · v2',
      versaoId: 'v2',
      modulos: [
        { id: 'a', titulo: 'Artigo a', detalhe: 'Primeiro mês · Consultor novo', situacao: 'concluido' },
        { id: 'c', titulo: 'Artigo c', detalhe: 'Primeiro mês · Consultor novo', situacao: 'novo' },
      ],
    });
  });

  it('sem trilha publicada não inventa módulos', () => {
    const lida = trilhaDasLinhas({ ...LINHAS, versoes: [] });
    expect(lida.ok && lida.valor.modulos).toEqual([]);
    expect(lida.ok && lida.valor.versaoId).toBeNull();
  });

  it('conteúdo fora do formato vira falha do servidor', () => {
    const quebrada = { ...versao('v2', 2, []), padrao_documento: [{ conteudo: { tipo: 'pops' } }] };
    expect(trilhaDasLinhas({ ...LINHAS, versoes: [quebrada] })).toEqual({
      ok: false,
      erro: { codigo: 'falha_no_servidor' },
    });
  });
});
