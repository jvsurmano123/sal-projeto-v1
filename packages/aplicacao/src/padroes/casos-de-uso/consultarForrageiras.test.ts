import { describe, expect, it } from 'vitest';
import { diaDeTeste } from '@central/dominio/testes';
import { criarLeitorDeForrageirasEmMemoria } from '../../testes/padroesEmMemoria.ts';
import { montarCenarioDosPadroes, publicarPadraoDoNucleo } from '../../testes/cenarioDosPadroes.ts';
import { criarConsultarForrageiras } from './consultarForrageiras.ts';
import type { TabelaDeForrageirasPublicada } from '../portas.ts';

const BRAQUIARAO = {
  nome: 'Braquiarão (Marandu)',
  descricao: 'Brachiaria brizantha · Bra',
  parametros: {
    producaoPotencial: 11_000,
    diferimento: 6_500,
    densidadeEmKgMsPorCm: 90,
    diasDeSafra: 150,
    alturas: { entradaEmCm: 45, saidaEmCm: 25 },
  },
} as const;

const ANGOLA_INVALIDA = {
  nome: 'Angola',
  descricao: 'Brachiaria mutica · sem altura',
  parametros: { ...BRAQUIARAO.parametros, diferimento: 12_000, alturas: 'sem_altura' },
} as const;

const TABELA_V4: TabelaDeForrageirasPublicada = {
  versao: 4,
  vigenteDesde: diaDeTeste('2026-07-15'),
  forrageiras: [BRAQUIARAO, ANGOLA_INVALIDA],
};

async function montar(tabela?: TabelaDeForrageirasPublicada) {
  const cenario = montarCenarioDosPadroes();
  await publicarPadraoDoNucleo(cenario);
  const forrageiras = criarLeitorDeForrageirasEmMemoria(tabela);
  return {
    cenario,
    forrageiras,
    consultarForrageiras: criarConsultarForrageiras({ padroes: cenario.padroes, forrageiras }),
  };
}

describe('D-913 · D-911 · consultarForrageiras: tabela por forrageira com o suporte calculado', () => {
  it('calcula o suporte águas · seca do braquiarão com a OF do padrão de manejo vigente (caso dourado CD-03)', async () => {
    const { consultarForrageiras } = await montar(TABELA_V4);

    const consultado = await consultarForrageiras();

    if (!consultado.ok) throw new Error('consulta falhou');
    expect(consultado.valor).toMatchObject({ versao: 4, vigenteDesde: '2026-07-15', versaoDoManejo: 1 });
    const suporte = consultado.valor.linhas[0]?.suporte;
    if (suporte === undefined || suporte === 'sem_suporte') throw new Error('braquiarão sem suporte');
    expect([Math.round(suporte.nasAguas), Math.round(suporte.naSeca)]).toEqual([600, 605]);
  });

  it('forrageira com número inválido aparece sem suporte, sem derrubar a tabela', async () => {
    const { consultarForrageiras } = await montar(TABELA_V4);

    const consultado = await consultarForrageiras();

    expect(consultado.ok && consultado.valor.linhas[1]?.suporte).toBe('sem_suporte');
  });

  it('recusa antes de a tabela de forrageiras ter versão publicada', async () => {
    const { consultarForrageiras } = await montar();

    expect(await consultarForrageiras()).toEqual({ ok: false, erro: { codigo: 'forrageiras_sem_versao_publicada' } });
  });

  it('recusa quando o padrão de manejo não tem versão publicada', async () => {
    const cenario = montarCenarioDosPadroes();
    const consultarForrageiras = criarConsultarForrageiras({
      padroes: cenario.padroes,
      forrageiras: criarLeitorDeForrageirasEmMemoria(TABELA_V4),
    });

    expect(await consultarForrageiras()).toEqual({ ok: false, erro: { codigo: 'padrao_sem_versao_publicada' } });
  });

  it('devolve a falha de conexão ao ler as forrageiras', async () => {
    const { consultarForrageiras, forrageiras } = await montar(TABELA_V4);
    forrageiras.falharAoLer({ codigo: 'sem_conexao' });

    expect(await consultarForrageiras()).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
  });
});
