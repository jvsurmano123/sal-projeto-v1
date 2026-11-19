// Barra o build (e o deploy) se as variáveis do Supabase faltarem ou estiverem erradas (issue #10).
//   pnpm run build   → roda isto antes (ver package.json)
// Sem isto, um deploy sem as variáveis na Vercel publicaria um app em branco. Com isto, o deploy
// falha e a versão que já está no ar continua servindo.
// Lê as variáveis como o Vite lê (.env, .env.local, ambiente do sistema). Nunca imprime a chave.
// O critério é o mesmo de src/lib/supabaseConfig.ts (há um teste de paridade).
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HOST_NUVEM = /^[a-z0-9-]+\.supabase\.co$/;
const HOST_LOCAL = /^(localhost|127\.0\.0\.1)(:\d+)?$/;

function papelDaChave(chave) {
  const partes = chave.split('.');
  if (partes.length !== 3) return null;
  try {
    const json = Buffer.from(partes[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
    const papel = JSON.parse(json).role;
    return typeof papel === 'string' ? papel : null;
  } catch {
    return null;
  }
}

export function validarConfigSupabase(url, chave) {
  const u = (url ?? '').trim();
  const k = (chave ?? '').trim();
  if (!u) return { ok: false, erro: 'Falta VITE_SUPABASE_URL (veja .env.example).' };
  if (!k) return { ok: false, erro: 'Falta VITE_SUPABASE_ANON_KEY (veja .env.example).' };
  if (/SEU-PROJETO/i.test(u) || k === 'sua-anon-key') {
    return { ok: false, erro: 'As variáveis ainda estão com o valor de exemplo do .env.example.' };
  }
  let endereco;
  try {
    endereco = new URL(u);
  } catch {
    return { ok: false, erro: 'VITE_SUPABASE_URL não é uma URL válida.' };
  }
  if (!HOST_LOCAL.test(endereco.host)) {
    if (endereco.protocol !== 'https:') return { ok: false, erro: 'VITE_SUPABASE_URL precisa começar com https://.' };
    if (!HOST_NUVEM.test(endereco.host)) {
      return { ok: false, erro: 'VITE_SUPABASE_URL precisa ser https://<projeto>.supabase.co.' };
    }
  }
  if (k.startsWith('sb_secret_') || papelDaChave(k) === 'service_role') {
    return {
      ok: false,
      erro: 'A chave informada é de serviço (service_role/secret). Ela nunca pode ir para o front-end: use a chave anon/publishable.',
    };
  }
  return { ok: true, host: endereco.host };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { loadEnv } = await import('vite');
  const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const env = loadEnv('production', raiz, 'VITE_');
  const r = validarConfigSupabase(
    process.env.VITE_SUPABASE_URL ?? env.VITE_SUPABASE_URL,
    process.env.VITE_SUPABASE_ANON_KEY ?? env.VITE_SUPABASE_ANON_KEY,
  );
  if (!r.ok) {
    console.error(`\nERRO: configuração do Supabase inválida para o build.\n  ${r.erro}`);
    console.error(
      '  Na Vercel: Settings > Environment Variables (Production, Preview e Development).\n' +
        '  Local: copie .env.example para .env.local e preencha. Guia: docs/deploy-ambientes.md\n',
    );
    process.exit(1);
  }
  console.log(`ok: build apontando para ${r.host}`);
}
