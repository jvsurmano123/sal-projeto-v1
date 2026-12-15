import { describe, expect, it } from 'vitest';
import {
  criarGerarNovaSenhaProvisoria,
  criarPessoaSemEmail,
  criarPrimeiroAcesso,
  type AparelhoDoPrimeiroAcesso,
  type AvisoDeCincoErros,
  type ContasDaPessoaSemEmail,
  type DecisaoDoPrimeiroAcesso,
  type DecisorDoPrimeiroAcesso,
  type NotificadorDoDono,
  type PessoaSemEmail,
  type RepositorioDePessoasSemEmail,
  type SessoesDaPessoaSemEmail,
} from './index.ts';
import type { ContasDeAcesso } from './portas.ts';
import { paraInstante, type UsuarioParaAutorizar } from '@central/dominio';
import { criarRelogioEmMemoria } from '../testes/emMemoria.ts';

const FAZENDA = 'fazenda-1';
const DONO: UsuarioParaAutorizar = {
  id: 'dono',
  equipeMaxima: [],
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'admin', retiros: [] }],
};
const VAQUEIRO: UsuarioParaAutorizar = {
  id: 'vaqueiro',
  equipeMaxima: [],
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'vaqueiro', retiros: [] }],
};
const AGORA = '2026-12-09T12:00:00.000Z';

function cofreFalso() {
  return {
    sortearSenha: () => Promise.resolve('senha-provisoria-longa'),
    sortearCodigo: () => '123456',
    resumirCodigo: (codigo: string) => Promise.resolve(`hash:${codigo}`),
    resumirRede: (rede: string) => Promise.resolve(`rede:${rede}`),
  };
}

const APARELHO: AparelhoDoPrimeiroAcesso = { aparelhoId: 'aparelho-do-teste', agente: 'Navegador de teste' };

function repositorioFalso(perfilLido: PessoaSemEmail['perfil'] = 'vaqueiro') {
  const criadas: PessoaSemEmail[] = [];
  const consumidas: string[] = [];
  const aparelhos: AparelhoDoPrimeiroAcesso[] = [];
  const trocadas: string[] = [];
  const expiracoes: string[] = [];
  const repo = {
    criar: (pedido: { readonly pessoa: PessoaSemEmail; readonly expiraEm: string }) => {
      criadas.push(pedido.pessoa);
      expiracoes.push(pedido.expiraEm);
      return Promise.resolve({ ok: true as const, valor: null });
    },
    trocarCodigo: (usuarioId: string, _codigoHash?: string, expiraEm?: string) => {
      trocadas.push(usuarioId);
      if (expiraEm !== undefined) expiracoes.push(expiraEm);
      return Promise.resolve({ ok: true as const, valor: null });
    },
    consumirCodigo: (usuarioId: string, aparelho: AparelhoDoPrimeiroAcesso) => {
      consumidas.push(usuarioId);
      aparelhos.push(aparelho);
      return Promise.resolve({ ok: true as const, valor: null });
    },
    lerPessoa: () =>
      Promise.resolve({
        ok: true as const,
        valor: {
          usuarioId: 'usuario-1',
          fazendaId: FAZENDA,
          nome: 'João',
          nomeDeUsuario: 'joao',
          emailInterno: 'joao@sem-email.central.invalid',
          perfil: perfilLido,
          retiros: [],
        },
      }),
    lerAlcance: () =>
      Promise.resolve({ ok: true as const, valor: { ativa: true, emOutraFazenda: false, daEquipeMaxima: false } }),
  } satisfies RepositorioDePessoasSemEmail;
  return { repo, criadas, consumidas, aparelhos, trocadas, expiracoes };
}

