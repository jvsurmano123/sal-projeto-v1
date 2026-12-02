import assert from 'node:assert/strict';
import { lerLotacao, lerPlanejamentoForrageiro, type ConteudoDaLotacao } from '@central/aplicacao';
import { criarRelogioEmMemoria } from '@central/aplicacao/testes/emMemoria.ts';
import {
  FAZENDA_EXEMPLO,
  LOTES_DA_FAZENDA_EXEMPLO,
  PADROES_VIGENTES,
  PASTAGEM_DA_FAZENDA_EXEMPLO,
} from '@central/aplicacao/testes/fazendaExemplo.ts';
import {
  criarLeitorDePadroesEmMemoria,
  criarLeitorDePastagemEmMemoria,
  criarLeitorDeRebanhoEmMemoria,
} from '@central/aplicacao/testes/lotacaoEmMemoria.ts';
import { esquemaDaEntradaDoPan, type EntradaDaLotacao } from '@central/contratos';
import { ErroInterno, type DiaDaFazenda, type VersoesUsadas } from '@central/dominio';
import { diaDeTeste, instanteDeTeste } from '@central/dominio/testes';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso, type PedidoRecebido } from '../testes/postgrestFalso.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarRepositorioDaLotacaoSupabase, resultadosDaLotacao } from './repositorioDaLotacaoSupabase.ts';
import { criarRepositorioDoPanSupabase, versaoDoPanDaEntrada } from './repositorioDoPanSupabase.ts';
import {
  criarRepositorioDoPlanejamentoForrageiroSupabase,
  entradaDoConteudoDoPlanejamento,
  resultadosDoPlanejamento,
} from './repositorioDoPlanejamentoForrageiroSupabase.ts';

const AUTOR = '0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70';
const FAZENDA = '0190f3a2-7c4e-7a10-9b1d-0000000000fa';
const MINERAL = '0190f3a2-7c4e-7a10-9b1d-0000000005a1';
const HOJE: DiaDaFazenda = diaDeTeste('2027-01-10');
const VERSOES_USADAS: VersoesUsadas = {
  padroes: [
    { tipo: 'forrageiras', numero: 4 },
    { tipo: 'parametros_manejo', numero: 2 },
    { tipo: 'categorias', numero: 1 },
  ],
  regra: 1,
};
const RECOMENDACAO = { geral: 'Segurar compras até a seca.', porPasto: [] };

const calculo = {
  pastagem: criarLeitorDePastagemEmMemoria({ [FAZENDA_EXEMPLO.id]: PASTAGEM_DA_FAZENDA_EXEMPLO }),
  padroes: criarLeitorDePadroesEmMemoria(PADROES_VIGENTES, {}),
  rebanho: criarLeitorDeRebanhoEmMemoria({ [FAZENDA_EXEMPLO.id]: LOTES_DA_FAZENDA_EXEMPLO }),
  relogio: criarRelogioEmMemoria(instanteDeTeste('2027-01-10T12:00:00-04:00')),
};

async function conteudoDaLotacao(): Promise<ConteudoDaLotacao> {
  const lotacao = await lerLotacao(calculo, { fazenda: FAZENDA_EXEMPLO, epoca: 'seca' });
  if (!lotacao.ok) throw new ErroInterno('o cenário da lotação deveria calcular');
  return { lotacao: lotacao.valor, recomendacao: RECOMENDACAO };
}

async function conteudoDoPlanejamento() {
  const planejamento = await lerPlanejamentoForrageiro(calculo, {
    fazenda: FAZENDA_EXEMPLO,
    ano: 2027,
    premissasInformadas: [],
  });
  if (!planejamento.ok) throw new ErroInterno('o cenário do planejamento deveria calcular');
  return { planejamento: planejamento.valor, recomendacao: 'Plantar milho para silagem.' };
}

function versaoDoBanco(numero: number, estado: string, entrada: unknown) {
  return {
    id: `versao-${String(numero)}`,
    numero,
    estado,
    vigente_desde: estado === 'publicada' ? '2026-12-01' : null,
    padrao_versoes: estado === 'publicada' ? { forrageiras: 4, parametros_manejo: 2, categorias: 1 } : {},
    regra_versao: estado === 'publicada' ? '1' : null,
    publicado_por: estado === 'publicada' ? AUTOR : null,
    entrada,
  };
}

