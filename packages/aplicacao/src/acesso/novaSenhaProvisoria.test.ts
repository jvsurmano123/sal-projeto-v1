import { describe, expect, it } from 'vitest';
import { paraInstante, type AlcanceDaPessoaSemEmail, type UsuarioParaAutorizar } from '@central/dominio';
import { criarGerarNovaSenhaProvisoria } from './casos-de-uso/pessoasSemEmail.ts';
import type { RepositorioDePessoasSemEmail } from './pessoasSemEmail.ts';
import { criarRelogioEmMemoria } from '../testes/emMemoria.ts';

const FAZENDA_A = 'fazenda-a';
const ADMIN_DA_A: UsuarioParaAutorizar = {
  id: 'admin-da-a',
  equipeMaxima: [],
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA_A, perfil: 'admin', retiros: [] }],
};
const OK = { ok: true as const, valor: null };

function cenario(alcance: AlcanceDaPessoaSemEmail) {
  const passos: string[] = [];
  const pessoas = {
    criar: () => Promise.resolve(OK),
    trocarCodigo: () => {
      passos.push('codigo');
      return Promise.resolve(OK);
    },
    consumirCodigo: () => Promise.resolve(OK),
    lerPessoa: () =>
      Promise.resolve({
        ok: true as const,
        valor: {
          usuarioId: 'pessoa-das-duas',
          fazendaId: FAZENDA_A,
          nome: 'Zé',
          nomeDeUsuario: 'ze',
          emailInterno: 'ze@sem-email.central.invalid',
          perfil: 'vaqueiro' as const,
          retiros: [],
        },
      }),
    lerAlcance: () => Promise.resolve({ ok: true as const, valor: alcance }),
  } satisfies RepositorioDePessoasSemEmail;
  const contas = {
    criarConta: () => Promise.resolve({ ok: true as const, valor: 'pessoa-das-duas' }),
    entrar: () => Promise.resolve({ ok: true as const, valor: 'pessoa-das-duas' }),
    desfazerConta: () => Promise.resolve(),
    atualizarSenha: () => {
      passos.push('senha');
      return Promise.resolve(OK);
    },
    encerrarSessoes: () => {
      passos.push('sessoes');
      return Promise.resolve(OK);
    },
  };
  const cofre = {
    sortearSenha: () => Promise.resolve('senha-sorteada-longa'),
    sortearCodigo: () => '654321',
    resumirCodigo: (codigo: string) => Promise.resolve(`hash:${codigo}`),
    resumirRede: (rede: string) => Promise.resolve(`rede:${rede}`),
  };
  const relogio = criarRelogioEmMemoria(paraInstante(Date.parse('2026-12-15T12:00:00.000Z')));
  const gerar = criarGerarNovaSenhaProvisoria({ pessoas, contas, cofre, relogio });
  return { passos, gerar: () => gerar(ADMIN_DA_A, { fazendaId: FAZENDA_A, usuarioId: 'pessoa-das-duas' }) };
}

describe('B3 · revisão do PR 634 · a nova senha provisória não toma a conta em outra fazenda', () => {
  it('pessoa também ligada à fazenda B: o admin da A é recusado e nenhuma senha muda', async () => {
    const { passos, gerar } = cenario({ ativa: true, emOutraFazenda: true, daEquipeMaxima: false });

    const resultado = await gerar();

    expect(resultado.ok ? 'ok' : resultado.erro.codigo).toBe('pessoa_em_outra_fazenda');
    expect(passos).toEqual([]);
  });

  it('alvo da equipe Máxima com linha em usuario_fazenda: recusa e nenhuma senha muda', async () => {
    const { passos, gerar } = cenario({ ativa: true, emOutraFazenda: false, daEquipeMaxima: true });

    const resultado = await gerar();

    expect(resultado.ok ? 'ok' : resultado.erro.codigo).toBe('pessoa_da_equipe_maxima');
    expect(passos).toEqual([]);
  });

  it('pessoa inativa: recusa e nenhuma senha muda', async () => {
    const { passos, gerar } = cenario({ ativa: false, emOutraFazenda: false, daEquipeMaxima: false });

    const resultado = await gerar();

    expect(resultado.ok ? 'ok' : resultado.erro.codigo).toBe('pessoa_inativa');
    expect(passos).toEqual([]);
  });

  it('pessoa ativa só nesta fazenda: troca a senha, encerra as sessões e gera o código', async () => {
    const { passos, gerar } = cenario({ ativa: true, emOutraFazenda: false, daEquipeMaxima: false });

    const resultado = await gerar();

    expect(resultado.ok && resultado.valor.codigo).toBe('654321');
    expect(passos).toEqual(['senha', 'sessoes', 'codigo']);
  });
});
