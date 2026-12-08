import { falha } from '@central/dominio';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel, CENTRAL_COMPLETA } from './cenarioDeTeste';
import { consultorDeExemplo } from './composicaoDeExemplo';

const MOTIVO = 'A leitura do perfil ainda não vem do banco.';

describe('D-963 · D-982 · nada simulado: sem leitor real, a tela mostra Indisponível', () => {
  it('o Perfil do consultor mostra Indisponível com o motivo quando a porta não tem leitor real', async () => {
    abrirComoPapel('consultor', '/perfil', {
      flags: CENTRAL_COMPLETA,
      consultor: {
        ...consultorDeExemplo,
        leitores: {
          ...consultorDeExemplo.leitores,
          lerPerfil: () => Promise.resolve(falha({ codigo: 'indisponivel', motivo: MOTIVO })),
        },
      },
    });

    expect(await screen.findByText('Indisponível')).toBeTruthy();
    expect(screen.getByText(MOTIVO)).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
  });
});
