import { describe, expect, it } from 'vitest';
import type { PapelNaEquipeMaxima } from '@central/dominio';
import { criarAutenticadorEmMemoria, criarLeitorDePapeisEmMemoria } from '../../testes/emMemoria.ts';
import type { ErroDeEntrarComEmail, FalhaDeConexao } from '../portas.ts';
import { criarEntrarNaCentral } from './entrarNaCentral.ts';

const CONSULTOR = { usuarioId: 'usuario-consultor', email: 'consultor@maxima.test', senha: 'senha-do-consultor' };
const ADMIN_DA_FAZENDA = { usuarioId: 'usuario-admin', email: 'admin@serradourada.test', senha: 'senha-do-admin' };

type Cenario = {
  readonly papeis?: Readonly<Record<string, ReadonlyArray<PapelNaEquipeMaxima>>>;
  readonly falhaAoEntrar?: ErroDeEntrarComEmail;
  readonly falhaAoLerPapeis?: FalhaDeConexao;
};

function montarCenario(cenario: Cenario = {}) {
  const autenticador = criarAutenticadorEmMemoria({
    contas: [CONSULTOR, ADMIN_DA_FAZENDA],
    ...(cenario.falhaAoEntrar === undefined ? {} : { falhaAoEntrar: cenario.falhaAoEntrar }),
  });
  const entrarNaCentral = criarEntrarNaCentral({
    autenticador,
    papeis: criarLeitorDePapeisEmMemoria(
      cenario.papeis ?? { [CONSULTOR.usuarioId]: ['consultor'] },
      cenario.falhaAoLerPapeis,
    ),
  });
  return { autenticador, entrarNaCentral };
}

describe('D-832 · D-910 · T-002 · entrar na Central com o e-mail e a senha do app atual', () => {
  it('o consultor entra com o e-mail e a senha que já usa e tem o acesso liberado', async () => {
    const { entrarNaCentral, autenticador } = montarCenario();

    const resultado = await entrarNaCentral({ email: CONSULTOR.email, senha: CONSULTOR.senha });

    expect(resultado).toEqual({ ok: true, valor: { tipo: 'liberado', papeis: ['consultor'] } });
    expect(autenticador.estadoAtual()).toEqual({ tipo: 'ativa', sessao: { usuarioId: CONSULTOR.usuarioId } });
  });

  it('o e-mail digitado com espaços nas pontas ainda entra', async () => {
    const { entrarNaCentral } = montarCenario();

    const resultado = await entrarNaCentral({ email: `  ${CONSULTOR.email} `, senha: CONSULTOR.senha });

    expect(resultado.ok).toBe(true);
  });

  it('senha errada devolve credenciais inválidas e não abre sessão', async () => {
    const { entrarNaCentral, autenticador } = montarCenario();

    const resultado = await entrarNaCentral({ email: CONSULTOR.email, senha: 'outra-senha' });

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'credenciais_invalidas' } });
    expect(autenticador.estadoAtual()).toEqual({ tipo: 'sem_sessao' });
  });

  it('T-009 · quem não tem papel na equipe Máxima entra, mas o acesso é pelo app atual', async () => {
    const { entrarNaCentral } = montarCenario();

    const resultado = await entrarNaCentral({ email: ADMIN_DA_FAZENDA.email, senha: ADMIN_DA_FAZENDA.senha });

    expect(resultado).toEqual({ ok: true, valor: { tipo: 'pelo_app_atual' } });
  });

  it('sem conexão ao entrar, devolve sem_conexao', async () => {
    const { entrarNaCentral } = montarCenario({ falhaAoEntrar: { codigo: 'sem_conexao' } });

    const resultado = await entrarNaCentral({ email: CONSULTOR.email, senha: CONSULTOR.senha });

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
  });

  it('se a leitura dos papéis falha depois de entrar, devolve a falha em vez de liberar', async () => {
    const { entrarNaCentral } = montarCenario({ falhaAoLerPapeis: { codigo: 'falha_no_servidor' } });

    const resultado = await entrarNaCentral({ email: CONSULTOR.email, senha: CONSULTOR.senha });

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'falha_no_servidor' } });
  });
});