function contasFalsas(falha: 'criacao' | 'senha' | 'sessoes' | 'nenhuma' = 'nenhuma', passos: string[] = []) {
  const senhasGravadas: Array<{ readonly usuarioId: string; readonly senha: string }> = [];
  const contas = {
    criarConta: () =>
      Promise.resolve(
        falha === 'criacao'
          ? { ok: false as const, erro: { codigo: 'conta_existente' as const } }
          : { ok: true as const, valor: 'usuario-1' },
      ),
    entrar: () => Promise.resolve({ ok: true as const, valor: 'usuario-1' }),
    desfazerConta: () => Promise.resolve(),
  } satisfies ContasDeAcesso;
  const contasDaPessoa = {
    atualizarSenha: (usuarioId: string, senha: string) => {
      passos.push(`senha:${usuarioId}`);
      senhasGravadas.push({ usuarioId, senha });
      return Promise.resolve(
        falha === 'senha'
          ? { ok: false as const, erro: { codigo: 'falha_no_servidor' as const } }
          : { ok: true as const, valor: null },
      );
    },
  } satisfies ContasDaPessoaSemEmail;
  const sessoes = {
    encerrarSessoes: (usuarioId: string) => {
      passos.push(`sessoes:${usuarioId}`);
      return Promise.resolve(
        falha === 'sessoes'
          ? { ok: false as const, erro: { codigo: 'falha_no_servidor' as const } }
          : { ok: true as const, valor: null },
      );
    },
  } satisfies SessoesDaPessoaSemEmail;
  return { contas: { ...contas, ...contasDaPessoa, ...sessoes }, senhasGravadas };
}

const RELOGIO = criarRelogioEmMemoria(paraInstante(Date.parse(AGORA)));

const PEDIDO = {
  fazendaId: FAZENDA,
  nome: 'João da Silva',
  nomeDeUsuario: 'joao',
  perfil: 'vaqueiro' as const,
  retiros: [],
};

describe('criar pessoa sem e-mail (B3)', () => {
  it('cria a conta interna, a pessoa e devolve o código uma única vez', async () => {
    const { repo, criadas } = repositorioFalso();
    const { contas } = contasFalsas();
    const criar = criarPessoaSemEmail({ pessoas: repo, contas, cofre: cofreFalso(), relogio: RELOGIO });

    const resultado = await criar(DONO, PEDIDO);

    expect(resultado.ok && resultado.valor).toEqual({ nomeDeUsuario: 'joao', codigo: '123456' });
    expect(criadas[0]?.emailInterno).toBe('joao@sem-email.central.invalid');
  });

  it('D-1039 · o código do vaqueiro vence em sete dias e o do dono em 24 horas', async () => {
    const { repo, expiracoes } = repositorioFalso();
    const { contas } = contasFalsas();
    const criar = criarPessoaSemEmail({ pessoas: repo, contas, cofre: cofreFalso(), relogio: RELOGIO });

    await criar(DONO, PEDIDO);
    await criar(DONO, { ...PEDIDO, nomeDeUsuario: 'dono.novo', perfil: 'admin' });

    expect(expiracoes).toEqual(['2026-12-16T12:00:00.000Z', '2026-12-10T12:00:00.000Z']);
  });

  it('sugere o nome de usuário a partir do nome quando ele não vem', async () => {
    const { repo, criadas } = repositorioFalso();
    const { contas } = contasFalsas();
    const criar = criarPessoaSemEmail({ pessoas: repo, contas, cofre: cofreFalso(), relogio: RELOGIO });

    const resultado = await criar(DONO, {
      fazendaId: FAZENDA,
      nome: 'João da Silva',
      perfil: 'vaqueiro',
      retiros: [],
    });

    expect(resultado.ok && resultado.valor.nomeDeUsuario).toBe('joao.da.silva');
    expect(criadas[0]?.nomeDeUsuario).toBe('joao.da.silva');
  });

  it('recusa quem não é dono ou admin antes de criar a conta', async () => {
    const { repo, criadas } = repositorioFalso();
    const { contas } = contasFalsas();
    const criar = criarPessoaSemEmail({ pessoas: repo, contas, cofre: cofreFalso(), relogio: RELOGIO });

    const resultado = await criar(VAQUEIRO, PEDIDO);

    expect(resultado.ok).toBe(false);
    expect(criadas).toHaveLength(0);
  });

  it('devolve usuário em uso quando a conta interna já existe', async () => {
    const { repo, criadas } = repositorioFalso();
    const { contas } = contasFalsas('criacao');
    const criar = criarPessoaSemEmail({ pessoas: repo, contas, cofre: cofreFalso(), relogio: RELOGIO });

    const resultado = await criar(DONO, PEDIDO);

    expect(resultado.ok).toBe(false);
    expect(criadas).toHaveLength(0);
  });

  it('desfaz a conta quando a gravação da pessoa falha', async () => {
    let desfez = false;
    const { repo } = repositorioFalso();
    const pessoas = {
      ...repo,
      criar: () => Promise.resolve({ ok: false as const, erro: { codigo: 'usuario_em_uso' as const } }),
    };
    const contas = {
      criarConta: () => Promise.resolve({ ok: true as const, valor: 'usuario-1' }),
      entrar: () => Promise.resolve({ ok: true as const, valor: 'usuario-1' }),
      desfazerConta: () => {
        desfez = true;
        return Promise.resolve();
      },
      atualizarSenha: () => Promise.resolve({ ok: true as const, valor: null }),
    };
    const criar = criarPessoaSemEmail({ pessoas, contas, cofre: cofreFalso(), relogio: RELOGIO });

    const resultado = await criar(DONO, PEDIDO);

    expect(resultado.ok).toBe(false);
    expect(desfez).toBe(true);
  });

  it('exige retiro para o capataz', async () => {
    const { repo } = repositorioFalso();
    const { contas } = contasFalsas();
    const criar = criarPessoaSemEmail({ pessoas: repo, contas, cofre: cofreFalso(), relogio: RELOGIO });

    const resultado = await criar(DONO, { ...PEDIDO, perfil: 'capataz' });

    expect(resultado.ok).toBe(false);
  });
});

