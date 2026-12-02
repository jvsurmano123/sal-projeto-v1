import assert from 'node:assert/strict';
import { ErroInterno, paraInstante } from '@central/dominio';
import { fracaoDeTeste, hectaresDeTeste, vedacaoDeTeste } from '@central/dominio/testes';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso } from '../testes/postgrestFalso.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import {
  criarLeitorDaCorrecaoPelaChaveSupabase,
  criarRepositorioDeCadastroDoNucleoSupabase,
} from './repositorioDeCadastroDoNucleoSupabase.ts';

const FAZENDA = '0190f3a2-7c4e-7a10-9b1d-0000000000fa';
const PASTO = '0190f3a2-7c4e-7a10-9b1d-0000000000a1';
const LOTE = '0190f3a2-7c4e-7a10-9b1d-0000000000c1';
const AUTOR = '0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70';
const CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000c4a1';
const GRAVADO_EM = '2027-01-10T16:00:00.25+00:00';

function cliente(url: string) {
  return criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO });
}

function repositorio(url: string) {
  return criarRepositorioDeCadastroDoNucleoSupabase(cliente(url), { chave: CHAVE });
}

Deno.test('D-913 · D-917 · D-830 · ENG-090 · issue 342 · repositório do cadastro do núcleo no Supabase', async (t) => {
  await t.step('lê o pasto ativo da fazenda com a área oficial e a produção sem desconto', async () => {
    const respostas = { pasto: () => Response.json({ id: PASTO, area_oficial_ha: 48.5 }) };
    await comPostgrestFalso(respostas, async (url, pedidos) => {
      const lido = await repositorio(url).lerPasto(FAZENDA, PASTO);

      assert.deepEqual(lido, {
        ok: true,
        valor: { id: PASTO, areaFormada: hectaresDeTeste(48.5), fracaoDeProducaoEfetiva: fracaoDeTeste(1) },
      });
      const busca = pedidos.at(0)?.busca;
      assert.deepEqual(
        ['fazenda_id', 'id', 'ativo'].map((filtro) => busca?.get(filtro)),
        [`eq.${FAZENDA}`, `eq.${PASTO}`, 'eq.true'],
      );
    });
  });

  await t.step('pasto sem área oficial não serve para o ajuste e lê nulo', async () => {
    const respostas = { pasto: () => Response.json({ id: PASTO, area_oficial_ha: null }) };
    await comPostgrestFalso(respostas, async (url) => {
      assert.deepEqual(await repositorio(url).lerPasto(FAZENDA, PASTO), { ok: true, valor: null });
    });
  });

  await t.step('D-830 · lê a categoria do lote e a situação da revisão da importação', async () => {
    const respostas = {
      'rpc/ler_lote_para_revisar': () => Response.json([{ categoria: 'a_revisar', revisao: 'pendente' }]),
    };
    await comPostgrestFalso(respostas, async (url, pedidos) => {
      const lido = await repositorio(url).lerLoteParaRevisar(FAZENDA, LOTE);

      assert.deepEqual(lido, {
        ok: true,
        valor: { id: LOTE, categoria: 'a_revisar', revisaoDaImportacao: 'pendente' },
      });
      assert.deepEqual(pedidos.at(0)?.corpo, { p_fazenda_id: FAZENDA, p_lote_id: LOTE });
    });
  });

  await t.step('lote que não existe na fazenda lê nulo; categoria desconhecida é defeito', async () => {
    await comPostgrestFalso({ 'rpc/ler_lote_para_revisar': () => Response.json([]) }, async (url) => {
      assert.deepEqual(await repositorio(url).lerLoteParaRevisar(FAZENDA, LOTE), { ok: true, valor: null });
    });
    const desconhecida = {
      'rpc/ler_lote_para_revisar': () => Response.json([{ categoria: 'boi', revisao: 'pendente' }]),
    };
    await comPostgrestFalso(desconhecida, async (url) => {
      await assert.rejects(() => repositorio(url).lerLoteParaRevisar(FAZENDA, LOTE), ErroInterno);
    });
  });

  await t.step('ENG-090 · D-048 · guarda os parâmetros com a chave, o ajuste em colunas e o autor', async () => {
    const respostas = { 'rpc/guardar_parametros_do_pasto': () => Response.json(GRAVADO_EM) };
    await comPostgrestFalso(respostas, async (url, pedidos) => {
      const parametros = {
        fazendaId: FAZENDA,
        pastoId: PASTO,
        forrageiraId: 'braquiarao',
        fracaoDaAreaEfetiva: fracaoDeTeste(0.8),
        ajuste: { justificativa: 'Baixada úmida', valores: { producaoPotencial: 9500, ofertaDeForragemNaSeca: 0.04 } },
        autorId: AUTOR,
        ajustadoEm: paraInstante(0),
      };

      const guardado = await repositorio(url).guardarParametrosDoPasto(parametros);

      assert.deepEqual(guardado, {
        ok: true,
        valor: { ...parametros, ajustadoEm: paraInstante(Date.parse(GRAVADO_EM)) },
      });
      assert.deepEqual(pedidos.at(0)?.corpo, {
        p_chave: CHAVE,
        p_fazenda_id: FAZENDA,
        p_pasto_id: PASTO,
        p_forrageira_codigo: 'braquiarao',
        p_aee_fracao: 0.8,
        p_autor_id: AUTOR,
        p_justificativa: 'Baixada úmida',
        p_producao_potencial_kg_ms_ha: 9500,
        p_oferta_forragem_seca: 0.04,
      });
    });
  });

  await t.step('D-913 · sem ajuste, não manda justificativa nem valor', async () => {
    const respostas = { 'rpc/guardar_parametros_do_pasto': () => Response.json(GRAVADO_EM) };
    await comPostgrestFalso(respostas, async (url, pedidos) => {
      await repositorio(url).guardarParametrosDoPasto({
        fazendaId: FAZENDA,
        pastoId: PASTO,
        forrageiraId: 'braquiarao',
        fracaoDaAreaEfetiva: fracaoDeTeste(0.9),
        ajuste: null,
        autorId: AUTOR,
        ajustadoEm: paraInstante(0),
      });

      const corpo = pedidos.at(0)?.corpo;
      assert.ok(typeof corpo === 'object' && corpo !== null);
      assert.deepEqual(Object.keys(corpo).sort(), [
        'p_aee_fracao',
        'p_autor_id',
        'p_chave',
        'p_fazenda_id',
        'p_forrageira_codigo',
        'p_pasto_id',
      ]);
    });
  });

  await t.step('ENG-090 · D-917 · registra a vedação com a chave e devolve o instante gravado', async () => {
    const respostas = { 'rpc/registrar_vedacao_do_pasto': () => Response.json(GRAVADO_EM) };
    await comPostgrestFalso(respostas, async (url, pedidos) => {
      const vedacao = {
        fazendaId: FAZENDA,
        pastoId: PASTO,
        vedacao: vedacaoDeTeste('2027-02-01', '2027-06-30'),
        motivo: 'reforma' as const,
        autorId: AUTOR,
        registradaEm: paraInstante(Date.parse('2027-01-10T16:00:00Z')),
      };

      const guardada = await repositorio(url).guardarVedacao(vedacao);

      assert.deepEqual(guardada, {
        ok: true,
        valor: { ...vedacao, registradaEm: paraInstante(Date.parse(GRAVADO_EM)) },
      });
      assert.deepEqual(pedidos.at(0)?.corpo, {
        p_chave: CHAVE,
        p_fazenda_id: FAZENDA,
        p_pasto_id: PASTO,
        p_inicio: '2027-02-01',
        p_fim: '2027-06-30',
        p_motivo: 'reforma',
        p_autor_id: AUTOR,
        p_registrada_em: '2027-01-10T16:00:00.000Z',
      });
    });
  });

  await t.step('ENG-090 · D-830 · corrige a categoria com a chave e o revisor', async () => {
    const respostas = { 'rpc/corrigir_categoria_do_lote_importado': () => Response.json(GRAVADO_EM) };
    await comPostgrestFalso(respostas, async (url, pedidos) => {
      const revisada = {
        fazendaId: FAZENDA,
        loteId: LOTE,
        categoria: 'garrote' as const,
        revisorId: AUTOR,
        revisadaEm: paraInstante(Date.parse('2027-01-10T16:00:00Z')),
      };

      const guardada = await repositorio(url).guardarCategoriaRevisada(revisada);

      assert.deepEqual(guardada, {
        ok: true,
        valor: { ...revisada, revisadaEm: paraInstante(Date.parse(GRAVADO_EM)) },
      });
      assert.deepEqual(pedidos.at(0)?.corpo, {
        p_chave: CHAVE,
        p_fazenda_id: FAZENDA,
        p_lote_id: LOTE,
        p_categoria_codigo: 'garrote',
        p_revisor_id: AUTOR,
        p_revisada_em: '2027-01-10T16:00:00.000Z',
      });
    });
  });

  await t.step('ENG-090 · lê a correção já aplicada pela chave no evento mudanca_categoria', async () => {
    const evento = {
      fazenda_id: FAZENDA,
      autor_id: AUTOR,
      registrado_em: GRAVADO_EM,
      payload: { lote_id: LOTE, categoria: 'garrote', sexo: 'macho' },
    };
    await comPostgrestFalso({ evento: () => Response.json(evento) }, async (url, pedidos) => {
      const lida = await criarLeitorDaCorrecaoPelaChaveSupabase(cliente(url))(CHAVE);

      assert.deepEqual(lida, {
        ok: true,
        valor: {
          fazendaId: FAZENDA,
          loteId: LOTE,
          categoria: 'garrote',
          revisorId: AUTOR,
          revisadaEm: paraInstante(Date.parse(GRAVADO_EM)),
        },
      });
      const busca = pedidos.at(0)?.busca;
      assert.deepEqual(
        ['id', 'tipo'].map((filtro) => busca?.get(filtro)),
        [`eq.${CHAVE}`, 'eq.mudanca_categoria'],
      );
    });
  });

  await t.step('banco com defeito vira falha_no_servidor', async () => {
    const respostas = {
      'rpc/registrar_vedacao_do_pasto': () => Response.json({ code: 'XX000', message: 'x' }, { status: 500 }),
    };
    await comPostgrestFalso(respostas, async (url) => {
      const guardada = await repositorio(url).guardarVedacao({
        fazendaId: FAZENDA,
        pastoId: PASTO,
        vedacao: vedacaoDeTeste('2027-02-01', '2027-06-30'),
        motivo: 'vedacao',
        autorId: AUTOR,
        registradaEm: paraInstante(0),
      });
      assert.deepEqual(guardada, { ok: false, erro: { codigo: 'falha_no_servidor' } });
    });
  });
});

Deno.test(
  'ENG-090 · D-331 · D-924 · issue 342 · chave com outro conteúdo e vedação sobreposta saem do banco com o código certo',
  async () => {
    const vedacao = {
      fazendaId: FAZENDA,
      pastoId: PASTO,
      vedacao: vedacaoDeTeste('2027-02-01', '2027-06-30'),
      motivo: 'vedacao' as const,
      autorId: AUTOR,
      registradaEm: paraInstante(0),
    };
    const recusa = (code: string) => () => Response.json({ code, message: 'x' }, { status: 409 });
    await comPostgrestFalso({ 'rpc/registrar_vedacao_do_pasto': recusa('23505') }, async (url) => {
      assert.deepEqual(await repositorio(url).guardarVedacao(vedacao), {
        ok: false,
        erro: { codigo: 'chave_reutilizada' },
      });
    });
    await comPostgrestFalso({ 'rpc/registrar_vedacao_do_pasto': recusa('23P01') }, async (url) => {
      assert.deepEqual(await repositorio(url).guardarVedacao(vedacao), {
        ok: false,
        erro: { codigo: 'vedacao_sobreposta', pastoId: PASTO },
      });
    });
  },
);
