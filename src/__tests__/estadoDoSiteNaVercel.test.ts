import { describe, expect, it } from 'vitest';
import { ENDERECO_DA_VERCEL, lerProjeto } from '../../scripts/estado-do-site-na-vercel.mjs';

const TOKEN = 'token-de-teste';
const PROJETO = 'prj_4VjkuG2AoGiqcdcTy0jx6o1Vu8g4';
const TIME = 'team_ndhFCg3fEeT54N5OMicQA9rw';

function apiSimulada({ projeto, falha, erro = false }: { projeto?: unknown; falha?: number; erro?: boolean }) {
  const chamadas: Array<{ url: string; cabecalhos: Record<string, string> | undefined }> = [];
  const buscar = async (url: string, init: Record<string, unknown> = {}) => {
    chamadas.push({ url, cabecalhos: init.headers as Record<string, string> | undefined });
    if (erro) throw new Error('sem rede');
    return {
      ok: falha === undefined,
      status: falha ?? 200,
      json: async () => projeto,
    };
  };
  return { buscar, chamadas };
}

describe('D-1002 · o pipeline pula o site quando o projeto da Vercel está pausado', () => {
  it('lê o projeto com o time na consulta e o token no cabeçalho', async () => {
    const api = apiSimulada({ projeto: { id: PROJETO, paused: false } });
    const resultado = await lerProjeto({ projeto: PROJETO, time: TIME, token: TOKEN, buscar: api.buscar });
    expect(resultado).toEqual({ ok: true, pausado: false });
    expect(api.chamadas[0]?.url).toBe(
      `${ENDERECO_DA_VERCEL}/v9/projects/${PROJETO}?teamId=${encodeURIComponent(TIME)}`,
    );
    expect(api.chamadas[0]?.cabecalhos?.Authorization).toBe(`Bearer ${TOKEN}`);
  });

  it('projeto pausado devolve pausado=true; projeto ativo, pausado=false', async () => {
    const pausado = apiSimulada({ projeto: { paused: true } });
    expect(await lerProjeto({ projeto: PROJETO, time: TIME, token: TOKEN, buscar: pausado.buscar })).toEqual({
      ok: true,
      pausado: true,
    });
    const ativo = apiSimulada({ projeto: { id: PROJETO } });
    expect(await lerProjeto({ projeto: PROJETO, time: TIME, token: TOKEN, buscar: ativo.buscar })).toEqual({
      ok: true,
      pausado: false,
    });
  });

  it('a consulta que falha derruba o passo, em vez de fingir que o site está pausado', async () => {
    expect(
      (await lerProjeto({ projeto: PROJETO, time: TIME, token: TOKEN, buscar: apiSimulada({ falha: 401 }).buscar }))
        .erro,
    ).toMatch(/401/);
    expect(
      (await lerProjeto({ projeto: PROJETO, time: TIME, token: TOKEN, buscar: apiSimulada({ falha: 500 }).buscar }))
        .erro,
    ).toMatch(/500/);
    expect(
      (await lerProjeto({ projeto: PROJETO, time: TIME, token: TOKEN, buscar: apiSimulada({ erro: true }).buscar })).erro,
    ).toMatch(/não consegui falar/);
  });

  it('sem token ou sem projeto não chama a API', async () => {
    const api = apiSimulada({ projeto: { paused: true } });
    expect((await lerProjeto({ projeto: PROJETO, time: TIME, token: '  ', buscar: api.buscar })).erro).toMatch(
      /VERCEL_TOKEN/,
    );
    expect((await lerProjeto({ projeto: '', time: TIME, token: TOKEN, buscar: api.buscar })).erro).toMatch(
      /VERCEL_PROJECT_ID/,
    );
    expect(api.chamadas).toEqual([]);
  });
});
