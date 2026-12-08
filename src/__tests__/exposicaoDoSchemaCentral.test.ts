import { describe, expect, it } from 'vitest';
import {
  SCHEMA_DA_CENTRAL,
  comOSchemaCentral,
  esquemasExpostos,
  exporSchemaCentral,
} from '../../scripts/expor-schema-central.mjs';

const REF = 'ayilvxvjutisbaukhmyw';
const TOKEN = 'token-de-teste';

function apiSimulada({ configuracao, falhaNaLeitura = false, falhaNoEnvio = false, expostos }: {
  configuracao: Record<string, unknown>;
  falhaNaLeitura?: boolean;
  falhaNoEnvio?: boolean;
  expostos: string[];
}) {
  const chamadas: Array<{ url: string; metodo: string; corpo: string | undefined }> = [];
  const buscar = async (url: string, init: Record<string, unknown> = {}) => {
    const metodo = String(init.method ?? 'GET');
    chamadas.push({ url, metodo, corpo: init.body === undefined ? undefined : String(init.body) });
    if (metodo === 'PATCH') return { ok: !falhaNoEnvio, status: falhaNoEnvio ? 500 : 200, json: async () => ({}) };
    return {
      ok: !falhaNaLeitura,
      status: falhaNaLeitura ? 401 : 200,
      json: async () => configuracao,
    };
  };
  return { buscar, chamadas, expostos };
}

describe('D-1002 · expor o schema central na API depois das migrations', () => {
  it('lê a lista da API e preserva os schemas que já existem', () => {
    const api = apiSimulada({ configuracao: { db_schema: 'public, graphql_public', jwt_secret: 'nunca-sai' }, expostos: [] });
    return exporSchemaCentral({ ref: REF, token: TOKEN, buscar: api.buscar }).then((resultado) => {
      expect(resultado).toMatchObject({ ok: true, alterado: true, esquemas: ['public', 'graphql_public', SCHEMA_DA_CENTRAL] });
      const envio = api.chamadas.find((chamada) => chamada.metodo === 'PATCH');
      expect(envio?.url).toBe(`https://api.supabase.com/v1/projects/${REF}/postgrest`);
      expect(envio?.corpo).toBe(JSON.stringify({ db_schema: `public,graphql_public,${SCHEMA_DA_CENTRAL}` }));
    });
  });

  it('é idempotente: o schema já exposto não gera PATCH', async () => {
    const api = apiSimulada({ configuracao: { db_schema: 'public,central' }, expostos: [] });
    const resultado = await exporSchemaCentral({ ref: REF, token: TOKEN, buscar: api.buscar });
    expect(resultado).toEqual({ ok: true, alterado: false, esquemas: ['public', 'central'] });
    expect(api.chamadas.filter((chamada) => chamada.metodo === 'PATCH')).toEqual([]);
  });

  it('nunca expõe seguranca nem migracao', async () => {
    const api = apiSimulada({ configuracao: { db_schema: 'public,migracao' }, expostos: [] });
    const resultado = await exporSchemaCentral({ ref: REF, token: TOKEN, buscar: api.buscar });
    expect(resultado).toMatchObject({ ok: true });
    expect(JSON.stringify(resultado)).not.toContain('seguranca');
    expect(JSON.stringify(api.chamadas)).not.toContain('seguranca');
  });

  it('não vaza a configuração da API (jwt_secret) na resposta', async () => {
    const api = apiSimulada({ configuracao: { db_schema: 'public', jwt_secret: 'segredo-do-projeto' }, expostos: [] });
    const resultado = await exporSchemaCentral({ ref: REF, token: TOKEN, buscar: api.buscar });
    expect(JSON.stringify(resultado)).not.toContain('segredo-do-projeto');
  });

  it('recusa projeto fora da Central e token vazio sem chamar a API', async () => {
    const api = apiSimulada({ configuracao: { db_schema: 'public' }, expostos: [] });
    expect((await exporSchemaCentral({ ref: 'vyqhrmmhimrrmdufnzdn', token: TOKEN, buscar: api.buscar })).ok).toBe(false);
    expect((await exporSchemaCentral({ ref: REF, token: '  ', buscar: api.buscar })).ok).toBe(false);
    expect(api.chamadas).toEqual([]);
  });

  it('falha legível quando a leitura ou o envio não respondem', async () => {
    const leitura = apiSimulada({ configuracao: {}, falhaNaLeitura: true, expostos: [] });
    expect((await exporSchemaCentral({ ref: REF, token: TOKEN, buscar: leitura.buscar })).erro).toMatch(/HTTP 401/);
    const envio = apiSimulada({ configuracao: { db_schema: 'public' }, falhaNoEnvio: true, expostos: [] });
    expect((await exporSchemaCentral({ ref: REF, token: TOKEN, buscar: envio.buscar })).erro).toMatch(/HTTP 500/);
  });

  it('lê a lista separada por vírgula, sem espaço sobrando', () => {
    expect(esquemasExpostos(' public ,  graphql_public ,,')).toEqual(['public', 'graphql_public']);
    expect(esquemasExpostos(undefined)).toEqual([]);
    expect(comOSchemaCentral(['public'])).toEqual(['public', 'central']);
    expect(comOSchemaCentral(['public', 'central'])).toEqual(['public', 'central']);
  });
});
