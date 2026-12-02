import assert from 'node:assert/strict';
import { criarDocumentoVersionado, ErroInterno, VERSAO_REGRA_DO_PADRAO_DE_MANEJO } from '@central/dominio';
import { diaDeTeste } from '@central/dominio/testes';
import { PADRAO_DO_NUCLEO } from '../testes/padroesEmMemoria.ts';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso } from '../testes/postgrestFalso.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarRepositorioDoPadraoDeManejoSupabase } from './repositorioDoPadraoDeManejoSupabase.ts';

const AUTOR = '0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70';
const FRACOES = [0.16, 0.18, 0.15, 0.09, 0.06, 0.05, 0.02, 0.01, 0, 0.04, 0.09, 0.15];
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const curva = (grupo: string, ordem: number) => ({
  grupo,
  ganho_arrobas_ano: 6,
  peso_saida_kg: 525,
  ordem,
  ...Object.fromEntries(MESES.map((mes, indice) => [`fracao_${mes}`, FRACOES[indice]])),
});

const VERSAO_1 = {
  numero: 1,
  vigente_desde: '2026-12-01',
  parametro_manejo: {
    oferta_forragem_aguas: 0.05,
    oferta_forragem_seca: 0.05,
    consumo_pv: 0.025,
    relacao_limite_na_meta: 1,
    relacao_limite_atencao: 1.1,
    mes_inicio_aguas: 11,
    silagem_materia_seca: 0.33,
    silagem_produtividade_t_ha: 40,
  },
  tamanho_maximo_lote: [
    { classe: 'novilhas_vacas', maximo_cabecas: 180 },
    { classe: 'bezerros', maximo_cabecas: 240 },
    { classe: 'garrotes', maximo_cabecas: 120 },
    { classe: 'engorda', maximo_cabecas: 80 },
    { classe: 'bezerras', maximo_cabecas: 360 },
  ],
  curva_ganho: [curva('DP', 2), curva('RP', 1)],
};

function repositorio(url: string) {
  const cliente = criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO });
  return criarRepositorioDoPadraoDeManejoSupabase(cliente, AUTOR);
}

Deno.test('D-047 · #344 · repositório do padrão de manejo no Supabase', async (t) => {
  await t.step('lê as versões publicadas, na ordem, com o conteúdo no formato do domínio', async () => {
    const respostas = { padrao_versao: () => Response.json([VERSAO_1]), padrao_rascunho: () => Response.json([]) };
    await comPostgrestFalso(respostas, async (url, pedidos) => {
      const lido = await repositorio(url).ler();

      assert.ok(lido.ok && lido.valor !== null);
      assert.equal(lido.valor.rascunho, null);
      assert.deepEqual(lido.valor.versoes, [
        {
          numero: 1,
          vigenteDesde: '2026-12-01',
          versoesUsadas: { padroes: [], regra: VERSAO_REGRA_DO_PADRAO_DE_MANEJO },
          conteudo: {
            ...PADRAO_DO_NUCLEO,
            curvasDeGanho: [
              { grupo: 'RP', curva: { ganhoAnualPorCabeca: 6, pesoDeSaidaEmQuilos: 525, distribuicaoMensal: FRACOES } },
              { grupo: 'DP', curva: { ganhoAnualPorCabeca: 6, pesoDeSaidaEmQuilos: 525, distribuicaoMensal: FRACOES } },
            ],
          },
        },
      ]);
      const busca = pedidos.find((pedido) => pedido.caminho === 'padrao_versao')?.busca;
      assert.deepEqual(
        ['tipo', 'estado'].map((filtro) => busca?.get(filtro)),
        ['eq.parametros_manejo', 'eq.publicada'],
      );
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
      padrao_rascunho: () => Response.json([{ conteudo: { parametros: {} }, baseado_na: null }]),
    };
    await comPostgrestFalso(respostas, async (url) => {
      await assert.rejects(() => repositorio(url).ler(), ErroInterno);
    });
  });

  await t.step('D-216 · salvar o rascunho chama a gravação com o autor e a versão de base', async () => {
    await comPostgrestFalso({ 'rpc/salvar_rascunho_do_padrao': () => Response.json(null) }, async (url, pedidos) => {
      const documento = { versoes: [], rascunho: { conteudo: PADRAO_DO_NUCLEO, baseadoNa: 1 } };

      assert.deepEqual(await repositorio(url).salvar(documento), { ok: true, valor: documento });
      assert.deepEqual(pedidos.at(0)?.corpo, {
        p_tipo: 'parametros_manejo',
        p_conteudo: PADRAO_DO_NUCLEO,
        p_autor_id: AUTOR,
        p_baseado_na: 1,
      });
    });
  });

  await t.step('rascunho sem versão de base não manda p_baseado_na', async () => {
    await comPostgrestFalso({ 'rpc/salvar_rascunho_do_padrao': () => Response.json(null) }, async (url, pedidos) => {
      await repositorio(url).salvar(criarDocumentoVersionado(PADRAO_DO_NUCLEO));

      const corpo = pedidos.at(0)?.corpo;
      assert.ok(typeof corpo === 'object' && corpo !== null && !('p_baseado_na' in corpo));
    });
  });

  await t.step(
    'D-047 · documento publicado chama a publicação da versão vigente, com a vigência e o autor',
    async () => {
      const respostas = {
        'rpc/publicar_padrao_de_manejo': () => Response.json('5a000001-0000-4000-8000-000000000009'),
      };
      await comPostgrestFalso(respostas, async (url, pedidos) => {
        const versao = (numero: number) => ({
          numero,
          conteudo: PADRAO_DO_NUCLEO,
          vigenteDesde: diaDeTeste('2027-01-10'),
          versoesUsadas: { padroes: [], regra: VERSAO_REGRA_DO_PADRAO_DE_MANEJO },
        });
        const publicado = { versoes: [versao(1), versao(2)], rascunho: null };

        assert.deepEqual(await repositorio(url).salvar(publicado), { ok: true, valor: publicado });
        assert.deepEqual(pedidos.at(0)?.corpo, {
          p_numero: 2,
          p_conteudo: PADRAO_DO_NUCLEO,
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
      const salvo = await repositorio(url).salvar(criarDocumentoVersionado(PADRAO_DO_NUCLEO));

      assert.deepEqual(salvo, { ok: false, erro: { codigo: 'falha_no_servidor' } });
    });
  });
});
