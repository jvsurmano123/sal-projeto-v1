import { afterEach, describe, expect, it, vi } from 'vitest';
import { criarClienteSupabase } from '../supabase/clienteSupabase.ts';
import { lerPerfilDoCampo, vinculosDasLinhas } from './perfilDoCampoSupabase.ts';

describe('D-716 · o perfil lido no aparelho leva as exceções do vínculo', () => {
  it('traduz a exceção gravada pela equipe para a ação que o autorizar confere', () => {
    const vinculos = vinculosDasLinhas(
      [{ fazenda_id: 'fazenda-1', papel_vinculo: 'usuario_fazenda' }],
      [
        {
          fazenda_id: 'fazenda-1',
          perfil: 'vaqueiro',
          retiros: ['retiro-1'],
          excecoes: [{ permissao: 'lancar_rebanho', estado: 'desliga' }],
        },
      ],
    );

    expect(vinculos).toEqual([
      {
        papel: 'usuario_fazenda',
        fazendaId: 'fazenda-1',
        perfil: 'vaqueiro',
        retiros: ['retiro-1'],
        excecoes: { lancar_rebanho: 'desliga' },
      },
    ]);
  });

  it('exceção desconhecida não muda o perfil', () => {
    const vinculos = vinculosDasLinhas(
      [{ fazenda_id: 'fazenda-1', papel_vinculo: 'usuario_fazenda' }],
      [
        {
          fazenda_id: 'fazenda-1',
          perfil: 'vaqueiro',
          retiros: ['retiro-1'],
          excecoes: [{ permissao: 'permissao_que_nao_existe', estado: 'liga' }],
        },
      ],
    );

    expect(vinculos).toEqual([
      { papel: 'usuario_fazenda', fazendaId: 'fazenda-1', perfil: 'vaqueiro', retiros: ['retiro-1'], excecoes: {} },
    ]);
  });

  it('D-987 · usuario_fazenda sem a linha de vinculo_fazenda não abre a fazenda', () => {
    const vinculos = vinculosDasLinhas([], [{ fazenda_id: 'fazenda-1', perfil: 'admin', retiros: [], excecoes: [] }]);

    expect(vinculos).toEqual([]);
  });
});

describe('SAA-255 · o perfil só vale quando o servidor devolve a própria pessoa', () => {
  const agora = () => new Date('2027-01-01T12:00:00Z');

  function clienteCom(pessoas: ReadonlyArray<{ nome: string }>) {
    vi.stubGlobal('fetch', (pedido: string | URL) =>
      Promise.resolve(Response.json(String(pedido).includes('/rest/v1/usuario?') ? pessoas : [])),
    );
    const cliente = criarClienteSupabase({
      url: 'https://projeto.supabase.co',
      chavePublica: 'chave-publica-de-teste',
    });
    const user = { id: 'pessoa-1', app_metadata: {}, user_metadata: {}, aud: 'authenticated', created_at: '' };
    vi.spyOn(cliente.auth, 'getSession').mockResolvedValue({
      data: {
        session: { access_token: 'acesso', refresh_token: 'renova', expires_in: 3600, token_type: 'bearer', user },
      },
      error: null,
    });
    return cliente;
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sem a linha da pessoa, devolve falha em vez de um perfil vazio', async () => {
    expect(await lerPerfilDoCampo(clienteCom([]), agora)).toEqual({
      ok: false,
      erro: { codigo: 'falha_no_servidor' },
    });
  });

  it('com a linha da pessoa e sem fazenda, devolve o perfil sem fazendas', async () => {
    const lido = await lerPerfilDoCampo(clienteCom([{ nome: 'Ana' }]), agora);
    expect(lido).toMatchObject({ ok: true, valor: { usuarioId: 'pessoa-1', nome: 'Ana', fazendas: [] } });
  });
});
