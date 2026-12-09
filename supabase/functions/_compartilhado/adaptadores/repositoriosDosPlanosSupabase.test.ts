import assert from 'node:assert/strict';
import type { CalendarioSanitarioInformado, PlanoDeTratosInformado } from '@central/dominio';
import { diaDeTeste } from '@central/dominio/testes';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso, type PedidoRecebido } from '../testes/postgrestFalso.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import {
  criarLeitorDoCadastroDoCalendarioSupabase,
  criarLeitorDoCadastroDoPlanoDeTratosSupabase,
} from './leitoresDoCadastroDosPlanosSupabase.ts';
import { criarRepositorioDoCalendarioSanitarioSupabase } from './repositorioDoCalendarioSanitarioSupabase.ts';
import { criarRepositorioDoPlanoDeTratosSupabase } from './repositorioDoPlanoDeTratosSupabase.ts';

const AUTOR = '0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70';
const FAZENDA = '0190f3a2-7c4e-7a10-9b1d-0000000000fa';
const VACA = '0190f3a2-7c4e-7a10-9b1d-0000000006a1';
const AFTOSA = '0190f3a2-7c4e-7a10-9b1d-0000000006b1';
const CALCARIO = '0190f3a2-7c4e-7a10-9b1d-0000000006c1';
const AROEIRA = '0190f3a2-7c4e-7a10-9b1d-0000000006d1';
const OPERACAO = '0190f3a2-7c4e-7a10-9b1d-0000000006e1';
const ANO = 2027;

const CALENDARIO: CalendarioSanitarioInformado = {
  itens: [{ categoriaId: VACA, mes: 5, produtoId: AFTOSA, dose: 2, unidadeDose: 'ml', obrigatorio: true }],
};

const PLANO: PlanoDeTratosInformado = {
  operacoes: [
    {
      id: OPERACAO,
      nome: 'Calagem das águas',
      insumoId: CALCARIO,
      doseKgHa: 2000,
      mes: 9,
      pastos: [{ pastoId: AROEIRA, areaHa: 40 }],
    },
  ],
};

function versaoPublicada(entrada: unknown) {
  return {
    id: 'versao-1',
    numero: 1,
    estado: 'publicada',
    vigente_desde: '2026-12-01',
    padrao_versoes: { categorias: 1 },
    regra_versao: '1',
    publicado_por: AUTOR,
    entrada,
  };
}

function documentoDoBanco(entrada: unknown) {
  return () =>
    Response.json([
      {
        id: 'documento-1',
        criado_em: '2026-12-01T00:00:00Z',
        revisao: 3,
        documento_versao: [versaoPublicada(entrada)],
      },
    ]);
}

function cliente(url: string) {
  return criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO });
}

function corpoDaChamada(pedidos: ReadonlyArray<PedidoRecebido>, rpc: string): unknown {
  return pedidos.find((pedido) => pedido.caminho === `rpc/${rpc}`)?.corpo;
}

Deno.test('D-353 · D-724 · repositório do calendário sanitário no Supabase', async (t) => {
  await t.step('versão publicada sem entrada (seed ou importação) é lida das linhas da versão', async () => {
    const respostas = {
      documento: documentoDoBanco(null),
      calendario_sanitario_item: () =>
        Response.json([
          { categoria_id: VACA, mes: 5, produto_id: AFTOSA, dose: 2, unidade_dose: 'ml', obrigatorio: true },
        ]),
    };
    await comPostgrestFalso(respostas, async (url, pedidos) => {
      const documento = await criarRepositorioDoCalendarioSanitarioSupabase(cliente(url), AUTOR).buscar(FAZENDA, ANO);

      assert.deepEqual(documento?.versoes[0]?.conteudo, CALENDARIO);
      assert.equal(documento.revisao, 3);
      const busca = pedidos.find((pedido) => pedido.caminho === 'calendario_sanitario_item')?.busca;
      assert.equal(busca?.get('documento_versao_id'), 'eq.versao-1');
    });
  });

  await t.step('versão com entrada é lida da entrada, sem consultar as linhas', async () => {
    await comPostgrestFalso({ documento: documentoDoBanco(CALENDARIO) }, async (url, pedidos) => {
      const documento = await criarRepositorioDoCalendarioSanitarioSupabase(cliente(url), AUTOR).buscar(FAZENDA, ANO);

      assert.deepEqual(documento?.versoes[0]?.conteudo, CALENDARIO);
      assert.equal(
        pedidos.some((pedido) => pedido.caminho === 'calendario_sanitario_item'),
        false,
      );
    });
  });

  await t.step('salvar grava a entrada inteira; publicar manda a mesma lista como conteúdo', async () => {
    const respostas = {
      'rpc/salvar_rascunho_de_documento': () => Response.json(4),
      'rpc/publicar_documento': () => Response.json('versao-2'),
    };
    await comPostgrestFalso(respostas, async (url, pedidos) => {
      const repositorio = criarRepositorioDoCalendarioSanitarioSupabase(cliente(url), AUTOR);
      await repositorio.guardar(FAZENDA, ANO, {
        documento: { versoes: [], rascunho: { conteudo: CALENDARIO, baseadoNa: null } },
        revisaoEsperada: 3,
      });
      const versao = {
        numero: 1,
        conteudo: CALENDARIO,
        vigenteDesde: diaDeTeste('2027-01-10'),
        versoesUsadas: { padroes: [{ tipo: 'categorias' as const, numero: 1 }], regra: 1 },
      };
      await repositorio.guardar(FAZENDA, ANO, { documento: { versoes: [versao], rascunho: null }, revisaoEsperada: 4 });

      assert.deepEqual(corpoDaChamada(pedidos, 'salvar_rascunho_de_documento'), {
        p_fazenda_id: FAZENDA,
        p_tipo: 'calendario_sanitario',
        p_entrada: CALENDARIO,
        p_autor_id: AUTOR,
        p_ano: ANO,
        p_revisao_esperada: 3,
      });
      assert.deepEqual(corpoDaChamada(pedidos, 'publicar_documento'), {
        p_fazenda_id: FAZENDA,
        p_tipo: 'calendario_sanitario',
        p_numero: 1,
        p_vigente_desde: '2027-01-10',
        p_padrao_versoes: { categorias: 1 },
        p_regra_versao: '1',
        p_entrada: CALENDARIO,
        p_conteudo: CALENDARIO,
        p_autor_id: AUTOR,
        p_ano: ANO,
        p_revisao_esperada: 4,
      });
    });
  });
});

