import type { AlertaDaFazenda } from '@central/dominio';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';

const BASE: AlertaDaFazenda = {
  id: 'alerta-sem-lancamento',
  fazendaId: 'fazenda-exemplo',
  versao: 1,
  tipo: 'fazenda_sem_lancamentos',
  gravidade: 'critico',
  titulo: 'Fazenda sem lançamentos',
  detalhe: 'Há 6 dias',
  abertoEm: '2026-12-01T12:00:00Z',
  situacao: 'aberto',
  justificativa: null,
  tratadoPor: null,
  tratadoEm: null,
};

const RELATORIO: AlertaDaFazenda = {
  ...BASE,
  id: 'alerta-relatorio',
  tipo: 'relatorio_atrasado',
  gravidade: 'atencao',
  titulo: 'Relatório da visita atrasado',
  detalhe: 'Visita concluída em 01/12/2026; o relatório vencia em 08/12/2026, 7 dias depois da visita',
};

const FECHAMENTO_TRATADO: AlertaDaFazenda = {
  ...BASE,
  id: 'alerta-fechamento',
  tipo: 'fechamento_atrasado',
  gravidade: 'atencao',
  titulo: 'Fechamento do mês atrasado',
  situacao: 'tratado',
};

async function cartaoDasEntregas(): Promise<HTMLElement> {
  const titulo = await screen.findByRole('heading', { name: 'Entregas atrasadas' });
  const cartao = titulo.closest('section');
  if (cartao === null) throw new Error('O cartão de entregas atrasadas sumiu.');
  return cartao;
}

describe('D2.5 · D-1040 · T-100 · entregas atrasadas no meu dia', () => {
  it('mostra o relatório atrasado com o detalhe do prazo e deixa de fora o outro alerta e o já tratado', async () => {
    abrirComoPapel('consultor', '/meu-dia', {
      flags: CENTRAL_COMPLETA,
      gestao: { visitas: [], acoes: [], alertas: [BASE, RELATORIO, FECHAMENTO_TRATADO] },
    });
    const cartao = within(await cartaoDasEntregas());
    expect(cartao.getByText('Relatório da visita atrasado')).toBeTruthy();
    expect(cartao.getByText(RELATORIO.detalhe)).toBeTruthy();
    expect(cartao.getByText('Atrasada')).toBeTruthy();
    expect(cartao.queryByText('Fazenda sem lançamentos')).toBeNull();
    expect(cartao.queryByText('Fechamento do mês atrasado')).toBeNull();
  });

  it('sem entrega atrasada o cartão diz que não há nenhuma', async () => {
    abrirComoPapel('consultor', '/meu-dia', {
      flags: CENTRAL_COMPLETA,
      gestao: { visitas: [], acoes: [], alertas: [BASE] },
    });
    expect(within(await cartaoDasEntregas()).getByText('Nenhuma entrega atrasada.')).toBeTruthy();
  });
});
