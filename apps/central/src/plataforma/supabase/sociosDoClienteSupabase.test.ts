import { describe, expect, it } from 'vitest';
import { falhaDosSocios, sociosDaResposta } from './sociosDoClienteSupabase.ts';

describe('D-1042 · adaptador dos sócios do cliente', () => {
  it('traduz os erros do banco para a falha da porta', () => {
    expect(falhaDosSocios({ code: '42501' }, 403)).toEqual({ codigo: 'sem_permissao' });
    expect(falhaDosSocios({ code: '23514' }, 400)).toEqual({ codigo: 'pessoa_fora_do_cliente' });
    expect(falhaDosSocios({ code: '23505' }, 409)).toEqual({ codigo: 'pessoa_ja_ligada' });
    expect(falhaDosSocios({ code: 'XX000' }, 500)).toEqual({ codigo: 'falha_no_servidor' });
    expect(falhaDosSocios({}, 0)).toEqual({ codigo: 'sem_conexao' });
  });

  it('lê a resposta da RPC e recusa linha fora do formato', () => {
    const lida = sociosDaResposta({
      socios: [{ socioId: 's1', nome: 'Carlos', usuarioId: null, pessoa: null }],
      pessoas: [{ usuarioId: 'u1', nome: 'Carlos Augusto' }],
    });
    expect(lida).toEqual({
      socios: [{ socioId: 's1', nome: 'Carlos', usuarioId: null, pessoa: null }],
      pessoas: [{ usuarioId: 'u1', nome: 'Carlos Augusto' }],
    });
    expect(sociosDaResposta({ socios: [{ socioId: 's1' }], pessoas: [] })).toBeUndefined();
  });
});
