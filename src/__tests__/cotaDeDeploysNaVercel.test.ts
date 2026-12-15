import { describe, expect, it } from 'vitest';
import {
  CODIGO_DO_LIMITE,
  JANELA_MS,
  LIMITE_DIARIO,
  avaliarCota,
  contarDeploysDoDia,
} from '../../scripts/cota-de-deploys-na-vercel.mjs';
import { ENDERECO_DA_VERCEL } from '../../scripts/estado-do-site-na-vercel.mjs';

const TOKEN = 'token-de-teste';
const TIME = 'team_ndhFCg3fEeT54N5OMicQA9rw';
const AGORA = Date.UTC(2026, 11, 10, 11, 55);

type Pagina = { deployments: Array<{ created: number }>; pagination: { next: number | null } };

function apiSimulada(paginas: Pagina[], { falha, erro = false }: { falha?: number; erro?: boolean } = {}) {
  const chamadas: Array<{ url: URL; cabecalhos: Record<string, string> | undefined }> = [];
  const buscar = async (url: string, init: Record<string, unknown> = {}) => {
    chamadas.push({ url: new URL(url), cabecalhos: init.headers as Record<string, string> | undefined });
    if (erro) throw new Error('sem rede');
    const pagina = paginas[chamadas.length - 1] ?? { deployments: [], pagination: { next: null } };
    return { ok: falha === undefined, status: falha ?? 200, json: async () => pagina };
  };
  return { buscar, chamadas };
}

const deploys = (quantos: number, inicio = AGORA - 1000) =>
  Array.from({ length: quantos }, (_, indice) => ({ created: inicio - indice * 60_000 }));

describe('Publicar · a cota diária de deploys da Vercel é conferida antes de mexer no banco', () => {
  it('conta os deploys do time nas últimas 24 h, com o token no cabeçalho', async () => {
    const api = apiSimulada([{ deployments: deploys(16), pagination: { next: null } }]);
    const resultado = await contarDeploysDoDia({ time: TIME, token: TOKEN, agora: AGORA, buscar: api.buscar });
    expect(resultado).toEqual({ ok: true, usados: 16, restantes: LIMITE_DIARIO - 16 });
    const consulta = api.chamadas[0]?.url;
    expect(`${consulta?.origin}${consulta?.pathname}`).toBe(`${ENDERECO_DA_VERCEL}/v6/deployments`);
    expect(consulta?.searchParams.get('teamId')).toBe(TIME);
    expect(consulta?.searchParams.get('since')).toBe(String(AGORA - JANELA_MS));
    expect(api.chamadas[0]?.cabecalhos?.Authorization).toBe(`Bearer ${TOKEN}`);
  });

  it('segue as páginas e para no limite, como no dia 10/12 em que os deploys pelo Git esgotaram a cota', async () => {
    const api = apiSimulada([
      { deployments: deploys(60), pagination: { next: AGORA - 3_700_000 } },
      { deployments: deploys(60, AGORA - 3_700_000), pagination: { next: AGORA - 7_400_000 } },
    ]);
    const resultado = await contarDeploysDoDia({ time: TIME, token: TOKEN, agora: AGORA, buscar: api.buscar });
    expect(resultado).toEqual({ ok: true, usados: LIMITE_DIARIO, restantes: 0 });
    expect(api.chamadas[1]?.url.searchParams.get('until')).toBe(String(AGORA - 3_700_000));
    expect(api.chamadas).toHaveLength(2);
  });

  it('deploy de fora da janela de 24 h não conta', async () => {
    const api = apiSimulada([
      { deployments: [...deploys(3), { created: AGORA - JANELA_MS - 1 }], pagination: { next: null } },
    ]);
    expect(await contarDeploysDoDia({ time: TIME, token: TOKEN, agora: AGORA, buscar: api.buscar })).toEqual({
      ok: true,
      usados: 3,
      restantes: LIMITE_DIARIO - 3,
    });
  });

  it('recusa a execução quando sobram menos deploys do que ela precisa, dizendo a causa', () => {
    const cheia = avaliarCota({ ok: true, usados: 99, restantes: 1 }, 2);
    expect(cheia.ok).toBe(false);
    expect(cheia.erro).toContain(CODIGO_DO_LIMITE);
    expect(cheia.erro).toMatch(/Nada foi publicado/);
    expect(avaliarCota({ ok: true, usados: 98, restantes: 2 }, 2)).toEqual({ ok: true, usados: 98, restantes: 2 });
  });

  it('a consulta que falha derruba o passo, em vez de supor que há cota', async () => {
    const falha = await contarDeploysDoDia({
      time: TIME,
      token: TOKEN,
      agora: AGORA,
      buscar: apiSimulada([], { falha: 403 }).buscar,
    });
    expect(avaliarCota(falha, 1).erro).toMatch(/403/);
    const semRede = await contarDeploysDoDia({
      time: TIME,
      token: TOKEN,
      agora: AGORA,
      buscar: apiSimulada([], { erro: true }).buscar,
    });
    expect(semRede.erro).toMatch(/não consegui falar/);
  });

  it('sem token não chama a API', async () => {
    const api = apiSimulada([]);
    const resultado = await contarDeploysDoDia({ time: TIME, token: ' ', agora: AGORA, buscar: api.buscar });
    expect(resultado.erro).toMatch(/VERCEL_TOKEN vazio/);
    expect(api.chamadas).toHaveLength(0);
  });
});
