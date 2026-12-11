import { describe, expect, it } from 'vitest';
import { decidirComentario } from './acao.ts';
import { situacaoDaFrequencia, visitasContratadasNoMes } from './frequencia.ts';

const CONTEXTO = { autor: { id: 'consultor', equipeMaxima: [], vinculos: [] }, agora: '2026-12-03T12:00:00.000Z' };

describe('D-180 · D-181 · frequência contratada × realizada no mês', () => {
  it.each([
    ['semanal', 4],
    ['quinzenal', 2],
    ['mensal', 1],
    ['bimestral', 0.5],
  ] as const)('%s contrata %s visita(s) no mês', (frequencia, esperado) => {
    expect(visitasContratadasNoMes(frequencia)).toBe(esperado);
  });

  it.each([
    [2, 1, 'abaixo'],
    [2, 2, 'dentro'],
    [1, 3, 'acima'],
    [0.5, 0, 'abaixo'],
  ] as const)('contratadas %s e realizadas %s ficam %s', (contratadas, realizadas, esperado) => {
    expect(situacaoDaFrequencia(contratadas, realizadas)).toBe(esperado);
  });
});

describe('D-184 · comentário na ação', () => {
  const comando = {
    tipo: 'criar',
    comentario: { id: 'c1', acaoId: 'a1', texto: '  Combinado com o capataz. ' },
  } as const;

  it('grava autor, hora e o texto sem espaços nas pontas', () => {
    expect(decidirComentario(null, comando, CONTEXTO)).toEqual({
      ok: true,
      valor: {
        id: 'c1',
        acaoId: 'a1',
        versao: 1,
        autorId: 'consultor',
        texto: 'Combinado com o capataz.',
        criadoEm: '2026-12-03T12:00:00.000Z',
      },
    });
  });

  it('texto em branco exige o texto e comentário gravado não se edita', () => {
    const emBranco = { tipo: 'criar', comentario: { ...comando.comentario, texto: '   ' } } as const;
    expect(decidirComentario(null, emBranco, CONTEXTO)).toMatchObject({
      ok: false,
      erro: { codigo: 'motivo_obrigatorio' },
    });
    const gravado = decidirComentario(null, comando, CONTEXTO);
    expect(gravado.ok).toBe(true);
    if (!gravado.ok) return;
    expect(decidirComentario(gravado.valor, comando, CONTEXTO)).toMatchObject({
      ok: false,
      erro: { codigo: 'situacao_nao_permite' },
    });
  });
});
