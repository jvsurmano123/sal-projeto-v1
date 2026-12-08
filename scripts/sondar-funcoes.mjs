import { readdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { anotarNoResumo } from './anotar-no-resumo.mjs';
import { PROJETOS_DA_CENTRAL, urlDoProjeto } from './projetos-da-central.mjs';

export const PASTA_DAS_FUNCOES = 'supabase/functions';
export const PASTA_COMPARTILHADA = '_compartilhado';
export const RESPOSTAS_ACEITAS = [204, 401];
export const ESPERA_MAXIMA_MS = 15000;

const recusar = (erro) => ({ ok: false, erro });

export function funcoesPublicadas(raiz) {
  const pasta = join(raiz, PASTA_DAS_FUNCOES);
  return readdirSync(pasta)
    .filter((nome) => nome !== PASTA_COMPARTILHADA && existsSync(join(pasta, nome, 'index.ts')))
    .sort();
}

export async function sondarFuncoes({ url, funcoes, buscar = fetch }) {
  const resultados = [];
  for (const nome of funcoes) {
    const endereco = `${url}/functions/v1/${nome}`;
    let status;
    try {
      const resposta = await buscar(endereco, { method: 'OPTIONS', signal: AbortSignal.timeout(ESPERA_MAXIMA_MS) });
      status = resposta.status;
    } catch {
      return recusar(`a sonda não alcançou ${endereco} em ${ESPERA_MAXIMA_MS / 1000} s.`);
    }
    resultados.push({ nome, status, ok: RESPOSTAS_ACEITAS.includes(status) });
  }
  const fora = resultados.filter((resultado) => !resultado.ok);
  return { ok: fora.length === 0, resultados, fora };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const ref = (process.env.SUPABASE_PROJECT_REF ?? '').trim();
  if (!PROJETOS_DA_CENTRAL.includes(ref)) {
    console.error(`ERRO: SUPABASE_PROJECT_REF precisa ser ${PROJETOS_DA_CENTRAL.join(' ou ')}.`);
    anotarNoResumo(`sonda das funções (${process.env.MIGRATIONS_AMBIENTE ?? 'local'}): falhou`);
    process.exit(1);
  }
  const funcoes = funcoesPublicadas(resolve(dirname(fileURLToPath(import.meta.url)), '..'));
  const resultado = await sondarFuncoes({ url: urlDoProjeto(ref), funcoes });
  if (!resultado.ok) {
    const amostra = (resultado.fora ?? []).slice(0, 5).map((fora) => `${fora.nome}=${fora.status}`).join(', ');
    console.error(`ERRO: ${resultado.erro ?? `função(ns) fora de 204/401: ${amostra}`}`);
    anotarNoResumo(`sonda das funções (${process.env.MIGRATIONS_AMBIENTE ?? 'local'}): falhou`);
    process.exit(1);
  }
  const codigos = [...new Set(resultado.resultados.map((item) => item.status))].sort().join('/');
  anotarNoResumo(
    `sonda das funções (${process.env.MIGRATIONS_AMBIENTE ?? 'local'}): ${resultado.resultados.length} função(ões), respostas ${codigos}`,
  );
  console.log(`ok: ${resultado.resultados.length} função(ões) respondendo ${codigos}.`);
}
