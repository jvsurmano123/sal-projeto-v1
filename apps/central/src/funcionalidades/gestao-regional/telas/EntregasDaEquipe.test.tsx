import { sucesso } from '@central/dominio';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import type { ConsultorDaEquipe, EquipeDeExemplo } from '../tipos.ts';

const CONSULTORA: ConsultorDaEquipe = {
  id: 'a',
  nome: 'Consultora A',
  iniciais: 'CA',
  detalhe: '2 clientes',
  visitasFeitas: 3,
  visitasContratadas: 4,
  entregasEmDia: 1,
  entregasPrevistas: 3,
  entregasVencidas: 3,
  alertas: 0,
  clientesNoVermelho: 0,
  horas: null,
  capacidade: null,
  situacao: 'sem_base',
  visitasDaSemana: 1,
  entregasAVencer: 2,
};

function equipe(parcial: Partial<EquipeDeExemplo>): EquipeDeExemplo {
  return {
    origem: 'banco',
    regiao: 'Região X',
    periodo: 'dezembro 2026',
    clientes: 2,
    visitasAtrasadas: 0,
    entregasAlvo: null,
    entregasPercentual: 33,
    clientesNoVermelho: 0,
    renovacoesEm60Dias: 0,
    cargaMedia: null,
    consultoresAcimaDaCapacidade: null,
    consultores: [CONSULTORA],
    ...parcial,
  };
}

function abrir(lida: EquipeDeExemplo) {
  abrirComoPapel('gestor', '/gestao/equipe', {
    flags: CENTRAL_COMPLETA,
    regiao: { lerEquipe: () => Promise.resolve(sucesso(lida)) },
  });
}

describe('T-300 · D-1040 · entregas em dia lidas do banco', () => {
  it('mostra o percentual, o "X de Y" e diz que o alvo não tem base no padrão', async () => {
    abrir(equipe({}));
    expect(await screen.findByText('33%')).toBeTruthy();
    expect(screen.getByText('1 de 3 vencidas · 3 previstas · alvo sem base')).toBeTruthy();
    expect(screen.queryByText('Entregas ainda não lidas do banco')).toBeNull();
  });

  it('sem entrega prevista no mês, não inventa percentual', async () => {
    abrir(
      equipe({ entregasPercentual: null, consultores: [{ ...CONSULTORA, entregasEmDia: 0, entregasPrevistas: 0 }] }),
    );
    expect(await screen.findByText('Nenhuma entrega prevista no mês')).toBeTruthy();
  });

  it('com previstas e nenhuma vencida, o percentual fica sem base e diz quantas estão previstas', async () => {
    abrir(
      equipe({
        entregasPercentual: null,
        consultores: [{ ...CONSULTORA, entregasEmDia: 0, entregasVencidas: 0, entregasPrevistas: 3 }],
      }),
    );
    expect(await screen.findByText('Nenhuma entrega vencida no mês · 3 previstas')).toBeTruthy();
  });
});