function decisorFalso(decisao: DecisaoDoPrimeiroAcesso): DecisorDoPrimeiroAcesso {
  return { decidir: () => Promise.resolve({ ok: true, valor: decisao }) };
}

const NOTIFICADOR_VAZIO: NotificadorDoDono = { avisarCincoErros: () => Promise.resolve({ ok: true, valor: null }) };

describe('primeiro acesso (B3)', () => {
  it('com o código certo grava a senha nova para a pessoa certa e apaga o código com o aparelho', async () => {
    const { repo, consumidas, aparelhos } = repositorioFalso();
    const { contas, senhasGravadas } = contasFalsas();
    const primeiroAcesso = criarPrimeiroAcesso({
      decisor: decisorFalso({ situacao: 'ok', usuarioId: 'usuario-1' }),
      pessoas: repo,
      contas,
      cofre: cofreFalso(),
      notificador: NOTIFICADOR_VAZIO,
      relogio: RELOGIO,
    });

    const resultado = await primeiroAcesso({
      usuario: 'joao',
      codigo: '123456',
      novaSenha: 'senha-nova-forte',
      redeHash: 'rede:1',
      aparelho: APARELHO,
    });

    expect(resultado.ok).toBe(true);
    expect(senhasGravadas).toEqual([{ usuarioId: 'usuario-1', senha: 'senha-nova-forte' }]);
    expect(consumidas).toEqual(['usuario-1']);
    expect(aparelhos).toEqual([APARELHO]);
  });

  it('recusa com o mesmo erro quando o código está errado e avisa o dono no quinto erro', async () => {
    const avisos: AvisoDeCincoErros[] = [];
    const { contas } = contasFalsas();
    const { repo } = repositorioFalso();
    const primeiroAcesso = criarPrimeiroAcesso({
      decisor: decisorFalso({
        situacao: 'recusado',
        usuarioId: 'usuario-1',
        donoId: 'dono',
        fazendaId: FAZENDA,
        ocorrencia: 'primeiro-acesso:1',
        avisar: true,
      }),
      pessoas: repo,
      contas,
      cofre: cofreFalso(),
      notificador: {
        avisarCincoErros: (aviso) => {
          avisos.push(aviso);
          return Promise.resolve({ ok: true, valor: null });
        },
      },
      relogio: RELOGIO,
    });

    const resultado = await primeiroAcesso({
      usuario: 'joao',
      codigo: '999999',
      novaSenha: 'senha-nova-forte',
      redeHash: 'rede:1',
      aparelho: APARELHO,
    });

    expect(resultado.ok).toBe(false);
    expect(avisos).toHaveLength(1);
  });

  it('se o código não for apagado depois da senha, o primeiro acesso falha', async () => {
    const { repo } = repositorioFalso();
    const { contas } = contasFalsas();
    const pessoas = {
      ...repo,
      consumirCodigo: () => Promise.resolve({ ok: false as const, erro: { codigo: 'falha_no_servidor' as const } }),
    };
    const primeiroAcesso = criarPrimeiroAcesso({
      decisor: decisorFalso({ situacao: 'ok', usuarioId: 'usuario-1' }),
      pessoas,
      contas,
      cofre: cofreFalso(),
      notificador: NOTIFICADOR_VAZIO,
      relogio: RELOGIO,
    });

    const resultado = await primeiroAcesso({
      usuario: 'joao',
      codigo: '123456',
      novaSenha: 'senha-nova-forte',
      redeHash: 'rede:1',
      aparelho: APARELHO,
    });

    expect(resultado.ok).toBe(false);
  });

  it('devolve senha_fraca quando o GoTrue recusa a senha escolhida', async () => {
    const { repo } = repositorioFalso();
    const contas = {
      ...contasFalsas().contas,
      atualizarSenha: () => Promise.resolve({ ok: false as const, erro: { codigo: 'senha_fraca' as const } }),
    };
    const primeiroAcesso = criarPrimeiroAcesso({
      decisor: decisorFalso({ situacao: 'ok', usuarioId: 'usuario-1' }),
      pessoas: repo,
      contas,
      cofre: cofreFalso(),
      notificador: NOTIFICADOR_VAZIO,
      relogio: RELOGIO,
    });

    const resultado = await primeiroAcesso({
      usuario: 'joao',
      codigo: '123456',
      novaSenha: 'senha-forte-123',
      redeHash: 'rede:1',
      aparelho: APARELHO,
    });

    expect(resultado.ok ? 'ok' : resultado.erro.codigo).toBe('senha_fraca');
  });

  it('falha de verdade quando o aviso do quinto erro não grava', async () => {
    const { repo } = repositorioFalso();
    const { contas } = contasFalsas();
    const primeiroAcesso = criarPrimeiroAcesso({
      decisor: decisorFalso({
        situacao: 'recusado',
        usuarioId: 'usuario-1',
        donoId: 'dono',
        fazendaId: FAZENDA,
        ocorrencia: 'primeiro-acesso:1',
        avisar: true,
      }),
      pessoas: repo,
      contas,
      cofre: cofreFalso(),
      notificador: { avisarCincoErros: () => Promise.resolve({ ok: false, erro: { codigo: 'falha_no_servidor' } }) },
      relogio: RELOGIO,
    });

    const resultado = await primeiroAcesso({
      usuario: 'joao',
      codigo: '999999',
      novaSenha: 'senha-nova-forte',
      redeHash: 'rede:1',
      aparelho: APARELHO,
    });

    expect(resultado.ok).toBe(false);
  });

  it('recusa usuário desconhecido, código vencido ou espera com o mesmo erro', async () => {
    for (const situacao of ['desconhecido', 'vencido', 'aguarde'] as const) {
      const { repo } = repositorioFalso();
      const { contas } = contasFalsas();
      const primeiroAcesso = criarPrimeiroAcesso({
        decisor: decisorFalso({ situacao }),
        pessoas: repo,
        contas,
        cofre: cofreFalso(),
        notificador: NOTIFICADOR_VAZIO,
        relogio: RELOGIO,
      });
      const resultado = await primeiroAcesso({
        usuario: 'joao',
        codigo: '123456',
        novaSenha: 'senha-nova-forte',
        redeHash: 'rede:1',
        aparelho: APARELHO,
      });
      expect(resultado.ok ? 'ok' : resultado.erro.codigo).toBe('primeiro_acesso_recusado');
    }
  });

  it('recusa código fora do formato sem consultar o banco', async () => {
    const { repo } = repositorioFalso();
    const { contas } = contasFalsas();
    let consultou = false;
    const primeiroAcesso = criarPrimeiroAcesso({
      decisor: {
        decidir: () => {
          consultou = true;
          return Promise.resolve({ ok: true, valor: { situacao: 'ok', usuarioId: 'usuario-1' } });
        },
      },
      pessoas: repo,
      contas,
      cofre: cofreFalso(),
      notificador: NOTIFICADOR_VAZIO,
      relogio: RELOGIO,
    });

    const resultado = await primeiroAcesso({
      usuario: 'joao',
      codigo: '12345',
      novaSenha: 'senha-nova-forte',
      redeHash: 'rede:1',
      aparelho: APARELHO,
    });

    expect(resultado.ok).toBe(false);
    expect(consultou).toBe(false);
  });
});

