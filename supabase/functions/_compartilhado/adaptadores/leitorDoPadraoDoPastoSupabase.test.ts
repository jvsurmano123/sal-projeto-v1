import assert from 'node:assert/strict';
import { criarRepositorioDeAjustesDaFazendaEmMemoria } from '@central/aplicacao/testes/padroesEmMemoria.ts';
import { ErroInterno, falha, paraInstante, sucesso, type DocumentoDoPadraoDeManejo } from '@central/dominio';
import { diaDeTeste, parametrosDaForrageiraDeTeste, parametrosDeManejoDeTeste } from '@central/dominio/testes';
import { PADRAO_DO_NUCLEO } from '../testes/padroesEmMemoria.ts';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso } from '../testes/postgrestFalso.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarLeitorDoPadraoDoPastoSupabase } from './leitorDoPadraoDoPastoSupabase.ts';

const FAZENDA = '0190f3a2-7c4e-7a10-9b1d-0000000000fa';
const VERSAO_DAS_FORRAGEIRAS = '5a000001-0000-4000-8000-000000000002';

const PADRAO_PUBLICADO: DocumentoDoPadraoDeManejo = {
  versoes: [
    {
      numero: 1,
      vigenteDesde: diaDeTeste('2026-12-01'),
      conteudo: PADRAO_DO_NUCLEO,
      versoesUsadas: { padroes: [], regra: 1 },
    },
  ],
  rascunho: null,
};

const LINHA_DO_BRAQUIARAO = {
  codigo: 'braquiarao',
  producao_potencial_kg_ms_ha: 11000,
  diferimento_kg_ms_ha: 6500,
  densidade_kg_ms_cm: 90,
  dias_safra: 150,
  altura_entrada_cm: 45,
  altura_saida_cm: 25,
};

function leitor(url: string, documento: DocumentoDoPadraoDeManejo | null = PADRAO_PUBLICADO) {
  const ajustes = criarRepositorioDeAjustesDaFazendaEmMemoria();
  const leitorDoPadrao = criarLeitorDoPadraoDoPastoSupabase(
    criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO }),
    { padroes: { ler: () => Promise.resolve(sucesso(documento)) }, ajustes },
  );
  return { leitorDoPadrao, ajustes };
}

const respostasDoBraquiarao = (linha: unknown = LINHA_DO_BRAQUIARAO) => ({
  padrao_versao: () => Response.json({ id: VERSAO_DAS_FORRAGEIRAS }),
  padrao_versao_vigente: () => Response.json({ id: VERSAO_DAS_FORRAGEIRAS }),
  forrageira: () => Response.json(linha),
});

Deno.test('D-913 · D-048 · issue 342 · leitor do padrão do pasto no Supabase', async (t) => {
  await t.step(
    'lê a forrageira pelo código na última versão publicada e o manejo com o ajuste da fazenda',
    async () => {
      await comPostgrestFalso(respostasDoBraquiarao(), async (url, pedidos) => {
        const { leitorDoPadrao, ajustes } = leitor(url);
        await ajustes.salvar(FAZENDA, {
          ajuste: { justificativa: 'Seca longa', valores: { ofertaDeForragemNaSeca: 0.06 } },
          autorId: 'consultor',
          registradoEm: paraInstante(0),
        });

        const lido = await leitorDoPadrao.lerPadraoDoPasto(FAZENDA, 'braquiarao');

        assert.deepEqual(lido, {
          ok: true,
          valor: {
            forrageira: parametrosDaForrageiraDeTeste({
              producaoPotencial: 11000,
              diferimento: 6500,
              densidadeEmKgMsPorCm: 90,
              diasDeSafra: 150,
              alturas: { entradaEmCm: 45, saidaEmCm: 25 },
            }),
            manejoDaFazenda: parametrosDeManejoDeTeste({
              ...PADRAO_DO_NUCLEO.parametros,
              ofertaDeForragemNaSeca: 0.06,
            }),
          },
        });
        const [versao, forrageira] = pedidos;
        assert.equal(versao?.caminho, 'padrao_versao_vigente');
        assert.deepEqual(
          ['tipo', 'estado', 'order'].map((filtro) => versao?.busca.get(filtro)),
          ['eq.forrageiras', null, null],
        );
        assert.deepEqual(
          ['padrao_versao_id', 'codigo'].map((filtro) => forrageira?.busca.get(filtro)),
          [`eq.${VERSAO_DAS_FORRAGEIRAS}`, 'eq.braquiarao'],
        );
      });
    },
  );

  await t.step('forrageira sem altura de manejo lê sem_altura', async () => {
    const semAltura = { ...LINHA_DO_BRAQUIARAO, altura_entrada_cm: null, altura_saida_cm: null };
    await comPostgrestFalso(respostasDoBraquiarao(semAltura), async (url) => {
      const lido = await leitor(url).leitorDoPadrao.lerPadraoDoPasto(FAZENDA, 'braquiarao');

      assert.equal(lido.ok && lido.valor?.forrageira.alturas, 'sem_altura');
    });
  });

  await t.step('código fora da versão publicada lê nulo', async () => {
    await comPostgrestFalso(respostasDoBraquiarao(null), async (url) => {
      assert.deepEqual(await leitor(url).leitorDoPadrao.lerPadraoDoPasto(FAZENDA, 'capim'), {
        ok: true,
        valor: null,
      });
    });
  });

  await t.step('sem padrão de manejo publicado é defeito, não pasto sem padrão', async () => {
    await comPostgrestFalso(respostasDoBraquiarao(), async (url) => {
      await assert.rejects(() => leitor(url, null).leitorDoPadrao.lerPadraoDoPasto(FAZENDA, 'braquiarao'), ErroInterno);
    });
  });

  await t.step('banco com defeito vira falha_no_servidor', async () => {
    const respostas = { padrao_versao_vigente: () => Response.json({ code: 'XX000', message: 'x' }, { status: 500 }) };
    await comPostgrestFalso(respostas, async (url) => {
      assert.deepEqual(
        await leitor(url).leitorDoPadrao.lerPadraoDoPasto(FAZENDA, 'braquiarao'),
        falha({ codigo: 'falha_no_servidor' }),
      );
    });
  });
});
