import { describe, expect, it } from 'vitest';
import { paraInstante, type Instante } from '@central/dominio';
import {
  criarAutenticadorEmMemoria,
  criarRelogioEmMemoria,
  criarLeitorDePapeisEmMemoria,
} from '../../testes/emMemoria.ts';
import {
  criarConfiancaEmMemoria,
  criarSegundoFatorEmMemoria,
  type OpcoesDoSegundoFatorEmMemoria,
} from '../../testes/segundoFatorEmMemoria.ts';
import type { EstadoDaSessao, FalhaDeConexao } from '../portas.ts';
import { criarVerificarAcessoACentral } from './verificarAcessoACentral.ts';

const DIRETORIA_TECNICA = 'usuario-diretoria-tecnica';
const CONSULTOR = 'usuario-consultor';
const VAQUEIRO = 'usuario-vaqueiro';
const AGORA = paraInstante(Date.parse('2026-12-02T15:00:00Z'));
const HORA = 3_600_000;

type Cenario = {
  readonly falhaAoLerPapeis?: FalhaDeConexao;
  readonly segundoFator?: Omit<OpcoesDoSegundoFatorEmMemoria, 'relogio'>;
  readonly confiancas?: Readonly<Record<string, Instante>>;
};

const SEGUNDO_FATOR_CONFIRMADO = { autenticadorConfirmado: true, confirmadoEm: paraInstante(AGORA - HORA) } as const;

function montarCenario(estadoInicial: EstadoDaSessao, cenario: Cenario = {}) {
  const relogio = criarRelogioEmMemoria(AGORA);
  const autenticador = criarAutenticadorEmMemoria({ contas: [], estadoInicial });
  const verificarAcessoACentral = criarVerificarAcessoACentral({
    autenticador,
    papeis: criarLeitorDePapeisEmMemoria(
      { [DIRETORIA_TECNICA]: ['diretoria_tecnica'], [CONSULTOR]: ['consultor'] },
      cenario.falhaAoLerPapeis,
    ),
    segundoFator: criarSegundoFatorEmMemoria({ relogio, ...(cenario.segundoFator ?? SEGUNDO_FATOR_CONFIRMADO) }),
    confianca: criarConfiancaEmMemoria(cenario.confiancas),
    relogio,
  });
  return { autenticador, verificarAcessoACentral };
}

function sessaoDe(usuarioId: string): EstadoDaSessao {
  return { tipo: 'ativa', sessao: { usuarioId } };
}

describe('D-732 · D-910 · T-009 · conferir o acesso antes de abrir uma página da Central', () => {
  it('sem sessão, pede para entrar', async () => {
    const { verificarAcessoACentral } = montarCenario({ tipo: 'sem_sessao' });

    expect(await verificarAcessoACentral()).toEqual({ ok: true, valor: { tipo: 'sem_sessao' } });
  });

  it('com sessão da diretoria técnica e segundo fator confirmado, libera com o papel dela', async () => {
    const { verificarAcessoACentral } = montarCenario(sessaoDe(DIRETORIA_TECNICA));

    expect(await verificarAcessoACentral()).toEqual({
      ok: true,
      valor: { tipo: 'liberado', papeis: ['diretoria_tecnica'] },
    });
  });

  it('com sessão de quem é só da fazenda, o acesso é pelo app atual, sem pedir segundo fator', async () => {
    const { verificarAcessoACentral } = montarCenario(sessaoDe(VAQUEIRO), {
      segundoFator: { autenticadorConfirmado: false },
    });

    expect(await verificarAcessoACentral()).toEqual({ ok: true, valor: { tipo: 'pelo_app_atual' } });
  });

  it('sessão expirada é avisada uma vez; na próxima conferência já é sem sessão', async () => {
    const { verificarAcessoACentral } = montarCenario({ tipo: 'expirada' });

    expect(await verificarAcessoACentral()).toEqual({ ok: true, valor: { tipo: 'sessao_expirada' } });
    expect(await verificarAcessoACentral()).toEqual({ ok: true, valor: { tipo: 'sem_sessao' } });
  });

  it('sessão que não dá para renovar por falta de conexão devolve a falha, sem pedir para entrar', async () => {
    const { verificarAcessoACentral } = montarCenario({ tipo: 'sem_conexao' });

    expect(await verificarAcessoACentral()).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
  });

  it('sem conexão para ler os papéis, devolve a falha', async () => {
    const { verificarAcessoACentral } = montarCenario(sessaoDe(DIRETORIA_TECNICA), {
      falhaAoLerPapeis: { codigo: 'sem_conexao' },
    });

    expect(await verificarAcessoACentral()).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
  });
});

describe('D-740 · T-004 · diretoria técnica e consultor não passam do login sem o segundo fator', () => {
  it.each([DIRETORIA_TECNICA, CONSULTOR])(
    '%s sem app autenticador ligado precisa configurar antes de entrar',
    async (usuarioId) => {
      const { verificarAcessoACentral } = montarCenario(sessaoDe(usuarioId), {
        segundoFator: { autenticadorConfirmado: false },
      });

      expect(await verificarAcessoACentral()).toEqual({
        ok: true,
        valor: { tipo: 'segundo_fator', etapa: 'configurar' },
      });
    },
  );

  it.each([DIRETORIA_TECNICA, CONSULTOR])(
    '%s com autenticador ligado e sessão só com a senha precisa digitar o código',
    async (usuarioId) => {
      const { verificarAcessoACentral } = montarCenario(sessaoDe(usuarioId), {
        segundoFator: { autenticadorConfirmado: true },
      });

      expect(await verificarAcessoACentral()).toEqual({
        ok: true,
        valor: { tipo: 'segundo_fator', etapa: 'pedir_codigo' },
      });
    },
  );

  it('confirmado há mais de 12 horas sem confiar no aparelho, pede o código de novo', async () => {
    const { verificarAcessoACentral } = montarCenario(sessaoDe(CONSULTOR), {
      segundoFator: { autenticadorConfirmado: true, confirmadoEm: paraInstante(AGORA - 13 * HORA) },
    });

    expect(await verificarAcessoACentral()).toEqual({
      ok: true,
      valor: { tipo: 'segundo_fator', etapa: 'pedir_codigo' },
    });
  });

  it('confirmado há mais de 12 horas num aparelho de confiança, libera', async () => {
    const { verificarAcessoACentral } = montarCenario(sessaoDe(CONSULTOR), {
      segundoFator: { autenticadorConfirmado: true, confirmadoEm: paraInstante(AGORA - 13 * HORA) },
      confiancas: { [CONSULTOR]: paraInstante(AGORA + HORA) },
    });

    expect(await verificarAcessoACentral()).toEqual({ ok: true, valor: { tipo: 'liberado', papeis: ['consultor'] } });
  });

  it('sem conexão para conferir o segundo fator, devolve a falha em vez de liberar', async () => {
    const { verificarAcessoACentral } = montarCenario(sessaoDe(CONSULTOR), {
      segundoFator: { falhaAoLer: { codigo: 'sem_conexao' } },
    });

    expect(await verificarAcessoACentral()).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
  });
});
