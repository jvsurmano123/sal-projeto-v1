import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { anotarNoResumo } from './anotar-no-resumo.mjs';
import { ENDERECO_DA_VERCEL, ESPERA_MAXIMA_MS } from './estado-do-site-na-vercel.mjs';

export const LIMITE_DIARIO = 100;
export const JANELA_MS = 24 * 60 * 60 * 1000;
export const CODIGO_DO_LIMITE = 'api-deployments-free-per-day';

const recusar = (erro) => ({ ok: false, erro });

export async function contarDeploysDoDia({
  time,
  token,
  agora = Date.now(),
  buscar = fetch,
  endereco = ENDERECO_DA_VERCEL,
}) {
  if ((token ?? '').trim() === '') return recusar('VERCEL_TOKEN vazio: não dá para conferir a cota de deploys.');

  const desde = agora - JANELA_MS;
  let ate;
  let usados = 0;
  while (usados < LIMITE_DIARIO) {
    const consulta = new URL(`${endereco}/v6/deployments`);
    if ((time ?? '').trim() !== '') consulta.searchParams.set('teamId', time);
    consulta.searchParams.set('since', String(desde));
    consulta.searchParams.set('limit', String(LIMITE_DIARIO));
    if (ate !== undefined) consulta.searchParams.set('until', String(ate));

    let resposta;
    try {
      resposta = await buscar(consulta.toString(), {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
      });
    } catch {
      return recusar('não consegui falar com a API da Vercel para contar os deploys do dia.');
    }
    if (!resposta.ok) return recusar(`a API da Vercel respondeu ${resposta.status} ao listar os deploys.`);

    const pagina = await resposta.json();
    const deploys = Array.isArray(pagina?.deployments) ? pagina.deployments : [];
    usados += deploys.filter((deploy) => Number(deploy?.created ?? deploy?.createdAt ?? 0) >= desde).length;
    const proxima = pagina?.pagination?.next;
    if (deploys.length === 0 || typeof proxima !== 'number' || proxima < desde) break;
    ate = proxima;
  }

  const contados = Math.min(usados, LIMITE_DIARIO);
  return { ok: true, usados: contados, restantes: LIMITE_DIARIO - contados };
}

export function avaliarCota(resultado, necessarios) {
  if (!resultado.ok) return resultado;
  if (resultado.restantes < necessarios) {
    return recusar(
      `a Vercel já registrou ${resultado.usados} deploys nas últimas 24 h (limite de ${LIMITE_DIARIO} do plano gratuito, ` +
        `código ${CODIGO_DO_LIMITE}); esta execução precisa de ${necessarios} e sobram ${resultado.restantes}. ` +
        'Nada foi publicado. Dispare de novo quando a janela abrir; os deploys automáticos pelo Git contam no mesmo limite.',
    );
  }
  return { ok: true, usados: resultado.usados, restantes: resultado.restantes };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const necessarios = Number.parseInt(process.argv[2] ?? '1', 10);
  const ambiente = process.env.MIGRATIONS_AMBIENTE ?? 'local';
  const resultado = avaliarCota(
    await contarDeploysDoDia({ time: process.env.VERCEL_ORG_ID, token: process.env.VERCEL_TOKEN }),
    necessarios,
  );
  if (!resultado.ok) {
    console.error(`ERRO: ${resultado.erro}`);
    anotarNoResumo(`cota da Vercel (${ambiente}): insuficiente, nada publicado`);
    process.exit(1);
  }
  anotarNoResumo(`cota da Vercel (${ambiente}): ${resultado.usados} de ${LIMITE_DIARIO} usados nas últimas 24 h`);
  console.log(
    `ok: ${resultado.usados} deploy(s) nas últimas 24 h; sobram ${resultado.restantes}, a execução precisa de ${necessarios}.`,
  );
}
