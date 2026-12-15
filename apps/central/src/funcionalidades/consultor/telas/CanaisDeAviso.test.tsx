import { sucesso } from '@central/dominio';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';
import { consultorDeExemplo } from '../../../app/composicaoDeExemplo';

function abrirNotificacoesDoBanco(leituraDosServicos: 'confirma' | 'falha') {
  abrirComoPapel('consultor', '/notificacoes', {
    flags: CENTRAL_COMPLETA,
    acesso: { leituraDosServicos },
    consultor: {
      ...consultorDeExemplo,
      leitores: {
        ...consultorDeExemplo.leitores,
        lerNotificacoes: () => Promise.resolve(sucesso({ origem: 'banco' as const, avisos: [] })),
      },
    },
  });
}

describe('D4 · T-112 · os canais de aviso só prometem o que foi confirmado', () => {
  it('com a leitura dos serviços confirmada, a tela cita o e-mail ligado', async () => {
    abrirNotificacoesDoBanco('confirma');
    expect(await screen.findByText('Avisos dentro da Central e por e-mail.')).toBeTruthy();
  });

  it('quando a leitura dos serviços falha, a tela diz que não confirmou os canais e não promete e-mail', async () => {
    abrirNotificacoesDoBanco('falha');
    const aviso = await screen.findByText('Avisos dentro da Central. Não foi possível confirmar os canais externos.');
    const cartao = aviso.closest('section');
    if (!(cartao instanceof HTMLElement)) throw new Error('O cartão de canais não está na tela.');
    expect(within(cartao).getByRole('heading', { name: 'Canais de aviso' })).toBeTruthy();
    expect(within(cartao).queryByText(/por e-mail/)).toBeNull();
  });
});
