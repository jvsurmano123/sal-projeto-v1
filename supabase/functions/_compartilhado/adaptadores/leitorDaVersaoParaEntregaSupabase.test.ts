import assert from 'node:assert/strict';
import type { ChaveDaVersaoParaEntrega, VersaoLidaParaEntrega } from '@central/aplicacao';
import { instanteDeTeste } from '@central/dominio/testes';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso, type RespostasDoPostgrest } from '../testes/postgrestFalso.ts';
import { textosDasPaginas } from '../testes/textoDoPdf.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarLeitorDaVersaoParaEntregaSupabase } from './leitorDaVersaoParaEntregaSupabase.ts';
import { gerarPdfDaEntrega } from './pdf-da-entrega/geradorDoPdfDaEntrega.ts';

const FAZENDA = '0190f3a2-7c4e-7a10-9b1d-0000000000fa';
const VERSAO = '0190f3a2-7c4e-7a10-9b1d-00000000d001';
const PASTO = '0190f3a2-7c4e-7a10-9b1d-0000000000a1';
const MINERAL = '0190f3a2-7c4e-7a10-9b1d-0000000005a1';
const LOTE = '0190f3a2-7c4e-7a10-9b1d-0000000001a1';
const CURVA = '0190f3a2-7c4e-7a10-9b1d-0000000002a1';
const AUTOR = '0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70';

const json = (corpo: unknown) => () => Response.json(corpo);

function versaoPublicada(entrada: unknown = null) {
  return {
    id: VERSAO,
    numero: 2,
    estado: 'publicada',
    vigente_desde: '2026-12-01',
    publicado_em: '2026-12-01T17:10:00+00:00',
    publicado_por: AUTOR,
    padrao_versoes: { categorias: 1 },
    entrada,
  };
}

function rotasDaVersao(versao: object): RespostasDoPostgrest {
  return {
    documento: json([{ id: '0190f3a2-7c4e-7a10-9b1d-00000000c001' }]),
    documento_versao: json([versao]),
    usuario: json({ nome: 'Renata Alves' }),
    fazenda: json({
      nome: 'Fazenda Boa Vista',
      municipio: 'Nova Xavantina',
      uf: 'MT',
      fuso: 'America/Cuiaba',
      cliente: { nome: 'Agropecuária Santa Luzia' },
    }),
  };
}

const RESULTADO_DO_PASTO = {
  pasto_id: PASTO,
  epoca: 'seca',
  dia_referencia: '2026-12-01',
  situacao: 'ocupado',
  area_efetiva_ha: 48.25,
  cabecas: 146,
  peso_medio_kg: 325.726,
  origem_peso: 'pesagem',
  carga_kg_pv_ha: 985.587,
  suporte_kg_pv_ha: 465.116,
  relacao_carga_suporte: 2.119,
  classificacao: 'acima_do_suporte',
};

const RESULTADO_DA_FAZENDA = {
  ...RESULTADO_DO_PASTO,
  pasto_id: null,
  situacao: 'fazenda',
  peso_medio_kg: null,
  origem_peso: 'estimado',
  relacao_carga_suporte: 0.9874,
  classificacao: 'dentro_do_suporte',
};

async function lerEGerar(rotas: RespostasDoPostgrest, chave: ChaveDaVersaoParaEntrega) {
  let lida: VersaoLidaParaEntrega | undefined;
  await comPostgrestFalso(rotas, async (url) => {
    const cliente = criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO });
    lida = await criarLeitorDaVersaoParaEntregaSupabase(cliente).lerVersao(chave);
  });
  if (lida?.situacao !== 'publicada') return { lida, textos: [] };
  const pdf = await gerarPdfDaEntrega({
    versao: lida.versao,
    geradoEm: instanteDeTeste('2026-12-01T18:32:00Z'),
    comentario: null,
  });
  return { lida, textos: (await textosDasPaginas(pdf)).flat() };
}

function exigirTextos(textos: ReadonlyArray<string>, esperados: ReadonlyArray<string>) {
  assert.deepEqual(
    esperados.filter((esperado) => !textos.includes(esperado)),
    [],
  );
}

const LOTACAO: ChaveDaVersaoParaEntrega = { fazendaId: FAZENDA, tipo: 'carga_suporte', ano: null, numero: 2 };

