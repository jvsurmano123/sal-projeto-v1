import { describe, expect, it } from 'vitest';
import { alertasDaRotina, type AlertaLido } from './alertasDaRotina.ts';
import { alertasLidos } from './leitorDosAlertas.ts';

const ALERTAS: readonly AlertaLido[] = [
  {
    id: 'a1',
    tipo: 'fazenda_sem_lancamentos',
    gravidade: 'atencao',
    titulo: 'Fazenda sem lançamentos',
    detalhe: 'Nenhum lançamento há mais de 5 dias',
  },
  {
    id: 'a2',
    tipo: 'acao_vencida',
    gravidade: 'critico',
    titulo: 'Ação vencida · Trocar boia',
    detalhe: 'Venceu em 25/11/2026',
  },
];

describe('T-262 · D-190 · alertas lidos do banco', () => {
  it('traduz a gravidade do banco e junta título e detalhe', () => {
    expect(alertasDaRotina(ALERTAS).alertas).toEqual([
      {
        id: 'a1',
        gravidade: 'warning',
        rotulo: 'Atenção',
        texto: 'Fazenda sem lançamentos: Nenhum lançamento há mais de 5 dias',
        acoes: ['Criar ação', 'Dispensar com motivo'],
      },
      {
        id: 'a2',
        gravidade: 'danger',
        rotulo: 'Crítico',
        texto: 'Ação vencida · Trocar boia: Venceu em 25/11/2026',
        acoes: ['Criar ação', 'Dispensar com motivo'],
      },
    ]);
  });

  it('sem alerta aberto a tela fica vazia', () => {
    expect(alertasDaRotina([])).toEqual({ alertas: [] });
  });
});

describe('T-262 · leitura da linha de alerta', () => {
  it('mantém tipo e gravidade conhecidos e descarta o resto', () => {
    const lidos = alertasLidos([
      {
        id: 'a1',
        tipo: 'acao_vencida',
        gravidade: 'critico',
        titulo: 'Ação vencida',
        detalhe: 'Venceu ontem',
      },
      {
        id: 'a2',
        tipo: 'tipo_novo',
        gravidade: 'critico',
        titulo: 'Ignorar',
        detalhe: 'Sem regra',
      },
      {
        id: 'a3',
        tipo: 'acao_vencida',
        gravidade: 'desconhecida',
        titulo: 'Ignorar',
        detalhe: 'Sem gravidade',
      },
    ]);
    expect(lidos).toEqual([
      { id: 'a1', tipo: 'acao_vencida', gravidade: 'critico', titulo: 'Ação vencida', detalhe: 'Venceu ontem' },
    ]);
  });
});
