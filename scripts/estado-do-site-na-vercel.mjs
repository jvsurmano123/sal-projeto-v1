import { appendFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { anotarNoResumo } from './anotar-no-resumo.mjs';

export const ENDERECO_DA_VERCEL = 'https://api.vercel.com';
export const ESPERA_MAXIMA_MS = 15000;

const recusar = (erro) => ({ ok: false, erro });

export async function lerProjeto({ projeto, time, token, buscar = fetch, endereco = ENDERECO_DA_VERCEL }) {
  if ((token ?? '').trim() === '') return recusar('VERCEL_TOKEN vazio: não dá para conferir o estado do projeto.');
  if ((projeto ?? '').trim() === '') {
    return recusar('VERCEL_PROJECT_ID vazio: não dá para conferir o estado do projeto.');
  }

  const consulta = new URL(`${endereco}/v9/projects/${encodeURIComponent(projeto)}`);
  if ((time ?? '').trim() !== '') consulta.searchParams.set('teamId', time);

  let resposta;
  try {
    resposta = await buscar(consulta.toString(), {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
    });
  } catch {
    return recusar('não consegui falar com a API da Vercel para conferir o estado do projeto.');
  }
  if (!resposta.ok) return recusar(`a API da Vercel respondeu ${resposta.status} ao ler o projeto.`);

  const projetoNaApi = await resposta.json();
  return { ok: true, pausado: projetoNaApi.paused === true };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const resultado = await lerProjeto({
    projeto: process.env.VERCEL_PROJECT_ID,
    time: process.env.VERCEL_ORG_ID,
    token: process.env.VERCEL_TOKEN,
  });
  if (!resultado.ok) {
    console.error(`ERRO: ${resultado.erro}`);
    anotarNoResumo('site (producao): falhou ao conferir o estado do projeto');
    process.exit(1);
  }
  const arquivo = process.env.GITHUB_OUTPUT;
  if (arquivo) appendFileSync(arquivo, `pausado=${resultado.pausado}\n`);
  anotarNoResumo(`site (producao): projeto ${resultado.pausado ? 'pausado' : 'ativo'}`);
  console.log(`ok: projeto da Vercel ${resultado.pausado ? 'pausado' : 'ativo'}.`);
}