describe('gerar nova senha provisória (B3)', () => {
  it('troca a senha, gera um código novo e devolve o código ao dono', async () => {
    const { repo, trocadas } = repositorioFalso();
    const { contas } = contasFalsas();
    const gerar = criarGerarNovaSenhaProvisoria({ pessoas: repo, contas, cofre: cofreFalso(), relogio: RELOGIO });

    const resultado = await gerar(DONO, { fazendaId: FAZENDA, usuarioId: 'usuario-1' });

    expect(resultado.ok && resultado.valor.codigo).toBe('123456');
    expect(trocadas).toEqual(['usuario-1']);
  });

  it('recusa quem não é dono ou admin sem trocar senha nem encerrar sessões', async () => {
    const { repo } = repositorioFalso();
    const passos: string[] = [];
    const { contas } = contasFalsas('nenhuma', passos);
    const gerar = criarGerarNovaSenhaProvisoria({ pessoas: repo, contas, cofre: cofreFalso(), relogio: RELOGIO });

    const resultado = await gerar(VAQUEIRO, { fazendaId: FAZENDA, usuarioId: 'usuario-1' });

    expect(resultado.ok).toBe(false);
    expect(passos).toEqual([]);
  });

  it('troca a senha, depois encerra as sessões da pessoa e só então gera o código novo', async () => {
    const passos: string[] = [];
    const { repo } = repositorioFalso();
    const pessoas = {
      ...repo,
      trocarCodigo: (usuarioId: string) => {
        passos.push(`codigo:${usuarioId}`);
        return repo.trocarCodigo(usuarioId);
      },
    };
    const { contas, senhasGravadas } = contasFalsas('nenhuma', passos);
    const gerar = criarGerarNovaSenhaProvisoria({ pessoas, contas, cofre: cofreFalso(), relogio: RELOGIO });

    const resultado = await gerar(DONO, { fazendaId: FAZENDA, usuarioId: 'usuario-1' });

    expect(resultado.ok).toBe(true);
    expect(passos).toEqual(['senha:usuario-1', 'sessoes:usuario-1', 'codigo:usuario-1']);
    expect(senhasGravadas).toEqual([{ usuarioId: 'usuario-1', senha: 'senha-provisoria-longa' }]);
  });

  it('D-1039 · a nova senha provisória do dono vence em 24 horas e a do vaqueiro em sete dias', async () => {
    const dono = repositorioFalso('admin');
    const vaqueiro = repositorioFalso('vaqueiro');
    const { contas } = contasFalsas();
    const dependencias = { contas, cofre: cofreFalso(), relogio: RELOGIO };

    await criarGerarNovaSenhaProvisoria({ ...dependencias, pessoas: dono.repo })(DONO, {
      fazendaId: FAZENDA,
      usuarioId: 'usuario-1',
    });
    await criarGerarNovaSenhaProvisoria({ ...dependencias, pessoas: vaqueiro.repo })(DONO, {
      fazendaId: FAZENDA,
      usuarioId: 'usuario-1',
    });

    expect(dono.expiracoes).toEqual(['2026-12-10T12:00:00.000Z']);
    expect(vaqueiro.expiracoes).toEqual(['2026-12-16T12:00:00.000Z']);
  });

  it('se as sessões não forem encerradas, falha e não entrega código novo', async () => {
    const { repo, trocadas } = repositorioFalso();
    const { contas } = contasFalsas('sessoes');
    const gerar = criarGerarNovaSenhaProvisoria({ pessoas: repo, contas, cofre: cofreFalso(), relogio: RELOGIO });

    const resultado = await gerar(DONO, { fazendaId: FAZENDA, usuarioId: 'usuario-1' });

    expect(resultado.ok ? 'ok' : resultado.erro.codigo).toBe('falha_no_servidor');
    expect(trocadas).toEqual([]);
  });
});
