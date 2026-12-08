import {
  HOSTS_LOCAIS_DO_NAVEGADOR,
  lerVariaveisDeAmbiente,
  regraDaChavePublicaDoSupabase,
  regraDaUrlDoSupabase,
  regraDeTextoObrigatorio,
} from '@central/contratos';
import { ErroInterno } from '@central/dominio';

export type AmbienteDoServidor = {
  readonly urlDoSupabase: string;
  readonly chaveAnonima: string;
  readonly chaveDeServico: string;
};

export type LerVariavel = (nome: string) => string | undefined;

export const HOSTS_LOCAIS_DO_SERVIDOR: readonly string[] = [...HOSTS_LOCAIS_DO_NAVEGADOR, 'kong'];

const REGRAS_DO_SERVIDOR = {
  SUPABASE_URL: regraDaUrlDoSupabase('SUPABASE_URL', HOSTS_LOCAIS_DO_SERVIDOR),
  SUPABASE_ANON_KEY: regraDaChavePublicaDoSupabase('SUPABASE_ANON_KEY'),
  SUPABASE_SERVICE_ROLE_KEY: regraDeTextoObrigatorio('SUPABASE_SERVICE_ROLE_KEY'),
};

export function lerAmbienteDoServidor(lerVariavel: LerVariavel = (nome) => Deno.env.get(nome)): AmbienteDoServidor {
  const fonte = Object.fromEntries(Object.keys(REGRAS_DO_SERVIDOR).map((nome) => [nome, lerVariavel(nome)]));
  const leitura = lerVariaveisDeAmbiente(REGRAS_DO_SERVIDOR, fonte);
  if (!leitura.ok) {
    throw new ErroInterno(
      `Ambiente das Edge Functions inválido. ${leitura.problemas.join(' ')} Veja supabase/functions/README.md.`,
    );
  }
  return {
    urlDoSupabase: leitura.variaveis.SUPABASE_URL,
    chaveAnonima: leitura.variaveis.SUPABASE_ANON_KEY,
    chaveDeServico: leitura.variaveis.SUPABASE_SERVICE_ROLE_KEY,
  };
}

export type AmbienteDoRastreio = {
  readonly dsn?: string;
  readonly ambiente: 'homologacao' | 'producao';
  readonly versao: string;
};

export function lerAmbienteDoRastreio(lerVariavel: LerVariavel = (nome) => Deno.env.get(nome)): AmbienteDoRastreio {
  const dsn = textoOpcional(lerVariavel('SENTRY_DSN'));
  return {
    ...(dsn === undefined ? {} : { dsn }),
    ambiente: textoOpcional(lerVariavel('SENTRY_ENVIRONMENT')) === 'homologacao' ? 'homologacao' : 'producao',
    versao: textoOpcional(lerVariavel('SENTRY_RELEASE')) ?? 'local',
  };
}

function textoOpcional(valor: string | undefined): string | undefined {
  const limpo = valor?.trim();
  return limpo === undefined || limpo.length === 0 ? undefined : limpo;
}
