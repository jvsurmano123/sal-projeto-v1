import assert from 'node:assert/strict';
import { diaDeTeste } from '@central/dominio/testes';
import {
  AMBIENTE_DO_POSTGREST_FALSO,
  comPostgrestFalso,
  type PedidoRecebido,
  type RespostasDoPostgrest,
} from '../testes/postgrestFalso.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { lerIndicadoresDaSaude } from './metasDaSaudeSupabase.ts';

const FAZENDA = '0190f3a2-7c4e-7a10-9b1d-0000000000fa';
const PADRAO = {
  indicadores: [
    { id: 'gmd', logica: 'Maior é melhor' },
    { id: 'mortalidade', logica: 'Menor é melhor' },
    { id: 'consumo', logica: 'Perto é melhor' },
  ],
};
const ENTRADA = {
  indicadores: [
    { id: 'mortalidade', sugestao: '3', acordado: '1,0%' },
    { id: 'consumo', sugestao: 100, acordado: null },
  ],
};

function rotas(documento: unknown): RespostasDoPostgrest {
  return {
    padrao_versao_vigente: () => Response.json([{ id: 'versao-das-metas' }]),
    padrao_documento: () => Response.json([{ conteudo: PADRAO }]),
    documento: () => Response.json(documento === null ? [] : [documento]),
    documento_versao: () => Response.json([{ entrada: ENTRADA }]),
    'rpc/realizado_das_metas': () =>
      Response.json([
        { indicador: 'mortalidade', mes: 1, valor: 1.5 },
        { indicador: 'mortalidade', mes: 2, valor: 1.5 },
        { indicador: 'gmd', mes: 1, valor: 0.7 },
      ]),
  };
}

async function ler(documento: unknown) {
  let lidos: unknown;
  let pedidos: ReadonlyArray<PedidoRecebido> = [];
  await comPostgrestFalso(rotas(documento), async (url, recebidos) => {
    const cliente = criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO });
    lidos = await lerIndicadoresDaSaude(cliente, FAZENDA, diaDeTeste('2026-04-15'));
    pedidos = recebidos;
  });
  return { lidos, pedidos };
}

Deno.test(
  'D-1020 · o motor lê as metas publicadas do ano, aceita meta com unidade, conta mês sem morte como 0% e só o indicador com meta e realizado',
  async () => {
    const { lidos, pedidos } = await ler({ versao_publicada_id: 'versao-publicada' });

    assert.deepEqual(lidos, { ok: true, valor: [{ area: 'rebanho', estado: 'ok', peso: 1 }] });
    const documento = pedidos.find(({ caminho }) => caminho === 'documento');
    assert.ok(documento);
    assert.equal(documento.busca.get('ano'), 'eq.2026');
    assert.equal(documento.busca.get('tipo'), 'eq.metas');
    const realizado = pedidos.find(({ caminho }) => caminho === 'rpc/realizado_das_metas');
    assert.ok(realizado);
    assert.deepEqual(realizado.corpo, { p_fazenda_id: FAZENDA, p_ano: 2026 });
  },
);

Deno.test('D-1020 · sem metas publicadas no ano, o componente resultados fica de fora', async () => {
  const { lidos } = await ler(null);

  assert.deepEqual(lidos, { ok: true, valor: [] });
});
