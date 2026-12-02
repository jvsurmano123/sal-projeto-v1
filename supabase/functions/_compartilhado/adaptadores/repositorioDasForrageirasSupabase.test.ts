import assert from 'node:assert/strict';
import { criarDocumentoVersionado, ErroInterno, VERSAO_REGRA_DA_TABELA_DE_FORRAGEIRAS } from '@central/dominio';
import { diaDeTeste } from '@central/dominio/testes';
import { TABELA_DO_NUCLEO } from '../testes/padroesEmMemoria.ts';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso } from '../testes/postgrestFalso.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarRepositorioDasForrageirasSupabase } from './repositorioDasForrageirasSupabase.ts';

const AUTOR = '0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70';

const VERSAO_1 = {
  numero: 1,
  vigente_desde: '2026-12-01',
  forrageira: [
    {
      codigo: 'angola',
      sigla: 'Ang',
      nome: 'Angola',
      producao_potencial_kg_ms_ha: 9_000,
      diferimento_kg_ms_ha: 3_000,
      densidade_kg_ms_cm: 70,
      dias_safra: 150,
      altura_entrada_cm: null,
      altura_saida_cm: null,
      ordem: 2,
    },
    {
      codigo: 'braquiarao',
      sigla: 'Bra',
      nome: 'Braquiarão',
      producao_potencial_kg_ms_ha: 11_000,
      diferimento_kg_ms_ha: 6_500,
      densidade_kg_ms_cm: 90,
      dias_safra: 150,
      altura_entrada_cm: 45,
      altura_saida_cm: 25,
      ordem: 1,
    },
  ],
};

function repositorio(url: string) {
  const cliente = criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO });
  return criarRepositorioDasForrageirasSupabase(cliente, AUTOR);
}

Deno.test('D-047 · T-602 · repositório das forrageiras no Supabase', async (t) => {
  await t.step('lê as versões publicadas com as linhas na ordem e sem altura quando a coluna é nula', async () => {
    const respostas = { padrao_versao: () => Response.json([VERSAO_1]), padrao_rascunho: () => Response.json([]) };
    await comPostgrestFalso(respostas, async (url, pedidos) => {
      const lido = await repositorio(url).ler();

      assert.ok(lido.ok && lido.valor !== null);
      assert.equal(lido.valor.rascunho, null);
      assert.deepEqual(lido.valor.versoes, [
        {
          numero: 1,
          vigenteDesde: '2026-12-01',
          versoesUsadas: { padroes: [], regra: VERSAO_REGRA_DA_TABELA_DE_FORRAGEIRAS },
          conteudo: TABELA_DO_NUCLEO,
        },
      ]);
      const busca = pedidos.find((pedido) => pedido.caminho === 'padrao_versao')?.busca;
      assert.deepEqual(
        ['tipo', 'estado'].map((filtro) => busca?.get(filtro)),
        ['eq.forrageiras', 'eq.publicada'],
      );
    });
  });

  await t.step('lê o rascunho das forrageiras com a versão de base', async () => {
    const respostas = {
      padrao_versao: () => Response.json([VERSAO_1]),
      padrao_rascunho: () => Response.json([{ conteudo: TABELA_DO_NUCLEO, baseado_na: 1 }]),
    };
    await comPostgrestFalso(respostas, async (url, pedidos) => {
      const lido = await repositorio(url).ler();

      assert.deepEqual(lido.ok && lido.valor?.rascunho, { conteudo: TABELA_DO_NUCLEO, baseadoNa: 1 });
      const busca = pedidos.find((pedido) => pedido.caminho === 'padrao_rascunho')?.busca;
      assert.equal(busca?.get('tipo'), 'eq.forrageiras');
    });
  });

  await t.step('sem versão publicada nem rascunho lê nulo', async () => {
    const respostas = {
      padrao_versao: () => Response.json([]),
      padrao_rascunho: () => Response.json([{ conteudo: null, baseado_na: null }]),
    };
    await comPostgrestFalso(respostas, async (url) => {
      assert.deepEqual(await repositorio(url).ler(), { ok: true, valor: null });
    });
  });

  await t.step('rascunho gravado fora do formato é defeito', async () => {
    const respostas = {
      padrao_versao: () => Response.json([]),
      padrao_rascunho: () => Response.json([{ conteudo: { forrageiras: [{}] }, baseado_na: null }]),
    };
    await comPostgrestFalso(respostas, async (url) => {
      await assert.rejects(() => repositorio(url).ler(), ErroInterno);
    });
  });

  await t.step('D-216 · salvar o rascunho chama a gravação com o tipo forrageiras, o autor e a base', async () => {
    await comPostgrestFalso({ 'rpc/salvar_rascunho_do_padrao': () => Response.json(null) }, async (url, pedidos) => {
      const documento = { versoes: [], rascunho: { conteudo: TABELA_DO_NUCLEO, baseadoNa: 1 } };

      assert.deepEqual(await repositorio(url).salvar(documento), { ok: true, valor: documento });
      assert.deepEqual(pedidos.at(0)?.corpo, {
        p_tipo: 'forrageiras',
        p_conteudo: TABELA_DO_NUCLEO,
        p_autor_id: AUTOR,
        p_baseado_na: 1,
      });
    });
  });

  await t.step(
    'D-047 · documento publicado chama a publicação da versão vigente, com a vigência e o autor',
    async () => {
      const respostas = {
        'rpc/publicar_tabela_de_forrageiras': () => Response.json('5a000001-0000-4000-8000-000000000010'),
      };
      await comPostgrestFalso(respostas, async (url, pedidos) => {
        const versao = (numero: number) => ({
          numero,
          conteudo: TABELA_DO_NUCLEO,
          vigenteDesde: diaDeTeste('2027-01-10'),
          versoesUsadas: { padroes: [], regra: VERSAO_REGRA_DA_TABELA_DE_FORRAGEIRAS },
        });
        const publicado = { versoes: [versao(1), versao(2)], rascunho: null };

        assert.deepEqual(await repositorio(url).salvar(publicado), { ok: true, valor: publicado });
        assert.deepEqual(pedidos.at(0)?.corpo, {
          p_numero: 2,
          p_conteudo: TABELA_DO_NUCLEO,
          p_vigente_desde: '2027-01-10',
          p_autor_id: AUTOR,
        });
      });
    },
  );

  await t.step('gravação recusada pelo banco vira falha_no_servidor', async () => {
    const respostas = {
      'rpc/salvar_rascunho_do_padrao': () => Response.json({ code: '40001', message: 'x' }, { status: 500 }),
    };
    await comPostgrestFalso(respostas, async (url) => {
      const salvo = await repositorio(url).salvar(criarDocumentoVersionado(TABELA_DO_NUCLEO));

      assert.deepEqual(salvo, { ok: false, erro: { codigo: 'falha_no_servidor' } });
    });
  });
});
