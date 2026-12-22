import { describe, expect, it, vi } from 'vitest';
import { falha, modulosDoCampo, sucesso, type Resultado } from '@central/dominio';
import { usuarioDoCampo } from '@central/dominio/testes';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import {
  criarAbrirCampo,
  criarGarantirRegistroDoAparelho,
  criarLerRegistroDoAparelho,
  criarRegistrarAparelhoDoCampo,
  criarSairDoCampo,
  type ErroDoPerfil,
  type EstadoDoRegistro,
  type GuardaDoPerfil,
  type PerfilDoCampo,
} from './sessaoDoCampo.ts';

const PERFIL: PerfilDoCampo = {
  usuarioId: 'u-1',
  email: 'capataz@exemplo.test',
  usuario: usuarioDoCampo('capataz'),
  fazendas: [{ id: 'f-1', nome: 'Fazenda de teste' }],
  guardadoEm: '2026-12-03T10:00:00.000Z',
};

type OpcoesDeMontagem = {
  readonly guardado?: PerfilDoCampo | null;
  readonly falhasAoRegistrar?: number;
  readonly registroLento?: (() => Promise<Resultado<null, FalhaDeConexao>>) | null;
};

function montar(resposta: PerfilDoCampo | ErroDoPerfil, opcoes: OpcoesDeMontagem = {}) {
  const { guardado = null, falhasAoRegistrar = 0, registroLento = null } = opcoes;
  let noAparelho = guardado;
  let saiu = false;
  let registros = 0;
  const estados: EstadoDoRegistro[] = [];
  const esperas: number[] = [];
  const guarda: GuardaDoPerfil = {
    lerUltimo: () => Promise.resolve(noAparelho),
    guardar: (perfil) => {
      const registroDoAparelho = noAparelho?.usuarioId === perfil.usuarioId ? noAparelho.registroDoAparelho : undefined;
      noAparelho = { ...perfil, ...(registroDoAparelho === undefined ? {} : { registroDoAparelho }) };
      return Promise.resolve();
    },
    marcarRegistro: (usuarioId, registroDoAparelho) => {
      if (noAparelho?.usuarioId === usuarioId) noAparelho = { ...noAparelho, registroDoAparelho };
      estados.push(registroDoAparelho);
      return Promise.resolve();
    },
    observar: () => () => undefined,
    esquecer: () => {
      noAparelho = null;
      return Promise.resolve();
    },
  };
  const servidor = {
    lerPerfil: () => Promise.resolve('codigo' in resposta ? falha(resposta) : sucesso(resposta)),
    sair: () => {
      saiu = true;
      return Promise.resolve();
    },
    registrarAparelho: () => {
      registros += 1;
      if (registroLento !== null) return registroLento();
      return Promise.resolve(
        registros <= falhasAoRegistrar ? falha({ codigo: 'falha_no_servidor' as const }) : sucesso(null),
      );
    },
  };
  const esperar = (milissegundos: number) => {
    esperas.push(milissegundos);
    return Promise.resolve();
  };
  const registrarAparelho = criarRegistrarAparelhoDoCampo({ guarda, servidor, esperar });
  return {
    abrir: criarAbrirCampo({ guarda, servidor, registrarAparelho }),
    garantir: criarGarantirRegistroDoAparelho({ guarda, registrarAparelho }),
    lerRegistro: criarLerRegistroDoAparelho({ guarda }),
    estados,
    esperas,
    sair: criarSairDoCampo({ guarda, servidor }),
    noAparelho: () => noAparelho,
    saiu: () => saiu,
    registros: () => registros,
  };
}

