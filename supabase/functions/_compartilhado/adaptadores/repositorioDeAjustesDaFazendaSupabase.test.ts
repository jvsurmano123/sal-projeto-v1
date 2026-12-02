import assert from 'node:assert/strict';
import { ErroInterno, paraInstante } from '@central/dominio';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso } from '../testes/postgrestFalso.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarRepositorioDeAjustesDaFazendaSupabase } from './repositorioDeAjustesDaFazendaSupabase.ts';

const FAZENDA = '0190f3a2-7c4e-7a10-9b1d-0000000000fa';
const AUTOR = '0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70';
const REGISTRADO_EM = '2027-01-10T16:00:00.25+00:00';

const linha = (chave: string, valor: number) => ({
  chave,
  valor,
  justificativa: 'Seca mais longa no Pantanal',
  autor_id: AUTOR,
  criado_em: REGISTRADO_EM,
});

function repositorio(url: string) {
  return criarRepositorioDeAjustesDaFazendaSupabase(
    criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO }),
  );
}

Deno.test('D-048 · D-216 · #344 · repositório dos ajustes da fazenda no Supabase', async (t) => {
  await t.step('lê só os ajustes ativos da fazenda inteira e junta as chaves num ajuste só', async () => {
    const respostas = {
      padrao_ajuste_fazenda: () => Response.json([linha('consumo_pv', 0.03), linha('oferta_forragem_seca', 0.06)]),
    };
    await comPostgrestFalso(respostas, async (url, pedidos) => {
      const lido = await repositorio(url).ler(FAZENDA);

      assert.deepEqual(lido, {
        ok: true,
        valor: {
          ajuste: {
            justificativa: 'Seca mais longa no Pantanal',
            valores: { consumoDoPesoVivo: 0.03, ofertaDeForragemNaSeca: 0.06 },
          },
          autorId: AUTOR,
          registradoEm: paraInstante(Date.parse(REGISTRADO_EM)),
        },
      });
      const busca = pedidos.at(0)?.busca;
      assert.deepEqual(
        ['fazenda_id', 'padrao_tipo', 'pasto_id', 'ativo'].map((filtro) => busca?.get(filtro)),
        [`eq.${FAZENDA}`, 'eq.parametros_manejo', 'is.null', 'eq.true'],
      );
    });
  });

  await t.step('fazenda sem ajuste ativo lê nulo', async () => {
    await comPostgrestFalso({ padrao_ajuste_fazenda: () => Response.json([]) }, async (url) => {
      assert.deepEqual(await repositorio(url).ler(FAZENDA), { ok: true, valor: null });
    });
  });

  await t.step('chave que o núcleo não conhece é defeito, não ajuste perdido em silêncio', async () => {
    await comPostgrestFalso(
      { padrao_ajuste_fazenda: () => Response.json([linha('lotacao_maxima', 2)]) },
      async (url) => {
        await assert.rejects(() => repositorio(url).ler(FAZENDA), ErroInterno);
      },
    );
  });

  await t.step(
    'D-216 · salvar manda as chaves do banco, a justificativa e o autor e devolve o instante gravado',
    async () => {
      const respostas = { 'rpc/registrar_ajuste_do_padrao_da_fazenda': () => Response.json(REGISTRADO_EM) };
      await comPostgrestFalso(respostas, async (url, pedidos) => {
        const ajuste = {
          justificativa: 'Seca mais longa no Pantanal',
          valores: { consumoDoPesoVivo: 0.03, mesDeInicioDasAguas: 10 },
        };

        const salvo = await repositorio(url).salvar(FAZENDA, {
          ajuste,
          autorId: AUTOR,
          registradoEm: paraInstante(0),
        });

        assert.deepEqual(salvo, {
          ok: true,
          valor: { ajuste, autorId: AUTOR, registradoEm: paraInstante(Date.parse(REGISTRADO_EM)) },
        });
        assert.deepEqual(pedidos.at(0)?.corpo, {
          p_fazenda_id: FAZENDA,
          p_valores: { consumo_pv: 0.03, mes_inicio_aguas: 10 },
          p_justificativa: 'Seca mais longa no Pantanal',
          p_autor_id: AUTOR,
        });
      });
    },
  );

  await t.step('banco com defeito vira falha_no_servidor', async () => {
    const respostas = { padrao_ajuste_fazenda: () => Response.json({ code: 'XX000', message: 'x' }, { status: 500 }) };
    await comPostgrestFalso(respostas, async (url) => {
      assert.deepEqual(await repositorio(url).ler(FAZENDA), { ok: false, erro: { codigo: 'falha_no_servidor' } });
    });
  });
});