function documentoDoBanco(...versoes: ReturnType<typeof versaoDoBanco>[]) {
  return () =>
    Response.json([{ id: 'documento-1', criado_em: '2026-12-01T00:00:00Z', revisao: 5, documento_versao: versoes }]);
}

function corpoDaChamada(pedidos: ReadonlyArray<PedidoRecebido>, rpc: string): unknown {
  return pedidos.find((pedido) => pedido.caminho === `rpc/${rpc}`)?.corpo;
}

function cliente(url: string) {
  return criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO });
}

const FAZENDA_DO_BANCO = () => Response.json([{ id: FAZENDA, fuso: 'America/Cuiaba' }]);

Deno.test('D-722 · D-724 · repositório da lotação no Supabase', async (t) => {
  const conteudo = await conteudoDaLotacao();

  await t.step('lê a vigente e o rascunho recalculando pelo domínio com as entradas guardadas', async () => {
    const recalculadas: EntradaDaLotacao[] = [];
    const respostas = {
      documento: documentoDoBanco(
        versaoDoBanco(1, 'publicada', { epoca: 'aguas', recomendacao: RECOMENDACAO }),
        versaoDoBanco(2, 'rascunho', { epoca: 'seca', recomendacao: RECOMENDACAO }),
      ),
      fazenda: FAZENDA_DO_BANCO,
    };
    await comPostgrestFalso(respostas, async (url, pedidos) => {
      const repositorio = criarRepositorioDaLotacaoSupabase(cliente(url), AUTOR, {
        lerFazenda: () => Promise.resolve(FAZENDA_EXEMPLO),
        recalcular: (_fazenda, entrada) => {
          recalculadas.push(entrada);
          return Promise.resolve(conteudo);
        },
      });

      const documento = await repositorio.buscar(FAZENDA);

      assert.ok(documento);
      assert.deepEqual(
        documento.versoes.map(({ numero, vigenteDesde, versoesUsadas }) => ({ numero, vigenteDesde, versoesUsadas })),
        [{ numero: 1, vigenteDesde: '2026-12-01', versoesUsadas: VERSOES_USADAS }],
      );
      assert.deepEqual(documento.rascunho, { conteudo, baseadoNa: 1 });
      assert.deepEqual(
        recalculadas.map(({ epoca }) => epoca),
        ['aguas', 'seca'],
      );
      const busca = pedidos.find((pedido) => pedido.caminho === 'documento')?.busca;
      assert.deepEqual(
        ['fazenda_id', 'tipo', 'ano'].map((filtro) => busca?.get(filtro) ?? null),
        [`eq.${FAZENDA}`, 'eq.carga_suporte', null],
      );
    });
  });

  await t.step('salvar o rascunho grava só a entrada do consultor, com o autor', async () => {
    await comPostgrestFalso({ 'rpc/salvar_rascunho_de_documento': () => Response.json(1) }, async (url, pedidos) => {
      const repositorio = criarRepositorioDaLotacaoSupabase(cliente(url), AUTOR, {
        lerFazenda: () => Promise.resolve(FAZENDA_EXEMPLO),
        recalcular: () => Promise.resolve(conteudo),
      });

      const salvo = await repositorio.guardar(FAZENDA, {
        documento: { versoes: [], rascunho: { conteudo, baseadoNa: null } },
        revisaoEsperada: 0,
      });

      assert.equal(salvo.ok && salvo.valor.revisao, 1);

      assert.deepEqual(corpoDaChamada(pedidos, 'salvar_rascunho_de_documento'), {
        p_fazenda_id: FAZENDA,
        p_tipo: 'carga_suporte',
        p_entrada: { epoca: 'seca', recomendacao: RECOMENDACAO },
        p_autor_id: AUTOR,
        p_revisao_esperada: 0,
      });
    });
  });

  await t.step('D-722 · publicar grava o resultado calculado no servidor e as versões de padrão usadas', async () => {
    await comPostgrestFalso({ 'rpc/publicar_documento': () => Response.json('versao-1') }, async (url, pedidos) => {
      const repositorio = criarRepositorioDaLotacaoSupabase(cliente(url), AUTOR, {
        lerFazenda: () => Promise.resolve(FAZENDA_EXEMPLO),
        recalcular: () => Promise.resolve(conteudo),
      });
      const versao = { numero: 1, conteudo, vigenteDesde: HOJE, versoesUsadas: VERSOES_USADAS };

      await repositorio.guardar(FAZENDA, { documento: { versoes: [versao], rascunho: null }, revisaoEsperada: 4 });

      const resultados = resultadosDaLotacao(conteudo.lotacao);
      assert.deepEqual(corpoDaChamada(pedidos, 'publicar_documento'), {
        p_fazenda_id: FAZENDA,
        p_tipo: 'carga_suporte',
        p_numero: 1,
        p_vigente_desde: '2027-01-10',
        p_padrao_versoes: { forrageiras: 4, parametros_manejo: 2, categorias: 1 },
        p_regra_versao: '1',
        p_entrada: { epoca: 'seca', recomendacao: RECOMENDACAO },
        p_conteudo: { recomendacoes: [{ pastoId: null, texto: RECOMENDACAO.geral }], resultados },
        p_autor_id: AUTOR,
        p_revisao_esperada: 4,
      });
      assert.deepEqual(resultados[0] && [resultados[0].situacao, resultados[0].pastoId, resultados[0].cabecas], [
        'fazenda',
        null,
        447,
      ]);
      assert.equal(
        resultados.length,
        conteudo.lotacao.pastos.filter(({ situacao }) => situacao === 'calculada').length + 1,
      );
    });
  });

  await t.step('D-724 · documento que mudou no meio do caminho devolve rascunho_desatualizado', async () => {
    const respostas = {
      'rpc/publicar_documento': () => Response.json({ code: '40001', message: 'não é a próxima' }, { status: 409 }),
    };
    await comPostgrestFalso(respostas, async (url) => {
      const repositorio = criarRepositorioDaLotacaoSupabase(cliente(url), AUTOR, {
        lerFazenda: () => Promise.resolve(FAZENDA_EXEMPLO),
        recalcular: () => Promise.resolve(conteudo),
      });
      const versao = { numero: 2, conteudo, vigenteDesde: HOJE, versoesUsadas: VERSOES_USADAS };

      assert.deepEqual(
        await repositorio.guardar(FAZENDA, { documento: { versoes: [versao], rascunho: null }, revisaoEsperada: 4 }),
        { ok: false, erro: { codigo: 'rascunho_desatualizado', revisaoEsperada: 4 } },
      );
    });
  });

  await t.step('fazenda sem documento de lotação lê indefinido', async () => {
    await comPostgrestFalso({ documento: () => Response.json([]) }, async (url) => {
      const repositorio = criarRepositorioDaLotacaoSupabase(cliente(url), AUTOR, {
        lerFazenda: () => Promise.resolve(FAZENDA_EXEMPLO),
        recalcular: () => Promise.resolve(conteudo),
      });

      assert.equal(await repositorio.buscar(FAZENDA), undefined);
    });
  });
});

