import type { CampoNoAparelho } from '@central/aplicacao';
import { pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { describe, expect, it } from 'vitest';
import {
  avisoAntesDeSair,
  prontidaoDoCampo,
  resumoDaProntidao,
  resumoDasPendencias,
  type CondicoesDoCampo,
} from './prontidao.ts';

function campo(baixadoEm: string, hoje = '2026-12-03'): CampoNoAparelho {
  return { foto: pacoteDoCampoDeTeste({ geradoEm: baixadoEm }), fila: [], naoRefletidos: [], hoje, baixadoEm };
}

const DE_HOJE = campo('2026-12-03T09:50:00.000Z');
const APARELHO = { leitura: 'lido', protegido: 'sim', abreSemSinal: 'sim' } as const;
const CONDICOES: CondicoesDoCampo = {
  retiroId: 'retiro',
  usuarioId: 'eu',
  aparelho: APARELHO,
  registro: 'registrado',
  conexao: 'com_internet',
};

function textos(noAparelho: CampoNoAparelho, condicoes: Partial<CondicoesDoCampo> = {}): ReadonlyArray<string> {
  return prontidaoDoCampo(noAparelho, { ...CONDICOES, ...condicoes }).faltas.map(({ texto }) => texto);
}

function resumo(condicoes: Partial<CondicoesDoCampo>, noAparelho = DE_HOJE): string {
  return resumoDaProntidao(prontidaoDoCampo(noAparelho, { ...CONDICOES, ...condicoes }));
}

describe('T-502 · o que falta para sair sem sinal', () => {
  it('sem faltas pode sair, com a hora da fazenda e não a do celular', () => {
    expect(textos(DE_HOJE)).toEqual([]);
    expect(resumo({})).toBe('Pode sair · dados de hoje, 05:50');
  });

  it('dados de outro dia dizem de quando são', () => {
    expect(textos(campo('2026-12-02T21:12:00.000Z'))).toEqual(['Baixar os dados de hoje (os daqui são de ontem)']);
    expect(textos(campo('2026-11-27T21:12:00.000Z'))).toEqual(['Baixar os dados de hoje (os daqui são de 27/11)']);
  });

  it('o dia dos dados é o dia da fazenda, não o dia em UTC', () => {
    expect(prontidaoDoCampo(campo('2026-12-03T02:00:00.000Z'), CONDICOES).pacoteDeHoje).toBe(false);
  });

  it('E1 · fazenda aberta só para a visita, sem dados baixados, pede para baixar sem quebrar', () => {
    const prontidao = prontidaoDoCampo(campo(''), CONDICOES);
    expect(prontidao.faltas.map(({ texto }) => texto)).toEqual(['Baixar os dados da fazenda']);
    expect(prontidao.horaDosDados).toBe('—');
  });

  it('as faltas aparecem na ordem da 10.1', () => {
    const condicoes = {
      retiroId: null,
      aparelho: { leitura: 'lido', protegido: 'nao', abreSemSinal: 'nao' },
    } as const;
    expect(textos(campo('2026-12-02T21:12:00.000Z'), condicoes)).toEqual([
      'Baixar os dados de hoje (os daqui são de ontem)',
      'Escolher o retiro onde você vai trabalhar',
      'Deixar a Central abrir sem sinal',
      'Proteger os dados deste aparelho',
    ]);
    expect(resumo(condicoes, campo('2026-12-02T21:12:00.000Z'))).toBe('Ainda não · faltam 4 coisas');
  });

  it.each(['nao', 'sem_suporte'] as const)('G1 · abrir sem sinal em "%s" impede o pronto', (abreSemSinal) => {
    expect(textos(DE_HOJE, { aparelho: { ...APARELHO, abreSemSinal } })).toEqual(['Deixar a Central abrir sem sinal']);
    expect(resumo({ aparelho: { ...APARELHO, abreSemSinal } })).toBe('Ainda não · falta 1 coisa');
  });

  it('aparelho que não sabe dizer se protege não trava a saída', () => {
    expect(textos(DE_HOJE, { aparelho: { ...APARELHO, protegido: 'sem_suporte' } })).toEqual([]);
  });

  it('enquanto lê o aparelho ou o registro, não promete nem cobra', () => {
    const lendo = { ...APARELHO, leitura: 'lendo', abreSemSinal: 'sem_suporte' } as const;
    expect(resumo({ aparelho: lendo })).toBe('Conferindo…');
    expect(resumo({ registro: 'lendo' })).toBe('Conferindo…');
  });

  it.each([
    ['registrado', 'com_internet', 'pronto'],
    ['registrado', 'sem_internet', 'pronto'],
    ['tentando', 'com_internet', 'pronto'],
    ['tentando', 'sem_internet', 'pronto_com_aviso'],
    ['falhou', 'com_internet', 'pronto_com_aviso'],
    ['falhou', 'sem_internet', 'pronto_com_aviso'],
  ] as const)('G3 · registro %s %s fica em %s', (registro, conexao, situacao) => {
    expect(prontidaoDoCampo(DE_HOJE, { ...CONDICOES, registro, conexao }).situacao).toBe(situacao);
  });

  it('o resumo junta o que falta enviar e o que deu problema', () => {
    const base = prontidaoDoCampo(DE_HOJE, CONDICOES);
    expect(resumoDasPendencias(base)).toBe('Nada para enviar');
    expect(resumoDasPendencias({ ...base, pendentes: 3, problemas: 1 })).toBe('3 para enviar · 1 com problema');
  });

  it('SAA-240 · antes de sair explica como os lançamentos sobem', () => {
    expect(avisoAntesDeSair(0)).toBeNull();
    expect(avisoAntesDeSair(1)).toBe(
      'Você tem 1 lançamento não enviado. Ele fica guardado neste aparelho. Para enviar, entre de novo aqui com a sua conta.',
    );
    expect(avisoAntesDeSair(2)).toBe(
      'Você tem 2 lançamentos não enviados. Eles ficam guardados neste aparelho. Para enviar, entre de novo aqui com a sua conta.',
    );
  });
});
