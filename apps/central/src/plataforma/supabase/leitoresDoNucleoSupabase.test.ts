import { afterEach, describe, expect, it, vi } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@central/contratos';
import { criarLeitoresDoNucleoSupabase, type LeitoresDoNucleo } from './leitoresDoNucleoSupabase';

const FAZENDA = '5eed0003-0000-4000-8000-000000000001';
const ENDERECO_DE_TESTE = 'http://127.0.0.1:54321';
const ESPERA_DAS_TRES_NOVAS_TENTATIVAS_EM_MS = 8000;

function leitoresCom(responder: (url: URL) => Response): LeitoresDoNucleo {
  const fetch = (entrada: RequestInfo | URL) =>
    Promise.resolve(responder(new URL(entrada instanceof Request ? entrada.url : entrada)));
  const cliente = createClient<Database, 'central'>(ENDERECO_DE_TESTE, 'chave-anon-de-teste', {
    db: { schema: 'central' },
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch },
  });
  return criarLeitoresDoNucleoSupabase(cliente);
}

function semRede(): never {
  throw new TypeError('fetch failed');
}

function todasAsLeituras(leitores: LeitoresDoNucleo) {
  return Promise.all([
    leitores.pastagem.lerPastos(FAZENDA),
    leitores.pastagem.lerParametrosDosPastos(FAZENDA),
    leitores.pastagem.lerVedacoes(FAZENDA),
    leitores.padroes.lerPadroesVigentes(),
    leitores.padroes.lerAjusteDaFazenda(FAZENDA),
    leitores.rebanho.lerLotesAtivos(FAZENDA),
    leitores.nutricao.lerSuplementos(FAZENDA),
    leitores.nutricao.lerEmbalagensAtivas(FAZENDA),
    leitores.nutricao.lerFormulasVigentes(FAZENDA),
    leitores.nutricao.lerCustosDosInsumos(FAZENDA),
    leitores.documentos.lerRecomendacoesDaLotacao({ fazendaId: FAZENDA, ano: 2026 }),
  ]);
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('ENG-031 · ENG-112 · erro de rede vira Resultado de erro, sem dado no log', () => {
  it('sem rede, toda leitura do núcleo devolve sem_conexao e nada é escrito no console', async () => {
    const console_ = ['log', 'info', 'warn', 'error', 'debug'] as const;
    const espioes = console_.map((metodo) => vi.spyOn(console, metodo).mockImplementation(() => undefined));

    vi.useFakeTimers();

    const leituras = todasAsLeituras(leitoresCom(semRede));
    await vi.advanceTimersByTimeAsync(ESPERA_DAS_TRES_NOVAS_TENTATIVAS_EM_MS);
    const resultados = await leituras;

    expect(resultados).toEqual(resultados.map(() => ({ ok: false, erro: { codigo: 'sem_conexao' } })));
    for (const espiao of espioes) expect(espiao).not.toHaveBeenCalled();
  });

  it('servidor com erro devolve falha_no_servidor', async () => {
    const resultados = await todasAsLeituras(
      leitoresCom(() => Response.json({ message: 'erro interno' }, { status: 500 })),
    );

    expect(resultados).toEqual(resultados.map(() => ({ ok: false, erro: { codigo: 'falha_no_servidor' } })));
  });

  it('linha que não vira objeto do domínio devolve falha_no_servidor, sem dado parcial', async () => {
    const leitores = leitoresCom(() =>
      Response.json([{ id: 'pasto-1', nome: 'Jatobá', retiro_id: 'retiro-1', area_oficial_ha: -3 }]),
    );

    expect(await leitores.pastagem.lerPastos(FAZENDA)).toEqual({ ok: false, erro: { codigo: 'falha_no_servidor' } });
  });
});

describe('ENG-083 · as consultas pedem colunas explícitas e filtram pela fazenda', () => {
  it('pastos ativos da fazenda, sem select de todas as colunas', async () => {
    const pedidas: URL[] = [];
    const leitores = leitoresCom((url) => {
      pedidas.push(url);
      return Response.json([]);
    });

    expect(await leitores.pastagem.lerPastos(FAZENDA)).toEqual({ ok: true, valor: [] });
    const [pedida] = pedidas;
    expect(pedida?.pathname).toBe('/rest/v1/pasto');
    expect(pedida?.searchParams.get('select')).toBe(
      'id,nome,retiro_id,area_oficial_ha,area_calculada_ha,vale_a_calculada',
    );
    expect(pedida?.searchParams.get('fazenda_id')).toBe(`eq.${FAZENDA}`);
    expect(pedida?.searchParams.get('ativo')).toBe('eq.true');
  });
});
