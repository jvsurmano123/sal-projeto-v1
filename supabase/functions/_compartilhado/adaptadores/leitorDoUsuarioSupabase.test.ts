import assert from 'node:assert/strict';
import { ErroInterno } from '@central/dominio';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso, type RespostasDoPostgrest } from '../testes/postgrestFalso.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarLeitorDoUsuarioSupabase } from './leitorDoUsuarioSupabase.ts';

const USUARIO = '0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70';
const FAZENDA_A = '0190f3a2-7c4e-7a10-9b1d-0000000000fa';
const FAZENDA_B = '0190f3a2-7c4e-7a10-9b1d-0000000000fb';
const RETIRO = '0190f3a2-7c4e-7a10-9b1d-0000000000ae';

const RESPOSTAS: RespostasDoPostgrest = {
  usuario: () => Response.json([{ ativo: true }]),
  vinculo_fazenda: () =>
    Response.json([
      { fazenda_id: FAZENDA_A, papel_vinculo: 'usuario_fazenda' },
      { fazenda_id: FAZENDA_B, papel_vinculo: 'consultor_responsavel' },
      { fazenda_id: FAZENDA_B, papel_vinculo: 'papel_que_nao_existe' },
    ]),
  usuario_fazenda: () =>
    Response.json([
      {
        fazenda_id: FAZENDA_A,
        perfil: 'capataz',
        retiros: [RETIRO],
        ativo: true,
        excecoes: [{ permissao: 'lancar_cocho', estado: 'desliga' }],
      },
    ]),
  equipe_maxima: () => Response.json([{ papel: 'consultor' }, { papel: 'estagiario' }]),
  socio_do_cliente: () => Response.json([]),
};

async function lerCom(respostas: RespostasDoPostgrest) {
  let lido: unknown;
  await comPostgrestFalso(respostas, async (url) => {
    const cliente = criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO });
    lido = await criarLeitorDoUsuarioSupabase(cliente)(USUARIO);
  });
  return lido;
}

Deno.test('D-714 · ADR 0009 · #344 · o servidor lê do banco o usuário que vai ser autorizado', async (t) => {
  await t.step(
    'junta os vínculos, o perfil, os retiros e as exceções da fazenda e os papéis ativos na equipe Máxima',
    async () => {
      assert.deepEqual(await lerCom(RESPOSTAS), {
        id: USUARIO,
        vinculos: [
          {
            papel: 'usuario_fazenda',
            fazendaId: FAZENDA_A,
            perfil: 'capataz',
            retiros: [RETIRO],
            excecoes: { lancar_distribuicao: 'desliga', lancar_distribuicao_retroativa: 'desliga' },
          },
          { papel: 'consultor_responsavel', fazendaId: FAZENDA_B },
        ],
        equipeMaxima: ['consultor'],
        vinculosInativos: [],
        vinculosInativosEm: {},
      });
    },
  );

  await t.step('D-716 · exceção fora da lista conhecida é ignorada e não muda o perfil', async () => {
    const lido = await lerCom({
      ...RESPOSTAS,
      usuario_fazenda: () =>
        Response.json([
          {
            fazenda_id: FAZENDA_A,
            perfil: 'capataz',
            retiros: [RETIRO],
            ativo: true,
            excecoes: [{ permissao: 'permissao_que_nao_existe', estado: 'liga' }, { permissao: 'lancar_batida' }],
          },
        ]),
    });

    assert.deepEqual(lido, {
      id: USUARIO,
      vinculos: [
        { papel: 'usuario_fazenda', fazendaId: FAZENDA_A, perfil: 'capataz', retiros: [RETIRO], excecoes: {} },
        { papel: 'consultor_responsavel', fazendaId: FAZENDA_B },
      ],
      equipeMaxima: ['consultor'],
      vinculosInativos: [],
      vinculosInativosEm: {},
    });
  });

  await t.step('usuário da fazenda sem perfil ativo naquela fazenda fica sem o vínculo', async () => {
    const lido = await lerCom({ ...RESPOSTAS, usuario_fazenda: () => Response.json([]) });

    assert.deepEqual(lido, {
      id: USUARIO,
      vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA_B }],
      equipeMaxima: ['consultor'],
      vinculosInativos: [],
      vinculosInativosEm: {},
    });
  });

  await t.step('usuário inativo ou sem cadastro na Central não tem vínculo nem papel', async () => {
    const vazio = { id: USUARIO, vinculos: [], equipeMaxima: [] };

    assert.deepEqual(await lerCom({ ...RESPOSTAS, usuario: () => Response.json([{ ativo: false }]) }), vazio);
    assert.deepEqual(await lerCom({ ...RESPOSTAS, usuario: () => Response.json([]) }), vazio);
  });

  await t.step('banco com defeito é defeito do servidor, nunca usuário sem permissão', async () => {
    const respostas = {
      ...RESPOSTAS,
      equipe_maxima: () => Response.json({ code: 'XX000', message: 'x' }, { status: 500 }),
    };

    await assert.rejects(() => lerCom(respostas), ErroInterno);
  });

  await t.step('D-1042 · o sócio do cliente da fazenda não perde ver valores, ver PBC nem aprovar', async () => {
    const TUDO_DESLIGADO = [
      { permissao: 'ver_valores', estado: 'desliga' },
      { permissao: 'ver_pbc', estado: 'desliga' },
      { permissao: 'aprovar', estado: 'desliga' },
      { permissao: 'lancar_cocho', estado: 'desliga' },
    ];
    const comSocio = (clientes: ReadonlyArray<string>) => ({
      ...RESPOSTAS,
      vinculo_fazenda: () =>
        Response.json([
          { fazenda_id: FAZENDA_A, papel_vinculo: 'usuario_fazenda', fazenda: { cliente_id: 'cliente-a' } },
        ]),
      usuario_fazenda: () =>
        Response.json([
          { fazenda_id: FAZENDA_A, perfil: 'gerente', retiros: [], ativo: true, excecoes: TUDO_DESLIGADO },
        ]),
      socio_do_cliente: () => Response.json(clientes.map((cliente_id) => ({ cliente_id }))),
    });
    const lidoCom = (excecoes: Readonly<Record<string, string>>) => ({
      id: USUARIO,
      vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA_A, perfil: 'gerente', retiros: [], excecoes }],
      equipeMaxima: ['consultor'],
      vinculosInativos: [],
      vinculosInativosEm: {},
    });

    assert.deepEqual(
      await lerCom(comSocio(['cliente-a'])),
      lidoCom({ lancar_distribuicao: 'desliga', lancar_distribuicao_retroativa: 'desliga' }),
    );
    assert.deepEqual(
      await lerCom(comSocio(['outro-cliente'])),
      lidoCom({
        ver_valores_em_reais: 'desliga',
        ver_pbc_e_entregas: 'desliga',
        aprovar: 'desliga',
        lancar_distribuicao: 'desliga',
        lancar_distribuicao_retroativa: 'desliga',
      }),
    );
  });
});