describe('abrir o campo', () => {
  it('com internet, lê o perfil no servidor e guarda no aparelho para abrir sem sinal depois', async () => {
    const campo = montar(PERFIL);
    expect(await campo.abrir()).toEqual({ tipo: 'pronto', perfil: PERFIL, origem: 'servidor' });
    expect(campo.noAparelho()).toMatchObject(PERFIL);
  });

  it('D-987 · no login com sinal, o aparelho é gravado no nome da pessoa', async () => {
    const campo = montar(PERFIL);
    await campo.abrir();
    await vi.waitFor(() => {
      expect(campo.registros()).toBe(1);
    });
  });

  it('D-987 · falha passageira no registro do aparelho é tentada de novo', async () => {
    const campo = montar(PERFIL, { falhasAoRegistrar: 1 });
    expect(await campo.abrir()).toEqual({ tipo: 'pronto', perfil: PERFIL, origem: 'servidor' });
    await vi.waitFor(() => {
      expect(campo.registros()).toBe(2);
    });
  });

  it('C1.2 · com o servidor lento, o campo abre sem esperar o registro e ele continua depois', async () => {
    let liberar: () => void = () => undefined;
    const registroPreso = new Promise<Resultado<null, FalhaDeConexao>>((resolver) => {
      liberar = () => {
        resolver(sucesso(null));
      };
    });
    const campo = montar(PERFIL, { registroLento: () => registroPreso });

    const abertura = await Promise.race([
      campo.abrir(),
      new Promise<never>((_, rejeitar) => {
        setTimeout(() => {
          rejeitar(new Error('a abertura esperou o registro do aparelho'));
        }, 100);
      }),
    ]);

    expect(abertura).toEqual({ tipo: 'pronto', perfil: PERFIL, origem: 'servidor' });
    expect(campo.registros()).toBe(1);
    liberar();
    await Promise.resolve();
  });

  it('sem internet, não grava o aparelho e abre com o perfil guardado', async () => {
    const campo = montar({ codigo: 'sem_conexao' }, { guardado: PERFIL });
    await campo.abrir();
    expect(campo.registros()).toBe(0);
  });

  it('sem internet, abre com o perfil guardado no aparelho (D-209: sem limite de dias offline)', async () => {
    const campo = montar({ codigo: 'sem_conexao' }, { guardado: PERFIL });
    expect(await campo.abrir()).toEqual({ tipo: 'pronto', perfil: PERFIL, origem: 'aparelho' });
  });

  it('sem internet e sem perfil guardado, avisa que precisa de sinal na primeira vez', async () => {
    const campo = montar({ codigo: 'sem_conexao' });
    expect(await campo.abrir()).toEqual({ tipo: 'sem_internet_e_sem_perfil' });
  });

  it('D-716 · o perfil lido do aparelho leva as exceções e esconde o módulo desligado', async () => {
    const guardado: PerfilDoCampo = {
      ...PERFIL,
      usuario: usuarioDoCampo('vaqueiro', ['f-1'], { lancar_rebanho: 'desliga' }),
    };
    const campo = montar({ codigo: 'sem_conexao' }, { guardado });
    const abertura = await campo.abrir();

    expect(abertura).toEqual({ tipo: 'pronto', perfil: guardado, origem: 'aparelho' });
    if (abertura.tipo !== 'pronto') return;
    expect(modulosDoCampo(abertura.perfil.usuario, 'f-1', [{ id: 'f-1' }])).not.toContain('rebanho');
  });

  it('sessão encerrada no servidor esquece o perfil guardado e pede para entrar de novo', async () => {
    const campo = montar({ codigo: 'sem_sessao' }, { guardado: PERFIL });
    expect(await campo.abrir()).toEqual({ tipo: 'sem_sessao' });
    expect(campo.noAparelho()).toBeNull();
  });

  it('falha do servidor sem perfil guardado não abre o campo', async () => {
    const campo = montar({ codigo: 'falha_no_servidor' });
    expect(await campo.abrir()).toEqual({ tipo: 'falha_no_servidor' });
  });

  it('sair esquece o perfil do aparelho e encerra a sessão', async () => {
    const campo = montar(PERFIL, { guardado: PERFIL });
    await campo.sair();
    expect(campo.noAparelho()).toBeNull();
    expect(campo.saiu()).toBe(true);
  });
});

describe('SAA-263 · placar 2 · registro do aparelho é tentado de novo e fica guardado', () => {
  it('tenta 5 vezes, com espera crescente, e guarda "registrado"', async () => {
    const campo = montar(PERFIL, { falhasAoRegistrar: 4 });
    await campo.abrir();
    await vi.waitFor(async () => {
      expect(await campo.lerRegistro()).toBe('registrado');
    });
    expect(campo.registros()).toBe(5);
    expect(campo.esperas).toEqual([2000, 4000, 8000, 16_000]);
    expect(campo.estados).toEqual(['tentando', 'registrado']);
  });

  it('guarda "falhou" e tenta de novo na próxima sincronização', async () => {
    const campo = montar(PERFIL, { falhasAoRegistrar: 5 });
    await campo.abrir();
    await vi.waitFor(async () => {
      expect(await campo.lerRegistro()).toBe('falhou');
    });
    await campo.garantir(PERFIL.usuarioId);
    expect(await campo.lerRegistro()).toBe('registrado');
    expect(campo.registros()).toBe(6);
    expect(campo.estados).toEqual(['tentando', 'falhou', 'registrado']);
  });

  it('quem abriu sem sinal registra o aparelho quando o sinal volta', async () => {
    const campo = montar({ codigo: 'sem_conexao' }, { guardado: PERFIL });
    await campo.abrir();
    expect(await campo.lerRegistro()).toBeNull();
    await campo.garantir(PERFIL.usuarioId);
    expect(await campo.lerRegistro()).toBe('registrado');
  });

  it('aparelho já registrado continua registrado se a nova conferência falhar', async () => {
    const campo = montar(PERFIL, {
      guardado: { ...PERFIL, registroDoAparelho: 'registrado' },
      falhasAoRegistrar: 9,
    });
    await campo.abrir();
    await vi.waitFor(() => {
      expect(campo.registros()).toBe(5);
    });
    expect(await campo.lerRegistro()).toBe('registrado');
    expect(campo.estados).not.toContain('falhou');
  });

  it('duas chamadas ao mesmo tempo usam a mesma tentativa', async () => {
    const campo = montar({ codigo: 'sem_conexao' }, { guardado: PERFIL });
    await Promise.all([campo.garantir(PERFIL.usuarioId), campo.garantir(PERFIL.usuarioId)]);
    expect(campo.registros()).toBe(1);
  });
});