Deno.test(
  'D-724 · T-293 · o PDF da lotação mostra os números gravados na versão publicada, sem recalcular',
  async (t) => {
    await t.step('as linhas de carga_suporte_resultado viram os números do PDF', async () => {
      const { textos } = await lerEGerar(
        {
          ...rotasDaVersao(versaoPublicada()),
          carga_suporte_resultado: json([RESULTADO_DA_FAZENDA, RESULTADO_DO_PASTO]),
          carga_suporte_recomendacao: json([{ pasto_id: null, texto: 'Aliviar o Pasto 01 até a seca.' }]),
          pasto: json([{ id: PASTO, nome: 'Pasto 01', retiro: { nome: 'Sede' } }]),
        },
        LOTACAO,
      );

      exigirTextos(textos, ['Pasto 01 · Sede', '48', '146', '326', '986', '465', 'Acima 212%']);
      exigirTextos(textos, ['Fazenda · 1 pastos', 'Dentro', '99%', 'Aliviar o Pasto 01 até a seca.']);
      exigirTextos(textos, [
        'Versão 2 · publicada em 01/12/2026 por Renata Alves',
        'Agropecuária Santa Luzia · Fazenda Boa Vista',
      ]);
    });

    await t.step('versão em rascunho volta como não publicada, sem ler o conteúdo', async () => {
      const rascunho = {
        ...versaoPublicada(),
        estado: 'rascunho',
        vigente_desde: null,
        publicado_em: null,
        publicado_por: null,
      };

      const { lida } = await lerEGerar(rotasDaVersao(rascunho), LOTACAO);

      assert.deepEqual(lida, { situacao: 'nao_publicada' });
    });

    await t.step('versão que não existe volta vazia', async () => {
      const { lida } = await lerEGerar({ ...rotasDaVersao(versaoPublicada()), documento_versao: json([]) }, LOTACAO);

      assert.equal(lida, undefined);
    });
  },
);

Deno.test(
  'D-724 · T-293 · o PDF do planejamento forrageiro mostra o balanço gravado e a recomendação publicada',
  async () => {
    const { textos } = await lerEGerar(
      {
        ...rotasDaVersao(versaoPublicada({ premissas: [], recomendacao: 'Plantar 120 ha de milho.' })),
        planejamento_alimentar_resultado: json([
          {
            epoca: 'seca',
            oferta_kg_ms: 6039000,
            demanda_kg_ms: 8708000,
            saldo_kg_ms: -2669000,
            origem_peso: 'pesagem',
            silagem_deficit_kg_ms: 2669000,
            silagem_toneladas: 8087.879,
            silagem_hectares: 202.197,
          },
          {
            epoca: 'aguas',
            oferta_kg_ms: 6296400,
            demanda_kg_ms: 6166000,
            saldo_kg_ms: 130400,
            origem_peso: 'pesagem',
            silagem_deficit_kg_ms: null,
            silagem_toneladas: null,
            silagem_hectares: null,
          },
        ]),
        planejamento_alimentar_lote: json([{ lote_id: LOTE, curva_ganho_id: CURVA, peso_saida_kg: 551 }]),
        lote: json([{ id: LOTE, nome: 'B-01 · Bois' }]),
        curva_ganho: json([{ id: CURVA, nome: 'Boi · 5,5 @/ano' }]),
      },
      { fazendaId: FAZENDA, tipo: 'planejamento_alimentar', ano: 2027, numero: 2 },
    );

    exigirTextos(textos, [
      '6.296 t',
      '6.166 t',
      '+130 t',
      '6.039 t',
      '8.708 t',
      '−2.669 t',
      '8.088 t de silagem ·',
      '202 ha',
    ]);
    exigirTextos(textos, ['B-01 · Bois', 'Boi · 5,5 @/ano', '551 kg', 'Plantar 120 ha de milho.']);
  },
);

Deno.test(
  'D-047 · D-922 · D-921 · o PDF do PAN usa o R$/kg, o peso do saco e as categorias guardados na versão publicada',
  async () => {
    const { textos } = await lerEGerar(
      {
        ...rotasDaVersao(versaoPublicada()),
        pan_rebanho_planejado: json([{ mes: 1, cabecas: 250, categoria_animal: { codigo: 'garrote' } }]),
        pan_item: json([
          {
            mes: 1,
            suplemento_id: MINERAL,
            sem_suplementacao: false,
            g_cab_dia: 100,
            categoria_animal: { codigo: 'garrote' },
          },
        ]),
        pan_suplemento: json([{ suplemento_id: MINERAL, custo_kg: 2.8, peso_saco_kg: 25 }]),
        suplemento: json([{ id: MINERAL, nome: 'Mineral M' }]),
        'rpc/categorias_da_versao_do_documento': (pedido) => {
          const corpo = pedido.corpo;
          const id =
            typeof corpo === 'object' && corpo !== null && 'p_documento_versao_id' in corpo
              ? corpo.p_documento_versao_id
              : undefined;
          return Response.json(
            id === VERSAO
              ? [{ id: 'categoria-v1', codigo: 'garrote', nome: 'Garrote da v1', tecnica: false, ordem: 5 }]
              : [{ id: 'categoria-v2', codigo: 'garrote', nome: 'Garrote da v2', tecnica: false, ordem: 5 }],
          );
        },
      },
      { fazendaId: FAZENDA, tipo: 'pan', ano: 2027, numero: 2 },
    );

    exigirTextos(textos, ['Mineral M · saco 25 kg', '775,0', '31', '2,80', 'R$ 2.170,00', 'Garrote da v1', '250']);
    exigirTextos(textos, ['jan · Mineral M · 100 g', 'Total do ano']);
  },
);