Deno.test('D-349 · D-722 · repositório do planejamento forrageiro no Supabase', async (t) => {
  const conteudo = await conteudoDoPlanejamento();

  await t.step('busca o documento do ano e recalcula o rascunho com as premissas guardadas', async () => {
    const premissas = [{ loteId: MINERAL, curva: { grupo: 'Boi', pesoDeVendaEmQuilos: 525 } }];
    const respostas = {
      documento: documentoDoBanco(versaoDoBanco(1, 'rascunho', { premissas, recomendacao: 'Silagem.' })),
      fazenda: FAZENDA_DO_BANCO,
    };
    await comPostgrestFalso(respostas, async (url, pedidos) => {
      const recalculadas: unknown[] = [];
      const repositorio = criarRepositorioDoPlanejamentoForrageiroSupabase(cliente(url), AUTOR, {
        lerFazenda: () => Promise.resolve(FAZENDA_EXEMPLO),
        recalcular: (_fazenda, ano, entrada) => {
          recalculadas.push({ ano, entrada });
          return Promise.resolve(conteudo);
        },
      });

      const documento = await repositorio.buscar(FAZENDA, 2027);

      assert.deepEqual(documento, { versoes: [], rascunho: { conteudo, baseadoNa: null }, revisao: 5 });
      assert.deepEqual(recalculadas, [{ ano: 2027, entrada: { premissas, recomendacao: 'Silagem.' } }]);
      assert.equal(pedidos.find((pedido) => pedido.caminho === 'documento')?.busca.get('ano'), 'eq.2027');
    });
  });

  await t.step('publicar grava a premissa de cada lote e o balanço das duas épocas', async () => {
    await comPostgrestFalso({ 'rpc/publicar_documento': () => Response.json('versao-1') }, async (url, pedidos) => {
      const repositorio = criarRepositorioDoPlanejamentoForrageiroSupabase(cliente(url), AUTOR, {
        lerFazenda: () => Promise.resolve(FAZENDA_EXEMPLO),
        recalcular: () => Promise.resolve(conteudo),
      });
      const versao = { numero: 1, conteudo, vigenteDesde: HOJE, versoesUsadas: VERSOES_USADAS };

      await repositorio.guardar(FAZENDA, 2027, {
        documento: { versoes: [versao], rascunho: null },
        revisaoEsperada: 3,
      });

      assert.deepEqual(corpoDaChamada(pedidos, 'publicar_documento'), {
        p_fazenda_id: FAZENDA,
        p_tipo: 'planejamento_alimentar',
        p_numero: 1,
        p_vigente_desde: '2027-01-10',
        p_padrao_versoes: { forrageiras: 4, parametros_manejo: 2, categorias: 1 },
        p_regra_versao: '1',
        p_entrada: entradaDoConteudoDoPlanejamento(conteudo),
        p_conteudo: {
          lotes: conteudo.planejamento.premissas.map(({ loteId, curva }) => ({
            loteId,
            grupo: curva?.grupo ?? null,
            pesoSaidaKg: curva?.pesoDeVendaEmQuilos ?? null,
          })),
          resultados: resultadosDoPlanejamento(conteudo.planejamento),
        },
        p_autor_id: AUTOR,
        p_ano: 2027,
        p_revisao_esperada: 3,
      });
      assert.deepEqual(
        resultadosDoPlanejamento(conteudo.planejamento).map(({ epoca, demandaKgMs }) => [epoca, demandaKgMs]),
        [
          ['aguas', conteudo.planejamento.balanco.aguas.demandaEmKgMs],
          ['seca', conteudo.planejamento.balanco.seca.demandaEmKgMs],
        ],
      );
    });
  });
});

