import { permissoesEfetivas, sucesso } from '@central/dominio';
import { describe, expect, it } from 'vitest';
import { criarAutenticadorEmMemoria } from '../../testes/index.ts';
import { autorNaFazendaDaPessoa, criarLerFazendasDaPessoa, type FazendaDaPessoa } from './lerFazendasDaPessoa.ts';

const BOA_VISTA: FazendaDaPessoa = {
  fazendaId: 'b',
  nome: 'Boa Vista',
  clienteNome: 'Santa Luzia',
  papel: 'admin',
  permissoes: permissoesEfetivas('admin', []),
};
const AURORA: FazendaDaPessoa = {
  fazendaId: 'a',
  nome: 'Aurora',
  clienteNome: 'Santa Luzia',
  papel: 'gerente',
  permissoes: permissoesEfetivas('gerente', []),
};

function ler(fazendas: ReadonlyArray<FazendaDaPessoa>, estado: 'ativa' | 'sem_sessao' = 'ativa') {
  return criarLerFazendasDaPessoa({
    autenticador: criarAutenticadorEmMemoria({
      contas: [],
      estadoInicial: estado === 'ativa' ? { tipo: 'ativa', sessao: { usuarioId: 'dono' } } : { tipo: 'sem_sessao' },
    }),
    fazendasDaPessoa: { lerFazendasDaPessoa: () => Promise.resolve(sucesso(fazendas)) },
  })();
}

describe('S-03 · D-052 · fazendas da pessoa que entrou', () => {
  it('lista em ordem alfabética', async () => {
    expect(await ler([BOA_VISTA, AURORA])).toEqual({ ok: true, valor: [AURORA, BOA_VISTA] });
  });

  it('quem é dono e também admin da mesma fazenda aparece uma vez, como dono', async () => {
    const dono: FazendaDaPessoa = { ...BOA_VISTA, papel: 'dono_cliente' };
    expect(await ler([dono, BOA_VISTA])).toEqual({ ok: true, valor: [dono] });
    expect(await ler([BOA_VISTA, dono])).toEqual({ ok: true, valor: [dono] });
  });

  it('sem sessão não lê nada', async () => {
    expect(await ler([BOA_VISTA], 'sem_sessao')).toEqual({ ok: false, erro: { codigo: 'sem_sessao' } });
  });
});

describe('D-716 · autor na fazenda da pessoa', () => {
  it('o perfil leva as exceções e o dono entra como dono_cliente', () => {
    expect(autorNaFazendaDaPessoa('eu', { ...AURORA, excecoes: { aprovar: 'desliga' } }).vinculos).toEqual([
      { papel: 'usuario_fazenda', fazendaId: 'a', perfil: 'gerente', retiros: [], excecoes: { aprovar: 'desliga' } },
    ]);
    expect(autorNaFazendaDaPessoa('eu', { ...BOA_VISTA, papel: 'dono_cliente' }).vinculos).toEqual([
      { papel: 'dono_cliente', fazendaId: 'b' },
    ]);
  });
});

describe('D-716 · o admin que também é dono leva os dois vínculos', () => {
  it('o vínculo de perfil com as exceções vem junto do de dono, como no servidor', () => {
    const fazenda: FazendaDaPessoa = {
      ...BOA_VISTA,
      papel: 'dono_cliente',
      perfil: 'admin',
      excecoes: { aprovar: 'desliga' },
    };
    expect(autorNaFazendaDaPessoa('eu', fazenda).vinculos).toEqual([
      { papel: 'usuario_fazenda', fazendaId: 'b', perfil: 'admin', retiros: [], excecoes: { aprovar: 'desliga' } },
      { papel: 'dono_cliente', fazendaId: 'b' },
    ]);
  });
});
