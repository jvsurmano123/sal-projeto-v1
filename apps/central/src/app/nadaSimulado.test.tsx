import { falha, sucesso } from '@central/dominio';
import { fireEvent, screen } from '@testing-library/react';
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

  it('o selo Dados de exemplo aparece só quando a origem é exemplo', async () => {
    abrirComoPapel('consultor', '/perfil', {
      flags: CENTRAL_COMPLETA,
      consultor: {
        ...consultorDeExemplo,
        leitores: {
          ...consultorDeExemplo.leitores,
          lerPerfil: () =>
            Promise.resolve(
              sucesso({
                origem: 'banco' as const,
                nome: 'Renata Alves',
                iniciais: 'RA',
                funcao: 'Consultora',
                pendentes: null,
              }),
            ),
        },
      },
    });

    expect(await screen.findByRole('heading', { level: 1, name: 'Perfil e preferências' })).toBeTruthy();
    expect(screen.queryByText('Dados de exemplo')).toBeNull();
  });

  it('o Custo de IA sem leitor real não mostra um mês fixo no topo', async () => {
    abrirComoPapel('diretoria', '/diretoria/custo-de-ia', {
      flags: CENTRAL_COMPLETA,
      exemplosDaGestao: {
        lerCustoDeIa: () =>
          Promise.resolve(falha({ codigo: 'indisponivel', motivo: 'O custo de IA ainda não vem do banco.' })),
      },
    });

    expect(await screen.findByText('O custo de IA ainda não vem do banco.')).toBeTruthy();
    expect(screen.getByText('Diretoria · todas as regiões')).toBeTruthy();
    expect(screen.queryByText(/novembro 2026/)).toBeNull();
  });

  it('a trilha real ainda sem versão publicada não finge concluir o artigo', async () => {
    abrirComoPapel('consultor', '/conhecimento', {
      flags: CENTRAL_COMPLETA,
      consultor: {
        ...consultorDeExemplo,
        leitores: {
          ...consultorDeExemplo.leitores,
          lerTrilha: () =>
            Promise.resolve(
              sucesso({
                origem: 'banco' as const,
                titulo: 'Formação do consultor Máxima',
                versaoId: null,
                modulos: [
                  { id: 'm1', titulo: 'Padrão Máxima de lotação', detalhe: '25 min', situacao: 'novo' as const },
                ],
              }),
            ),
        },
      },
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Marcar como concluído: Padrão Máxima de lotação' }));
    expect(screen.getByRole('alert').textContent).toBe('A trilha ainda não foi publicada: nada foi gravado.');
    expect(screen.queryByText(/Exemplo: nada foi gravado/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Marcar como concluído: Padrão Máxima de lotação' })).toBeTruthy();
  });
});
