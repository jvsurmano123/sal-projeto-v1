import { criarEnviarConvitePorEmail, type EnviadorDeEmail, type EnvioDoConvite } from '@central/aplicacao';
import type { LerVariavel } from './ambiente.ts';

const HOSTS_LOCAIS = new Set(['localhost', '127.0.0.1']);

function ehSegura(url: URL): boolean {
  return url.protocol === 'https:' || (url.protocol === 'http:' && HOSTS_LOCAIS.has(url.hostname));
}

function soOEndereco(url: URL): boolean {
  return [url.search, url.hash, url.username, url.password].every((parte) => parte === '');
}

export function lerUrlDaCentral(lerVariavel: LerVariavel = (nome) => Deno.env.get(nome)): string | null {
  const texto = (lerVariavel('URL_DA_CENTRAL') ?? '').trim();
  if (!URL.canParse(texto)) return null;
  const url = new URL(texto);
  if (!ehSegura(url) || !soOEndereco(url)) return null;
  return `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
}

export function criarEnvioDoConvite(urlDaCentral: string | null, enviador: EnviadorDeEmail): EnvioDoConvite {
  return {
    linkDoConvite: (token) => (urlDaCentral === null ? null : `${urlDaCentral}/convite/${encodeURIComponent(token)}`),
    enviar: criarEnviarConvitePorEmail({ enviador }),
  };
}
