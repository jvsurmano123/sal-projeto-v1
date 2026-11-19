/**
 * Validação da configuração do Supabase (issue #10).
 *
 * O mesmo critério roda no build (`scripts/verificar-env.mjs`, que barra o deploy) e no
 * app (`supabase.ts`). Os dois arquivos precisam concordar: há um teste de paridade.
 * Nunca devolve nem registra a chave, só o motivo da recusa.
 */

export type ResultadoConfigSupabase =
  | { ok: true; host: string; erro?: undefined }
  | { ok: false; erro: string; host?: undefined };

const HOST_NUVEM = /^[a-z0-9-]+\.supabase\.co$/;
const HOST_LOCAL = /^(localhost|127\.0\.0\.1)(:\d+)?$/;

function papelDaChave(chave: string): string | null {
  const partes = chave.split('.');
  if (partes.length !== 3) return null;
  try {
    const base64 = partes[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = atob(base64);
    const papel = (JSON.parse(json) as { role?: unknown }).role;
    return typeof papel === 'string' ? papel : null;
  } catch {
    return null;
  }
}

export function validarConfigSupabase(url?: string | null, chave?: string | null): ResultadoConfigSupabase {
  const u = (url ?? '').trim();
  const k = (chave ?? '').trim();
  if (!u) return { ok: false, erro: 'Falta VITE_SUPABASE_URL (veja .env.example).' };
  if (!k) return { ok: false, erro: 'Falta VITE_SUPABASE_ANON_KEY (veja .env.example).' };

  if (/SEU-PROJETO/i.test(u) || k === 'sua-anon-key') {
    return { ok: false, erro: 'As variáveis ainda estão com o valor de exemplo do .env.example.' };
  }

  let endereco: URL;
  try {
    endereco = new URL(u);
  } catch {
    return { ok: false, erro: 'VITE_SUPABASE_URL não é uma URL válida.' };
  }
  const local = HOST_LOCAL.test(endereco.host);
  if (!local) {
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

/** Só o host do projeto (para mostrar em Ajustes), ou `null` se a URL não for válida. */
export function hostDoSupabase(url?: string | null): string | null {
  try {
    return url ? new URL(url).host : null;
  } catch {
    return null;
  }
}
