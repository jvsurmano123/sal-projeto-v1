export function validarConfigSupabase(
  url?: string | null,
  chave?: string | null,
): { ok: true; host: string; erro?: undefined } | { ok: false; erro: string; host?: undefined };
