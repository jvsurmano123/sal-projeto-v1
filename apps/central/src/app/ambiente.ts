import {
  lerVariaveisDeAmbiente,
  regraDaChavePublicaDoSupabase,
  regraDaUrlDoSupabase,
  regraDoEnderecoWeb,
} from '@central/contratos';

export const AMBIENTES = ['producao', 'homologacao'] as const;

export type NomeDoAmbiente = (typeof AMBIENTES)[number];

export type AmbienteDeRastreio = {
  readonly dsn?: string;
  readonly ambiente: NomeDoAmbiente;
  readonly versao: string;
};

export type Ambiente = {
  readonly supabase: { readonly url: string; readonly chavePublica: string };
  readonly enderecoDoAppAtual: string;
  readonly nome: NomeDoAmbiente;
  readonly rastreio?: AmbienteDeRastreio;
  readonly chavePublicaDoPush?: string;
};

const REGRAS_DA_CENTRAL = {
  VITE_SUPABASE_URL: regraDaUrlDoSupabase('VITE_SUPABASE_URL'),
  VITE_SUPABASE_ANON_KEY: regraDaChavePublicaDoSupabase('VITE_SUPABASE_ANON_KEY'),
  VITE_ENDERECO_DO_APP_ATUAL: regraDoEnderecoWeb('VITE_ENDERECO_DO_APP_ATUAL'),
};

function ambientePadrao(fonte: Readonly<Record<string, unknown>>): NomeDoAmbiente {
  return fonte['PROD'] === true ? 'producao' : 'homologacao';
}

export function lerNomeDoAmbiente(fonte: Readonly<Record<string, unknown>>): NomeDoAmbiente {
  const bruto = fonte['VITE_AMBIENTE'];
  if (typeof bruto !== 'string') return ambientePadrao(fonte);
  const valor = bruto.trim();
  if (valor === '') return ambientePadrao(fonte);
  const conhecido = AMBIENTES.find((nome) => nome === valor);
  if (conhecido === undefined) {
    throw new Error(
      `VITE_AMBIENTE recebeu "${valor}", que não é um ambiente conhecido. Use ${AMBIENTES.join(' ou ')}. Veja apps/central/.env.example.`,
    );
  }
  return conhecido;
}

function textoOpcional(ambiente: Readonly<Record<string, unknown>>, nome: string): string | undefined {
  const valor = ambiente[nome];
  if (typeof valor !== 'string') return undefined;
  const limpo = valor.trim();
  return limpo.length === 0 ? undefined : limpo;
}

function lerRastreio(ambiente: Readonly<Record<string, unknown>>, nome: NomeDoAmbiente): AmbienteDeRastreio {
  const dsn = textoOpcional(ambiente, 'VITE_SENTRY_DSN');
  return {
    ...(dsn === undefined ? {} : { dsn }),
    ambiente: nome,
    versao: textoOpcional(ambiente, 'VITE_VERSAO_DO_APP') ?? 'local',
  };
}

const FORMATO_DA_CHAVE_PUBLICA_DO_PUSH = /^[A-Za-z0-9_-]{86,88}$/;

function lerChavePublicaDoPush(ambiente: Readonly<Record<string, unknown>>): { readonly chavePublicaDoPush?: string } {
  const chave = textoOpcional(ambiente, 'VITE_PUSH_CHAVE_PUBLICA');
  if (chave === undefined) return {};
  if (!FORMATO_DA_CHAVE_PUBLICA_DO_PUSH.test(chave)) {
    throw new Error(
      'VITE_PUSH_CHAVE_PUBLICA precisa ser a chave pública VAPID em base64url (65 bytes). Veja apps/central/.env.example.',
    );
  }
  return { chavePublicaDoPush: chave };
}

export function lerAmbiente(ambiente: Readonly<Record<string, unknown>>): Ambiente {
  const leitura = lerVariaveisDeAmbiente(REGRAS_DA_CENTRAL, ambiente);
  if (!leitura.ok) {
    throw new Error(
      `Ambiente da Central inválido. ${leitura.problemas.join(' ')} Veja apps/central/.env.example e apps/central/README.md.`,
    );
  }
  const nome = lerNomeDoAmbiente(ambiente);
  return {
    supabase: {
      url: leitura.variaveis.VITE_SUPABASE_URL,
      chavePublica: leitura.variaveis.VITE_SUPABASE_ANON_KEY,
    },
    enderecoDoAppAtual: leitura.variaveis.VITE_ENDERECO_DO_APP_ATUAL,
    nome,
    rastreio: lerRastreio(ambiente, nome),
    ...lerChavePublicaDoPush(ambiente),
  };
}

export function lerAmbienteDoBuild(): Ambiente {
  return lerAmbiente(import.meta.env);
}
