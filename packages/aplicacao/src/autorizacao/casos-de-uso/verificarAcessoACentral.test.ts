import { describe, expect, it } from 'vitest';
import { criarAutenticadorEmMemoria, criarLeitorDePapeisEmMemoria } from '../../testes/emMemoria.ts';
import type { EstadoDaSessao, FalhaDeConexao } from '../portas.ts';
import { criarVerificarAcessoACentral } from './verificarAcessoACentral.ts';

const DIRETORIA_TECNICA = 'usuario-diretoria-tecnica';
const VAQUEIRO = 'usuario-vaqueiro';

function montarCenario(estadoInicial: EstadoDaSessao, falhaAoLerPapeis?: FalhaDeConexao) {
  const autenticador = criarAutenticadorEmMemoria({ contas: [], estadoInicial });
  const verificarAcessoACentral = criarVerificarAcessoACentral({
    autenticador,
    papeis: criarLeitorDePapeisEmMemoria({ [DIRETORIA_TECNICA]: ['diretoria_tecnica'] }, falhaAoLerPapeis),
  });
  return { autenticador, verificarAcessoACentral };
}

describe('D-732 · D-910 · T-009 · conferir o acesso antes de abrir uma página da Central', () => {
  it('sem sessão, pede para entrar', async () => {
    const { verificarAcessoACentral } = montarCenario({ tipo: 'sem_sessao' });

    expect(await verificarAcessoACentral()).toEqual({ ok: true, valor: { tipo: 'sem_sessao' } });
  });

  it('com sessão da diretoria técnica, libera com o papel dela', async () => {
    const { verificarAcessoACentral } = montarCenario({ tipo: 'ativa', sessao: { usuarioId: DIRETORIA_TECNICA } });

    expect(await verificarAcessoACentral()).toEqual({
      ok: true,
      valor: { tipo: 'liberado', papeis: ['diretoria_tecnica'] },
    });
  });

  it('com sessão de quem é só da fazenda, o acesso é pelo app atual', async () => {
    const { verificarAcessoACentral } = montarCenario({ tipo: 'ativa', sessao: { usuarioId: VAQUEIRO } });

    expect(await verificarAcessoACentral()).toEqual({ ok: true, valor: { tipo: 'pelo_app_atual' } });
  });

  it('sessão expirada é avisada uma vez; na próxima conferência já é sem sessão', async () => {
    const { verificarAcessoACentral } = montarCenario({ tipo: 'expirada' });

    expect(await verificarAcessoACentral()).toEqual({ ok: true, valor: { tipo: 'sessao_expirada' } });
    expect(await verificarAcessoACentral()).toEqual({ ok: true, valor: { tipo: 'sem_sessao' } });
  });

  it('sem conexão para ler os papéis, devolve a falha', async () => {
    const { verificarAcessoACentral } = montarCenario(
      { tipo: 'ativa', sessao: { usuarioId: DIRETORIA_TECNICA } },
      { codigo: 'sem_conexao' },
    );

    expect(await verificarAcessoACentral()).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
  });
});
