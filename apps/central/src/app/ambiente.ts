import {
  lerVariaveisDeAmbiente,
  regraDaChavePublicaDoSupabase,
  regraDaUrlDoSupabase,
  regraDoEnderecoWeb,
} from '@central/contratos';

export type AmbienteDeRastreio = {
  readonly dsn?: string;
  readonly ambiente: 'homologacao' | 'producao';
  readonly versao: string;
};

export type Ambiente = {
  readonly supabase: { readonly url: string; readonly chavePublica: string };
  readonly enderecoDoAppAtual: string;
  readonly rastreio?: AmbienteDeRastreio;
};

const REGRAS_DA_CENTRAL = {
  VITE_SUPABASE_URL: regraDaUrlDoSupabase('VITE_SUPABASE_URL'),
  VITE_SUPABASE_ANON_KEY: regraDaChavePublicaDoSupabase('VITE_SUPABASE_ANON_KEY'),
  VITE_ENDERECO_DO_APP_ATUAL: regraDoEnderecoWeb('VITE_ENDERECO_DO_APP_ATUAL'),
};

export function lerAmbiente(ambiente: Readonly<Record<string, unknown>>): Ambiente {
  const leitura = lerVariaveisDeAmbiente(REGRAS_DA_CENTRAL, ambiente);
  if (!leitura.ok) {
    throw new Error(
      `Ambiente da Central inválido. ${leitura.problemas.join(' ')} Veja apps/central/.env.example e apps/central/README.md.`,
    );
  }
  return {
    supabase: {
      url: leitura.variaveis.VITE_SUPABASE_URL,
      chavePublica: leitura.variaveis.VITE_SUPABASE_ANON_KEY,
    },
    enderecoDoAppAtual: leitura.variaveis.VITE_ENDERECO_DO_APP_ATUAL,
    rastreio: lerRastreio(ambiente),
  };
}

function lerRastreio(ambiente: Readonly<Record<string, unknown>>): AmbienteDeRastreio {
  const dsn = textoOpcional(ambiente, 'VITE_SENTRY_DSN');
  return {
    ...(dsn === undefined ? {} : { dsn }),
    ambiente: ambienteDoRastreio(ambiente),
    versao: textoOpcional(ambiente, 'VITE_VERSAO_DO_APP') ?? 'local',
  };
}

function ambienteDoRastreio(ambiente: Readonly<Record<string, unknown>>): 'homologacao' | 'producao' {
  const declarado = textoOpcional(ambiente, 'VITE_AMBIENTE');
  if (declarado === 'producao') return 'producao';
  if (declarado === undefined) return ambiente['PROD'] === true ? 'producao' : 'homologacao';
  return 'homologacao';
}

function textoOpcional(ambiente: Readonly<Record<string, unknown>>, nome: string): string | undefined {
  const valor = ambiente[nome];
  if (typeof valor !== 'string') return undefined;
  const limpo = valor.trim();
  return limpo.length === 0 ? undefined : limpo;
}

export function lerAmbienteDoBuild(): Ambiente {
  return lerAmbiente(import.meta.env);
}
