import { describe, expect, it } from 'vitest';
import {
  limitesDaRotinaDoPadrao,
  PARAMETROS_INICIAIS_DA_SAUDE,
  paraInstante,
  limitesDoPadraoDeAlertas,
  prazosDasEntregasDoPadrao,
  validarPadraoDocumental,
  type AlertaDoPadrao,
  type ConteudoDoPadraoDocumental,
  type ConteudoDosAlertas,
} from '@central/dominio';
import { criarPadroesDocumentaisEmMemoria } from '../testes/padroesDocumentaisEmMemoria.ts';
import { padroesDocumentaisNaVersao1 } from '../testes/padroesDocumentaisNaVersao1.ts';
import { SAUDE } from '../testes/conteudosDosPadroesNaVersao1.ts';
import { ROTEIRO_DE_VISITA } from '../testes/conteudosDosEditoresNaVersao1.ts';
import { criarRelogioEmMemoria } from '../testes/emMemoria.ts';
import { conferirAntesDePublicar, limiteLegivelPeloMotor } from './conferenciaAntesDePublicar.ts';

const AGORA = paraInstante(Date.parse('2026-12-15T15:00:00Z'));

function conferir(conteudo: ConteudoDoPadraoDocumental) {
  return validarPadraoDocumental(conteudo).ok ? conferirAntesDePublicar(conteudo) : { codigo: 'invalido' };
}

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
    expect(conferir(LIDOS_PELO_MOTOR)).toBeNull();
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
    expect(conferir(trocarLimite(id, limite))).toEqual({ codigo: 'limite_ilegivel_pelo_motor', id });
  });

  it('alerta que o motor não lê aceita texto livre no limite', () => {
    expect(conferir(trocarLimite('consumo-abaixo', 'quando cair muito'))).toBeNull();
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
    expect(conferir(trocarLimite(id, limite))).toEqual({ codigo: 'limite_ilegivel_pelo_motor', id });
  });

  it('tolerância de 0 dias na frequência é aceita, como no ajuste por fazenda', () => {
    expect(conferir(trocarLimite('visita-fora-da-frequencia', '0 dias de tolerância'))).toBeNull();
  });

  it('id com nome de propriedade de objeto não derruba a validação', () => {
    const conteudo = { ...LIDOS_PELO_MOTOR, itens: [...LIDOS_PELO_MOTOR.itens, alerta('constructor', 'livre')] };
    expect(conferir(conteudo)).toBeNull();
  });
});

describe('T-607 e T-608 · o caso de uso de publicar recusa o que os motores não leem', () => {
  function padroes() {
    return criarPadroesDocumentaisEmMemoria({
      autor: { id: 'diretoria', vinculos: [], equipeMaxima: ['diretoria_tecnica'] },
      relogio: criarRelogioEmMemoria(AGORA),
      iniciais: padroesDocumentaisNaVersao1(),
    });
  }

  it('alerta com limite ilegível não vira versão nova', async () => {
    const emMemoria = padroes();
    await emMemoria.salvarRascunhoDoPadrao(trocarLimite('estoque', 'quando acabar'));
    expect((await emMemoria.publicarPadraoDocumental('alertas')).ok).toBe(false);
    expect(emMemoria.documento('alertas')?.versoes).toHaveLength(1);
  });

  it('desconto fracionário da saúde não vira versão nova', async () => {
    const emMemoria = padroes();
    const saude = { ...SAUDE, parametros: { ...PARAMETROS_INICIAIS_DA_SAUDE, alertaCritico: 2.5 } };
    await emMemoria.salvarRascunhoDoPadrao(saude);
    expect((await emMemoria.publicarPadraoDocumental('saude')).ok).toBe(false);
    expect(emMemoria.documento('saude')?.versoes).toHaveLength(1);
  });
});

describe('T-607 · a conferência concorda com os leitores do motor D2', () => {
  const TEXTOS = [
    '> 2 % ao ano (12 meses)',
    '1,5 %',
    'dura < 10 dias',
    'faltam 90 dias',
    'tolerância de 7 dias',
    '1 dia',
    'até o dia 10 do mês seguinte',
    'até o dia 15 de janeiro do ano',
    'quando acabar',
    'dez dias',
  ];

  function lidoPeloMotor(id: string, limite: string): number | null {
    const conteudo = trocarLimite(id, limite);
    const alertas = limitesDoPadraoDeAlertas(conteudo);
    const rotina = limitesDaRotinaDoPadrao(conteudo);
    const prazos = prazosDasEntregasDoPadrao(conteudo);
    const lidos: Readonly<Record<string, number | null | undefined>> = {
      mortalidade: alertas?.mortalidade.percentual,
      estoque: alertas?.estoque.dias,
      renovacao: rotina.renovacao?.dias,
      'visita-fora-da-frequencia': rotina.frequencia?.toleranciaDias,
      'entrega-relatorio-da-visita': prazos?.relatorioDias,
      'entrega-fechamento': prazos?.fechamentoDia,
      'entrega-pan': prazos?.panDia,
    };
    return lidos[id] ?? null;
  }

  it.each(LIDOS_PELO_MOTOR.itens.filter(({ id }) => id !== 'consumo-abaixo').map(({ id }) => id))(
    'todo limite de %s que a conferência aceita o motor lê',
    (id) => {
      for (const texto of TEXTOS) {
        if (limiteLegivelPeloMotor(id, texto)) expect(lidoPeloMotor(id, texto), texto).not.toBeNull();
        if (lidoPeloMotor(id, texto) === null) expect(limiteLegivelPeloMotor(id, texto), texto).toBe(false);
      }
    },
  );
});

describe('T-607 e T-609 · o rascunho precisa ter o que o consumidor lê', () => {
  it.each(LIDOS_PELO_MOTOR.itens.filter(({ id }) => id !== 'consumo-abaixo').map(({ id }) => id))(
    'alertas sem %s, que o motor D2 lê, são recusados',
    (id) => {
      const conteudo = { ...LIDOS_PELO_MOTOR, itens: LIDOS_PELO_MOTOR.itens.filter((item) => item.id !== id) };
      expect(conferir(conteudo)).toEqual({ codigo: 'alerta_do_motor_faltando', id });
    },
  );

  it('roteiro com uma seção sem item é recusado', () => {
    const secoes = [...ROTEIRO_DE_VISITA.secoes, { id: 'nova', titulo: 'Seção nova', itens: [] }];
    expect(conferir({ ...ROTEIRO_DE_VISITA, secoes })).toEqual({ codigo: 'secao_do_roteiro_vazia', id: 'nova' });
  });

  it('o roteiro publicado hoje passa', () => {
    expect(conferir(ROTEIRO_DE_VISITA)).toBeNull();
  });
});
