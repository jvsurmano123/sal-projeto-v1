import { sucesso } from '@central/dominio';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import { consultorDeExemplo } from '../../../app/composicaoDeExemplo';
import type { NotificacoesDoConsultor } from '../tipos.ts';

const CHAMADO_ID = '0190f3a2-7c4e-7a10-9b1d-0000000000c1';

const NOTIFICACOES: NotificacoesDoConsultor = {
  origem: 'banco',
  avisos: [
    {
      id: 'aviso-1',
      gravidade: 'info',
      titulo: 'O suporte respondeu o seu chamado',
      texto: 'A tela de despesas não abre.',
      quando: '11/12 14:30',
      lida: 'nao',
      chamadoId: CHAMADO_ID,
    },
    {
      id: 'aviso-2',
      gravidade: 'warning',
      titulo: 'Visita atrasada',
      texto: 'Fazenda Exemplo',
      quando: '10/12 08:00',
      lida: 'nao',
    },
  ],
};

describe('D-999 · E15 · o aviso da resposta do suporte abre o chamado', () => {
  it('só o aviso de resposta_do_suporte mostra "Ver resposta", que leva ao ?chamado=<id>', async () => {
    const { roteador } = abrirComoPapel('consultor', '/notificacoes', {
      flags: CENTRAL_COMPLETA,
      consultor: {
        ...consultorDeExemplo,
        leitores: { ...consultorDeExemplo.leitores, lerNotificacoes: () => Promise.resolve(sucesso(NOTIFICACOES)) },
      },
    });
    const links = await screen.findAllByRole('link', { name: /^Ver resposta/u });
    expect(links).toHaveLength(1);
    fireEvent.click(links[0] ?? document.body);
    expect(roteador.state.location.pathname).toBe('/notificacoes');
    expect(roteador.state.location.search).toBe(`?chamado=${CHAMADO_ID}`);
  });
});
