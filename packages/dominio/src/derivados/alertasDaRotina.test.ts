import { describe, expect, it } from 'vitest';
import { diaDeTeste, instanteDeTeste } from '../testes/index.ts';
import {
  aplicarAjustesDaRotina,
  condicoesDeAlertaComOPadrao,
  limitesDaRotinaDoPadrao,
  SEM_LIMITES_DA_ROTINA,
  type ContratoParaAlerta,
  type LimitesDaRotina,
  type RotinaParaAlerta,
} from './index.ts';

const AGORA = instanteDeTeste('2026-12-09T12:00:00Z');
const HOJE = diaDeTeste('2026-12-09');
const LIMITES: LimitesDaRotina = { renovacao: { dias: 90 }, frequencia: { toleranciaDias: 7 } };

function contrato(parcial: Partial<ContratoParaAlerta> = {}): ContratoParaAlerta {
  return {
    contratoId: 'contrato-1',
    inicio: diaDeTeste('2026-01-01'),
    fim: diaDeTeste('2027-12-31'),
    frequencia: 'mensal',
    ...parcial,
  };
}

function alertas(rotina: Partial<RotinaParaAlerta> | null) {
  return condicoesDeAlertaComOPadrao({
    ativa: true,
    ultimoLancamentoEm: null,
    acoes: [],
    hoje: HOJE,
    agora: AGORA,
    rotina: rotina === null ? null : { contrato: contrato(), ultimaVisitaConcluida: HOJE, limites: LIMITES, ...rotina },
  });
}

function tipos(rotina: Partial<RotinaParaAlerta> | null) {
  return alertas(rotina).map((alerta) => alerta.tipo);
}

describe('D-624 · D-1035 · renovação de contrato próxima', () => {
  it('abre quando faltam os dias do padrão ou menos para o fim do contrato vigente', () => {
    expect(alertas({ contrato: contrato({ fim: diaDeTeste('2027-03-09') }) })).toEqual([
      {
        tipo: 'renovacao_proxima',
        origemId: 'contrato-1',
        gravidade: 'atencao',
        titulo: 'Renovação de contrato próxima',
        detalhe: 'Fim do contrato em 09/03/2027; o aviso começa 90 dias antes do fim',
      },
    ]);
    expect(tipos({ contrato: contrato({ fim: diaDeTeste('2026-12-01') }) })).toEqual(['renovacao_proxima']);
  });

  it('fecha quando o contrato é renovado para longe ou deixa de estar vigente', () => {
    expect(tipos({ contrato: contrato({ fim: diaDeTeste('2027-03-10') }) })).toEqual([]);
    expect(tipos({ contrato: null })).toEqual([]);
  });

  it('respeita o ajuste do consultor para o cliente', () => {
    const fim = diaDeTeste('2027-01-30');
    const ajustados = aplicarAjustesDaRotina(LIMITES, { 'renovacao.dias': 30 });
    expect(tipos({ contrato: contrato({ fim }) })).toEqual(['renovacao_proxima']);
    expect(tipos({ contrato: contrato({ fim }), limites: ajustados })).toEqual([]);
  });

  it('não abre sem o item no padrão nem sem as fontes do motor', () => {
    const fim = diaDeTeste('2026-12-31');
    expect(tipos({ contrato: contrato({ fim }), limites: { ...LIMITES, renovacao: null } })).toEqual([]);
    expect(tipos(null)).toEqual([]);
  });
});