Deno.test('R-08 · D-724 · repositório do PAN no Supabase', async (t) => {
  const celulaComMineral = {
    categoria: 'garrote',
    mes: 1,
    cabecas: 120,
    celula: { tipo: 'suplemento', suplemento: MINERAL, consumo: 100 },
  };
  const entradaDoRascunho = {
    ano: 2027,
    celulas: [celulaComMineral, { categoria: 'garrote', mes: 2, cabecas: 118, celula: { tipo: 'vazia' } }],
    suplementos: [],
  };

  await t.step('a versão publicada vem das linhas do PAN e o rascunho da entrada guardada', async () => {
    const respostas = {
      documento: documentoDoBanco(versaoDoBanco(1, 'publicada', null), versaoDoBanco(2, 'rascunho', entradaDoRascunho)),
      pan_rebanho_planejado: () =>
        Response.json([
          { mes: 1, cabecas: 120, categoria_animal: { codigo: 'garrote' } },
          { mes: 2, cabecas: 118, categoria_animal: { codigo: 'garrote' } },
        ]),
      pan_item: () =>
        Response.json([
          {
            mes: 1,
            suplemento_id: MINERAL,
            sem_suplementacao: false,
            g_cab_dia: 100,
            categoria_animal: { codigo: 'garrote' },
          },
          {
            mes: 2,
            suplemento_id: null,
            sem_suplementacao: true,
            g_cab_dia: null,
            categoria_animal: { codigo: 'garrote' },
          },
        ]),
      pan_suplemento: () => Response.json([{ suplemento_id: MINERAL, custo_kg: 2.8, peso_saco_kg: null }]),
    };
    await comPostgrestFalso(respostas, async (url) => {
      const lido = await criarRepositorioDoPanSupabase(cliente(url), AUTOR).ler(FAZENDA, 2027);

      assert.ok(lido.ok && lido.valor !== null);
      assert.deepEqual(lido.valor.versoes[0]?.conteudo, {
        ano: 2027,
        celulas: [
          { ...celulaComMineral, celula: { tipo: 'suplemento', suplemento: MINERAL, consumo: 100 } },
          { categoria: 'garrote', mes: 2, cabecas: 118, celula: { tipo: 'sem_suplementacao' } },
        ],
        suplementos: [{ suplemento: MINERAL, pesoDoSaco: { tipo: 'sem_peso_do_saco' }, custoPorKg: 2.8 }],
      });
      assert.deepEqual(lido.valor.rascunho, {
        conteudo: { ...entradaDoRascunho, suplementos: [] },
        baseadoNa: 1,
      });
      assert.equal(lido.valor.revisao, 5);
    });
  });

  await t.step('publicar grava as cabeças de toda célula e o item só da célula preenchida', async () => {
    const respostas = {
      documento: documentoDoBanco(versaoDoBanco(1, 'rascunho', entradaDoRascunho)),
      'rpc/publicar_documento': () => Response.json('versao-1'),
    };
    await comPostgrestFalso(respostas, async (url, pedidos) => {
      const repositorio = criarRepositorioDoPanSupabase(cliente(url), AUTOR);
      const lido = await repositorio.ler(FAZENDA, 2027);
      assert.ok(lido.ok && lido.valor?.rascunho);
      const versao = {
        numero: 1,
        conteudo: lido.valor.rascunho.conteudo,
        vigenteDesde: HOJE,
        versoesUsadas: { padroes: [{ tipo: 'categorias' as const, numero: 1 }], regra: 1 },
      };

      const salvo = await repositorio.salvar(FAZENDA, 2027, {
        documento: { versoes: [versao], rascunho: null },
        revisaoEsperada: lido.valor.revisao,
      });

      assert.equal(salvo.ok && salvo.valor.revisao, 6);

      assert.deepEqual(corpoDaChamada(pedidos, 'publicar_documento'), {
        p_fazenda_id: FAZENDA,
        p_tipo: 'pan',
        p_numero: 1,
        p_vigente_desde: '2027-01-10',
        p_padrao_versoes: { categorias: 1 },
        p_regra_versao: '1',
        p_entrada: entradaDoRascunho,
        p_conteudo: {
          celulas: [
            { categoria: 'garrote', mes: 1, cabecas: 120, suplementoId: MINERAL, semSuplementacao: false, gramas: 100 },
            { categoria: 'garrote', mes: 2, cabecas: 118, suplementoId: null, semSuplementacao: false, gramas: null },
          ],
          suplementos: [],
        },
        p_autor_id: AUTOR,
        p_ano: 2027,
        p_revisao_esperada: 5,
      });
    });
  });

  await t.step(
    'D-724 · rascunho do PAN mudou depois da leitura: devolve rascunho_desatualizado e não sobrescreve',
    async () => {
      const respostas = {
        'rpc/salvar_rascunho_de_documento': () =>
          Response.json({ code: '40001', message: 'o rascunho mudou depois da leitura' }, { status: 409 }),
      };
      await comPostgrestFalso(respostas, async (url, pedidos) => {
        const repositorio = criarRepositorioDoPanSupabase(cliente(url), AUTOR);
        const documento = {
          versoes: [],
          rascunho: { conteudo: versaoDoPanDaEntrada(esquemaDaEntradaDoPan.parse(entradaDoRascunho)), baseadoNa: null },
        };

        const salvo = await repositorio.salvar(FAZENDA, 2027, { documento, revisaoEsperada: 3 });

        assert.deepEqual(salvo, { ok: false, erro: { codigo: 'rascunho_desatualizado', revisaoEsperada: 3 } });
        assert.deepEqual(
          pedidos.map(({ caminho }) => caminho),
          ['rpc/salvar_rascunho_de_documento'],
        );
        const corpo = corpoDaChamada(pedidos, 'salvar_rascunho_de_documento');
        assert.ok(typeof corpo === 'object' && corpo !== null && 'p_revisao_esperada' in corpo);
        assert.equal(corpo.p_revisao_esperada, 3);
      });
    },
  );

  await t.step('entrada do PAN fora do formato é defeito, não PAN vazio', async () => {
    const respostas = { documento: documentoDoBanco(versaoDoBanco(1, 'rascunho', { ano: 2027 })) };
    await comPostgrestFalso(respostas, async (url) => {
      await assert.rejects(criarRepositorioDoPanSupabase(cliente(url), AUTOR).ler(FAZENDA, 2027), ErroInterno);
    });
  });
});
