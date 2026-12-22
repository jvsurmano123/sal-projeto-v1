import type { CampoNoAparelho } from '@central/aplicacao';
import { pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { describe, expect, it } from 'vitest';
import { prontidaoDoCampo, resumoDaProntidao, resumoDasPendencias } from './prontidao.ts';

function campo(baixadoEm: string, hoje: string): CampoNoAparelho {
  return { foto: pacoteDoCampoDeTeste({ geradoEm: baixadoEm }), fila: [], naoRefletidos: [], hoje, baixadoEm };
}

const QUEM = { retiroId: 'retiro', usuarioId: 'eu', protegido: 'sim' } as const;

describe('T-502 · o que falta para sair sem sinal', () => {
  it('pacote baixado hoje no fuso da fazenda, retiro escolhido e dados protegidos: pode sair', () => {
    const prontidao = prontidaoDoCampo(campo('2026-12-03T09:50:00.000Z', '2026-12-03'), QUEM);
    expect(prontidao.faltas).toEqual([]);
    expect(resumoDaProntidao(prontidao)).toMatch(/^Pode sair · pacote de hoje \d{2}:\d{2}$/);
  });

  it('pacote de ontem pede para baixar os dados de hoje e diz de quando é', () => {
    const prontidao = prontidaoDoCampo(campo('2026-12-02T21:12:00.000Z', '2026-12-03'), QUEM);
    expect(prontidao.faltas).toEqual(['Baixar os dados de hoje (último pacote é de ontem)']);
    expect(resumoDaProntidao(prontidao)).toBe('Ainda não · 1 coisa falta');
  });

  it('o dia do pacote é o dia da fazenda, não o dia em UTC', () => {
    const prontidao = prontidaoDoCampo(campo('2026-12-03T02:00:00.000Z', '2026-12-03'), QUEM);
    expect(prontidao.pacoteDeHoje).toBe(false);
  });

  it('E1 · fazenda aberta só para a visita, sem pacote baixado, pede para baixar sem quebrar', () => {
    const prontidao = prontidaoDoCampo(campo('', '2026-12-03'), QUEM);
    expect(prontidao.faltas).toEqual(['Baixar os dados da fazenda (ainda não baixados)']);
    expect(prontidao.horaDoPacote).toBe('—');
  });

  it('dados sem proteção e sem retiro entram no que falta', () => {
    const prontidao = prontidaoDoCampo(campo('2026-11-27T21:12:00.000Z', '2026-12-03'), {
      ...QUEM,
      retiroId: null,
      protegido: 'nao',
    });
    expect(prontidao.faltas).toEqual([
      'Baixar os dados de hoje (último pacote é de 27/11)',
      'Proteger os dados no aparelho',
      'Escolher o retiro onde você vai trabalhar',
    ]);
  });

  it('aparelho que não sabe dizer se protege não trava a saída', () => {
    const prontidao = prontidaoDoCampo(campo('2026-12-03T09:50:00.000Z', '2026-12-03'), {
      ...QUEM,
      protegido: 'sem_suporte',
    });
    expect(prontidao.faltas).toEqual([]);
  });

  it('o resumo das pendências junta o que falta enviar e o que deu problema', () => {
    const base = prontidaoDoCampo(campo('2026-12-03T09:50:00.000Z', '2026-12-03'), QUEM);
    expect(resumoDasPendencias(base)).toBe('Nada para enviar');
    expect(resumoDasPendencias({ ...base, pendentes: 3, problemas: 1 })).toBe('3 a enviar · 1 com problema');
  });
});
