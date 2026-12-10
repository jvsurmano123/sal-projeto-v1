import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { anotarNoResumo } from './anotar-no-resumo.mjs';
import { PROJETOS_DA_CENTRAL } from './projetos-da-central.mjs';

export const SCHEMA_DA_CENTRAL = 'central';
export const ENDERECO_DA_GESTAO = 'https://api.supabase.com';
export const CAMINHO_DA_API = 'postgrest';

const recusar = (erro) => ({ ok: false, erro });

export function esquemasExpostos(dbSchema) {
  return String(dbSchema ?? '')
    .split(',')
    .map((esquema) => esquema.trim())
    .filter((esquema) => esquema !== '');
}

export function comOSchemaCentral(esquemas) {
  return esquemas.includes(SCHEMA_DA_CENTRAL) ? esquemas : [...esquemas, SCHEMA_DA_CENTRAL];
}

export async function exporSchemaCentral({ ref, token, buscar = fetch, endereco = ENDERECO_DA_GESTAO }) {
  if (!PROJETOS_DA_CENTRAL.includes(ref)) {
    return recusar(`a API só é ajustada nos projetos da Central (${PROJETOS_DA_CENTRAL.join(', ')}).`);
  }
  if ((token ?? '').trim() === '') return recusar('SUPABASE_ACCESS_TOKEN vazio: a Management API precisa do token.');

  const cabecalhos = { Authorization: `Bearer ${token}`, Accept: 'application/json' };
  const alvo = `${endereco}/v1/projects/${ref}/${CAMINHO_DA_API}`;
  const atual = await buscar(alvo, { headers: cabecalhos });
  if (!atual.ok) return recusar(`não consegui ler a configuração da API do projeto (HTTP ${atual.status}).`);

  const configuracao = await atual.json();
  const esquemas = esquemasExpostos(configuracao.db_schema);
  if (esquemas.includes(SCHEMA_DA_CENTRAL)) return { ok: true, alterado: false, esquemas };

  const db_schema = comOSchemaCentral(esquemas).join(',');
  const envio = await buscar(alvo, {
    method: 'PATCH',
    headers: { ...cabecalhos, 'Content-Type': 'application/json' },
    body: JSON.stringify({ db_schema }),
  });
  if (!envio.ok) return recusar(`não consegui expor o schema ${SCHEMA_DA_CENTRAL} na API (HTTP ${envio.status}).`);
  return { ok: true, alterado: true, esquemas: comOSchemaCentral(esquemas) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const ref = (process.env.SUPABASE_PROJECT_REF ?? '').trim();
  const resultado = await exporSchemaCentral({ ref, token: process.env.SUPABASE_ACCESS_TOKEN });
  if (!resultado.ok) {
    console.error(`ERRO: ${resultado.erro}`);
    anotarNoResumo(`schema ${SCHEMA_DA_CENTRAL} (${process.env.MIGRATIONS_AMBIENTE ?? 'local'}): falhou`);
    process.exit(1);
  }
  anotarNoResumo(
    `schema ${SCHEMA_DA_CENTRAL} (${process.env.MIGRATIONS_AMBIENTE ?? 'local'}): ${
      resultado.alterado ? 'exposto agora' : 'já estava exposto'
    }`,
  );
  console.log(`ok: schema ${SCHEMA_DA_CENTRAL} ${resultado.alterado ? 'exposto' : 'já exposto'} (${resultado.esquemas.length} schema(s) na API)`);
}
