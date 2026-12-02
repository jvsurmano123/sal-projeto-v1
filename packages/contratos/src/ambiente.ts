import { z } from 'zod';

const HOST_DO_SUPABASE_NA_NUVEM = /^[a-z0-9-]+\.supabase\.co$/;
const VALOR_DE_EXEMPLO = /SEU-|^sua-/i;
const PREFIXO_DA_CHAVE_SECRETA = 'sb_secret_';
const PAPEL_DA_CHAVE_DE_SERVICO = 'service_role';
const PARTES_DO_JWT = 3;
const ENDERECO = /^([a-z][a-z0-9+.-]*):\/\/(?:[^@/?#]*@)?([^:/?#@]+)(?::\d+)?(?:[/?#].*)?$/i;
const PROTOCOLOS_WEB: readonly string[] = ['http', 'https'];
const ALFABETO_BASE64_URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const BITS_POR_CARACTERE = 6;
const BITS_POR_BYTE = 8;
const MASCARA_DO_ACUMULADOR = 0xffff;
const MASCARA_DO_BYTE = 0xff;

export const HOSTS_LOCAIS_DO_NAVEGADOR: readonly string[] = ['localhost', '127.0.0.1'];

export type RegraDaVariavel = z.ZodType<string>;

export type RegrasDoAmbiente = Readonly<Record<string, RegraDaVariavel>>;

export type VariaveisLidas<Regras extends RegrasDoAmbiente> = z.output<z.ZodObject<Regras>>;

export type LeituraDoAmbiente<Regras extends RegrasDoAmbiente> =
  | { readonly ok: true; readonly variaveis: VariaveisLidas<Regras> }
  | { readonly ok: false; readonly problemas: readonly [string, ...string[]] };

function textoObrigatorio(nome: string) {
  return z
    .string({ error: `Falta ${nome}.` })
    .trim()
    .min(1, { error: `Falta ${nome}.`, abort: true })
    .refine((valor) => !VALOR_DE_EXEMPLO.test(valor), {
      error: `${nome} ainda está com o valor de exemplo do .env.example.`,
      abort: true,
    });
}

function partesDoEndereco(valor: string): { readonly protocolo: string; readonly host: string } | null {
  const partes = ENDERECO.exec(valor);
  const protocolo = partes?.[1];
  const host = partes?.[2];
  return protocolo === undefined || host === undefined
    ? null
    : { protocolo: protocolo.toLowerCase(), host: host.toLowerCase() };
}

type Destino = { readonly tipo: 'supabase' | 'web'; readonly hostsLocais: readonly string[] };

function problemaDoEndereco(nome: string, valor: string, { tipo, hostsLocais }: Destino): string | null {
  const endereco = partesDoEndereco(valor);
  if (endereco === null) return `${nome} não é uma URL válida.`;
  if (hostsLocais.includes(endereco.host)) {
    return PROTOCOLOS_WEB.includes(endereco.protocolo) ? null : nome + ' precisa começar com http:// ou https://.';
  }
  if (endereco.protocolo !== 'https') return nome + ' precisa começar com https://.';
  if (tipo === 'supabase' && !HOST_DO_SUPABASE_NA_NUVEM.test(endereco.host)) {
    return nome + ' precisa ser https://<projeto>.supabase.co ou um endereço local (' + hostsLocais.join(', ') + ').';
  }
  return null;
}

function regraDeEndereco(nome: string, destino: Destino): RegraDaVariavel {
  return textoObrigatorio(nome).superRefine((valor, contexto) => {
    const problema = problemaDoEndereco(nome, valor, destino);
    if (problema !== null) contexto.addIssue({ code: 'custom', message: problema });
  });
}

function decodificarBase64Url(texto: string): string | null {
  let acumulado = 0;
  let bits = 0;
  let saida = '';
  for (const caractere of texto.replaceAll('=', '')) {
    const valor = ALFABETO_BASE64_URL.indexOf(caractere);
    if (valor < 0) return null;
    acumulado = ((acumulado << BITS_POR_CARACTERE) | valor) & MASCARA_DO_ACUMULADOR;
    bits += BITS_POR_CARACTERE;
    if (bits >= BITS_POR_BYTE) {
      bits -= BITS_POR_BYTE;
      saida += String.fromCharCode((acumulado >> bits) & MASCARA_DO_BYTE);
    }
  }
  return saida;
}

function papelDoJwt(chave: string): string | null {
  const partes = chave.split('.');
  const carga = partes[1];
  if (partes.length !== PARTES_DO_JWT || carga === undefined) return null;
  const cargaDecodificada = decodificarBase64Url(carga);
  if (cargaDecodificada === null) return null;
  try {
    const json: unknown = JSON.parse(cargaDecodificada);
    const papel = z.object({ role: z.string() }).safeParse(json);
    return papel.success ? papel.data.role : null;
  } catch {
    return null;
  }
}

export function ehChaveDeServico(chave: string): boolean {
  return chave.startsWith(PREFIXO_DA_CHAVE_SECRETA) || papelDoJwt(chave) === PAPEL_DA_CHAVE_DE_SERVICO;
}

export function regraDaUrlDoSupabase(
  nome: string,
  hostsLocais: readonly string[] = HOSTS_LOCAIS_DO_NAVEGADOR,
): RegraDaVariavel {
  return regraDeEndereco(nome, { tipo: 'supabase', hostsLocais });
}

export function regraDoEnderecoWeb(
  nome: string,
  hostsLocais: readonly string[] = HOSTS_LOCAIS_DO_NAVEGADOR,
): RegraDaVariavel {
  return regraDeEndereco(nome, { tipo: 'web', hostsLocais });
}

export function regraDeTextoObrigatorio(nome: string): RegraDaVariavel {
  return textoObrigatorio(nome);
}

export function regraDaChavePublicaDoSupabase(nome: string): RegraDaVariavel {
  return textoObrigatorio(nome).refine(
    (valor) => !ehChaveDeServico(valor),
    `${nome} recebeu uma chave de serviço (service_role/secret), que nunca pode ser usada como chave pública: use a chave anon/publishable.`,
  );
}

export function lerVariaveisDeAmbiente<Regras extends RegrasDoAmbiente>(
  regras: Regras,
  fonte: Readonly<Record<string, unknown>>,
): LeituraDoAmbiente<Regras> {
  const resultado = z.object(regras).safeParse(fonte);
  if (resultado.success) return { ok: true, variaveis: resultado.data };
  const [primeiro, ...demais] = resultado.error.issues.map((problema) => problema.message);
  return { ok: false, problemas: [primeiro ?? 'Ambiente inválido.', ...demais] };
}
