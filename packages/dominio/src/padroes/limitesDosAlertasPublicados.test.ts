import { describe, expect, it } from 'vitest';
import { limitesDaRotinaDoPadrao, limitesDoPadraoDeAlertas, prazosDasEntregasDoPadrao } from '../derivados/limites.ts';
import type { AlertaDoPadrao, ConteudoDosAlertas } from './padroesDocumentais.ts';
import { validarPadraoDocumental } from './validacaoDosPadroesDocumentais.ts';

function alerta(id: string, limite: string): AlertaDoPadrao {
  return { id, alerta: `Alerta ${id}`, limite, gravidade: 'warning', prazo: '7' };
}

const LIDOS_PELO_MOTOR: ConteudoDosAlertas = {
  tipo: 'alertas',
  itens: [
    alerta('mortalidade', '> 2 % ao ano (12 meses)'),
    alerta('estoque', 'dura < 10 dias'),
    alerta('renovacao', '30 dias antes do fim do contrato'),
    alerta('visita-fora-da-frequencia', '5 dias de tolerância'),
    alerta('entrega-relatorio-da-visita', '7 dias depois da visita concluída'),
    alerta('entrega-fechamento', 'até o dia 10 do mês seguinte'),
    alerta('entrega-pan', 'até o dia 15 de janeiro do ano'),
    alerta('consumo-abaixo', 'texto livre que o motor não lê'),
  ],
};

function trocarLimite(id: string, limite: string): ConteudoDosAlertas {
  return {
    ...LIDOS_PELO_MOTOR,
    itens: LIDOS_PELO_MOTOR.itens.map((item) => (item.id === id ? { ...item, limite } : item)),
  };
}

describe('T-607 · D2 · só publica alertas cujo limite o motor consegue ler', () => {
  it('o padrão aceito pela validação é lido inteiro pelo motor', () => {
    expect(validarPadraoDocumental(LIDOS_PELO_MOTOR).ok).toBe(true);
    expect(limitesDoPadraoDeAlertas(LIDOS_PELO_MOTOR)).not.toBeNull();
    expect(prazosDasEntregasDoPadrao(LIDOS_PELO_MOTOR)).not.toBeNull();
    expect(limitesDaRotinaDoPadrao(LIDOS_PELO_MOTOR)).toEqual({
      renovacao: { dias: 30 },
      frequencia: { toleranciaDias: 5 },
    });
  });

  it.each([
    ['mortalidade', 'acima da meta'],
    ['estoque', 'quando acabar'],
    ['renovacao', 'um mês antes'],
    ['visita-fora-da-frequencia', 'logo depois'],
    ['entrega-relatorio-da-visita', 'na semana seguinte'],
    ['entrega-fechamento', 'no começo do mês'],
    ['entrega-pan', 'em janeiro'],
  ])('limite de %s sem número que o motor lê é recusado', (id, limite) => {
    expect(validarPadraoDocumental(trocarLimite(id, limite))).toEqual({
      ok: false,
      erro: { codigo: 'limite_ilegivel_pelo_motor', id },
    });
  });

  it('alerta que o motor não lê aceita texto livre no limite', () => {
    expect(validarPadraoDocumental(trocarLimite('consumo-abaixo', 'quando cair muito')).ok).toBe(true);
  });

  it.each([
    ['entrega-fechamento', 'até o dia 30 do mês seguinte'],
    ['entrega-fechamento', 'até o dia 0'],
    ['entrega-pan', 'até o dia 40 de janeiro'],
    ['estoque', 'dura < 0 dias'],
    ['renovacao', 'faltam 0 dias'],
    ['mortalidade', '> 0 % ao ano (12 meses)'],
    ['mortalidade', '> 150 % ao ano (12 meses)'],
  ])('limite de %s fora da faixa que o motor usa ("%s") é recusado', (id, limite) => {
    expect(validarPadraoDocumental(trocarLimite(id, limite))).toEqual({
      ok: false,
      erro: { codigo: 'limite_ilegivel_pelo_motor', id },
    });
  });

  it('tolerância de 0 dias na frequência é aceita, como no ajuste por fazenda', () => {
    expect(validarPadraoDocumental(trocarLimite('visita-fora-da-frequencia', '0 dias de tolerância')).ok).toBe(true);
  });

  it('id com nome de propriedade de objeto não derruba a validação', () => {
    const conteudo = { ...LIDOS_PELO_MOTOR, itens: [...LIDOS_PELO_MOTOR.itens, alerta('constructor', 'livre')] };
    expect(validarPadraoDocumental(conteudo).ok).toBe(true);
  });
});