describe('D-191 · D-1035 · visita fora da frequência contratada', () => {
  it('abre quando a última visita concluída passou do intervalo da frequência mais a tolerância', () => {
    expect(alertas({ ultimaVisitaConcluida: diaDeTeste('2026-11-01') })).toEqual([
      {
        tipo: 'visita_fora_da_frequencia',
        origemId: 'contrato-1',
        gravidade: 'atencao',
        titulo: 'Visita fora da frequência contratada',
        detalhe:
          'Última visita concluída em 01/11/2026; a frequência mensal pede uma visita a cada 30 dias, com tolerância de 7 dias',
      },
    ]);
    expect(tipos({ ultimaVisitaConcluida: diaDeTeste('2026-11-02') })).toEqual([]);
  });

  it('usa o intervalo de cada frequência', () => {
    const semanal = contrato({ frequencia: 'semanal' });
    expect(tipos({ contrato: semanal, ultimaVisitaConcluida: diaDeTeste('2026-11-24') })).toEqual([
      'visita_fora_da_frequencia',
    ]);
    expect(tipos({ contrato: semanal, ultimaVisitaConcluida: diaDeTeste('2026-11-25') })).toEqual([]);
    const bimestral = contrato({ frequencia: 'bimestral' });
    expect(tipos({ contrato: bimestral, ultimaVisitaConcluida: diaDeTeste('2026-10-03') })).toEqual([]);
  });

  it('sem visita concluída, conta desde o início do contrato', () => {
    const recente = contrato({ inicio: diaDeTeste('2026-11-20') });
    expect(tipos({ contrato: recente, ultimaVisitaConcluida: null })).toEqual([]);
    const antigo = contrato({ inicio: diaDeTeste('2026-10-01') });
    expect(alertas({ contrato: antigo, ultimaVisitaConcluida: null })[0]?.detalhe).toBe(
      'Nenhuma visita concluída desde o início do contrato, em 01/10/2026; a frequência mensal pede uma visita a cada 30 dias, com tolerância de 7 dias',
    );
    expect(tipos({ contrato: antigo, ultimaVisitaConcluida: diaDeTeste('2026-09-01') })).toEqual([
      'visita_fora_da_frequencia',
    ]);
  });

  it('fecha quando entra visita concluída e não abre sem contrato vigente', () => {
    expect(tipos({ ultimaVisitaConcluida: HOJE })).toEqual([]);
    expect(tipos({ contrato: null, ultimaVisitaConcluida: null })).toEqual([]);
    expect(tipos({ contrato: contrato({ inicio: diaDeTeste('2027-01-01') }), ultimaVisitaConcluida: null })).toEqual(
      [],
    );
  });

  it('sem frequência da fazenda no contrato, só a frequência deixa de abrir', () => {
    const semFrequencia = contrato({ frequencia: null, fim: diaDeTeste('2026-12-31') });
    expect(tipos({ contrato: semFrequencia, ultimaVisitaConcluida: null })).toEqual(['renovacao_proxima']);
  });

  it('respeita o ajuste do consultor e não abre sem o item no padrão', () => {
    const antiga = diaDeTeste('2026-11-01');
    const ajustados = aplicarAjustesDaRotina(LIMITES, { 'frequencia.tolerancia_dias': 10 });
    expect(tipos({ ultimaVisitaConcluida: antiga, limites: ajustados })).toEqual([]);
    expect(tipos({ ultimaVisitaConcluida: antiga, limites: { ...LIMITES, frequencia: null } })).toEqual([]);
  });
});

describe('D-193 · D-1035 · limites da rotina lidos do padrão de alertas', () => {
  it('lê os dois itens novos sem depender dos limites de mortalidade e estoque', () => {
    expect(
      limitesDaRotinaDoPadrao({
        tipo: 'alertas',
        itens: [
          { id: 'renovacao', limite: 'faltam 90 dias' },
          { id: 'visita-fora-da-frequencia', limite: 'tolerância de 7 dias' },
        ],
      }),
    ).toEqual(LIMITES);
    expect(
      limitesDaRotinaDoPadrao({ tipo: 'alertas', itens: [{ id: 'renovacao', limite: 'faltam 60 dias' }] }),
    ).toEqual({
      renovacao: { dias: 60 },
      frequencia: null,
    });
    expect(limitesDaRotinaDoPadrao({ tipo: 'alertas', itens: [] })).toEqual(SEM_LIMITES_DA_ROTINA);
    expect(limitesDaRotinaDoPadrao({ tipo: 'saude' })).toEqual(SEM_LIMITES_DA_ROTINA);
  });

  it('aplica só ajustes válidos e não liga regra que o padrão não traz', () => {
    expect(
      aplicarAjustesDaRotina(LIMITES, { 'renovacao.dias': 0, 'frequencia.tolerancia_dias': 0, desconhecido: 5 }),
    ).toEqual({ renovacao: { dias: 90 }, frequencia: { toleranciaDias: 0 } });
    expect(aplicarAjustesDaRotina(SEM_LIMITES_DA_ROTINA, { 'renovacao.dias': 30 })).toEqual(SEM_LIMITES_DA_ROTINA);
  });
});
