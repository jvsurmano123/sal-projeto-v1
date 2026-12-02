import { describe, expect, it } from 'vitest';
import { paraInstante, type Instante } from '../compartilhado/datas.ts';
import {
  confiarNoAparelhoAte,
  contarCodigoErrado,
  decidirSegundoFator,
  limparCodigoDeReserva,
  limparCodigoDoAutenticador,
} from './segundoFator.ts';

const AGORA = paraInstante(Date.parse('2026-12-02T15:00:00Z'));

function horasAntes(horas: number): Instante {
  return paraInstante(AGORA - horas * 3_600_000);
}

describe('D-740 · T-004 · quando a equipe Máxima precisa do segundo fator', () => {
  it('sem app autenticador ligado, a conta precisa configurar com o QR code', () => {
    expect(
      decidirSegundoFator({
        temAutenticadorConfirmado: false,
        confirmadoEm: undefined,
        confiarNoAparelhoAte: undefined,
        agora: AGORA,
      }),
    ).toEqual({ tipo: 'pendente', etapa: 'configurar' });
  });

  it('com autenticador ligado e sessão só com a senha, pede o código', () => {
    expect(
      decidirSegundoFator({
        temAutenticadorConfirmado: true,
        confirmadoEm: undefined,
        confiarNoAparelhoAte: undefined,
        agora: AGORA,
      }),
    ).toEqual({ tipo: 'pendente', etapa: 'pedir_codigo' });
  });

  it('código confirmado há até 12 horas vale para a jornada de trabalho', () => {
    expect(
      decidirSegundoFator({
        temAutenticadorConfirmado: true,
        confirmadoEm: horasAntes(12),
        confiarNoAparelhoAte: undefined,
        agora: AGORA,
      }),
    ).toEqual({ tipo: 'confirmado' });
  });

  it('sem confiar no aparelho, depois de 12 horas pede o código de novo', () => {
    expect(
      decidirSegundoFator({
        temAutenticadorConfirmado: true,
        confirmadoEm: horasAntes(13),
        confiarNoAparelhoAte: undefined,
        agora: AGORA,
      }),
    ).toEqual({ tipo: 'pendente', etapa: 'pedir_codigo' });
  });

  it('aparelho de confiança não pede o código de novo até o fim dos 30 dias', () => {
    const confirmadoEm = horasAntes(29 * 24);

    expect(
      decidirSegundoFator({
        temAutenticadorConfirmado: true,
        confirmadoEm,
        confiarNoAparelhoAte: confiarNoAparelhoAte(confirmadoEm),
        agora: AGORA,
      }),
    ).toEqual({ tipo: 'confirmado' });
  });

  it('passados os 30 dias, o aparelho de confiança volta a pedir o código', () => {
    const confirmadoEm = horasAntes(31 * 24);

    expect(
      decidirSegundoFator({
        temAutenticadorConfirmado: true,
        confirmadoEm,
        confiarNoAparelhoAte: confiarNoAparelhoAte(confirmadoEm),
        agora: AGORA,
      }),
    ).toEqual({ tipo: 'pendente', etapa: 'pedir_codigo' });
  });

  it('confiar no aparelho vale 30 dias a partir da confirmação', () => {
    expect(confiarNoAparelhoAte(AGORA)).toBe(Date.parse('2027-01-01T15:00:00Z'));
  });
});

describe('D-740 · T-004 · 5 códigos errados seguidos pedem novo login', () => {
  it.each([
    [0, 1, false],
    [3, 4, false],
    [4, 5, true],
    [5, 6, true],
  ])('com %i erro(s) antes, o próximo erro conta %i e pede novo login: %s', (antes, depois, novoLogin) => {
    expect(contarCodigoErrado(antes)).toEqual({ errosSeguidos: depois, pedirNovoLogin: novoLogin });
  });
});

describe('T-004 · formato dos códigos digitados', () => {
  it.each([
    ['372 941', '372941'],
    ['372941', '372941'],
  ])('"%s" é um código do autenticador', (digitado, limpo) => {
    expect(limparCodigoDoAutenticador(digitado)).toBe(limpo);
  });

  it.each(['', '37294', '3729410', '37a941'])('"%s" não é um código do autenticador', (digitado) => {
    expect(limparCodigoDoAutenticador(digitado)).toBeUndefined();
  });

  it.each([
    ['K7M2P-9X4QR', 'K7M2P9X4QR'],
    ['k7m2p 9x4qr', 'K7M2P9X4QR'],
  ])('"%s" é um código de reserva', (digitado, limpo) => {
    expect(limparCodigoDeReserva(digitado)).toBe(limpo);
  });

  it.each(['', 'K7M2P-9X4Q', 'K7M2P-9X4Q0', 'O7M2P-9X4QR', 'I7M2P-9X4QR'])(
    '"%s" não é um código de reserva',
    (digitado) => {
      expect(limparCodigoDeReserva(digitado)).toBeUndefined();
    },
  );
});