Deno.test('D-327 · D-724 · repositório do plano de tratos no Supabase', async (t) => {
  await t.step('versão publicada sem entrada é lida das operações e dos pastos da versão', async () => {
    const respostas = {
      documento: documentoDoBanco(null),
      trato_operacao: () =>
        Response.json([
          {
            id: OPERACAO,
            nome: 'Calagem das águas',
            insumo_id: CALCARIO,
            dose_kg_ha: 2000,
            mes: 9,
            trato_operacao_pasto: [{ pasto_id: AROEIRA, area_ha: 40 }],
          },
        ]),
    };
    await comPostgrestFalso(respostas, async (url) => {
      const documento = await criarRepositorioDoPlanoDeTratosSupabase(cliente(url), AUTOR).buscar(FAZENDA, ANO);

      assert.deepEqual(documento?.versoes[0]?.conteudo, PLANO);
    });
  });

  await t.step('salvar grava as operações inteiras como entrada do tipo tratos', async () => {
    await comPostgrestFalso({ 'rpc/salvar_rascunho_de_documento': () => Response.json(1) }, async (url, pedidos) => {
      await criarRepositorioDoPlanoDeTratosSupabase(cliente(url), AUTOR).guardar(FAZENDA, ANO, {
        documento: { versoes: [], rascunho: { conteudo: PLANO, baseadoNa: null } },
        revisaoEsperada: 0,
      });

      assert.deepEqual(corpoDaChamada(pedidos, 'salvar_rascunho_de_documento'), {
        p_fazenda_id: FAZENDA,
        p_tipo: 'tratos',
        p_entrada: PLANO,
        p_autor_id: AUTOR,
        p_ano: ANO,
        p_revisao_esperada: 0,
      });
    });
  });
});

Deno.test('D-353 · D-327 · leitores do cadastro dos planos no Supabase', async (t) => {
  await t.step('categorias da versão vigente (sem as técnicas) e só insumos sanitários ativos', async () => {
    const respostas = {
      padrao_versao_vigente: () => Response.json({ id: 'padrao-categorias-2', numero: 2 }),
      categoria_animal: () => Response.json([{ id: VACA }]),
      insumo_fazenda: () => Response.json([{ id: AFTOSA }]),
    };
    await comPostgrestFalso(respostas, async (url, pedidos) => {
      const leitor = criarLeitorDoCadastroDoCalendarioSupabase(cliente(url));

      assert.deepEqual(await leitor.lerCategoriasVigentes(), { ok: true, valor: { numero: 2, ids: [VACA] } });
      assert.deepEqual(await leitor.lerProdutosSanitarios(FAZENDA), { ok: true, valor: [AFTOSA] });
      const categorias = pedidos.find((pedido) => pedido.caminho === 'categoria_animal')?.busca;
      assert.deepEqual(
        [categorias?.get('padrao_versao_id'), categorias?.get('tecnica')],
        ['eq.padrao-categorias-2', 'eq.false'],
      );
      const insumos = pedidos.find((pedido) => pedido.caminho === 'insumo_fazenda')?.busca;
      assert.deepEqual([insumos?.get('ativo'), insumos?.get('tipo')], ['eq.true', 'eq.sanidade']);
    });
  });

  await t.step('insumos e pastos ativos da fazenda, com a área oficial', async () => {
    const respostas = {
      insumo_fazenda: () => Response.json([{ id: CALCARIO }]),
      pasto: () => Response.json([{ id: AROEIRA, area_oficial_ha: 40 }]),
    };
    await comPostgrestFalso(respostas, async (url) => {
      const leitor = criarLeitorDoCadastroDoPlanoDeTratosSupabase(cliente(url));

      assert.deepEqual(await leitor.lerInsumosAtivos(FAZENDA), { ok: true, valor: [CALCARIO] });
      assert.deepEqual(await leitor.lerPastosAtivos(FAZENDA), {
        ok: true,
        valor: [{ id: AROEIRA, areaOficialHa: 40 }],
      });
    });
  });
});
