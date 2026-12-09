import {
  lerVariaveisDeAmbiente,
  regraDaChavePublicaDoSupabase,
  regraDaUrlDoSupabase,
  regraDoEnderecoWeb,
} from '@central/contratos';

export const AMBIENTES = ['producao', 'homologacao'] as const;

export type NomeDoAmbiente = (typeof AMBIENTES)[number];

export type Ambiente = {
  readonly supabase: { readonly url: string; readonly chavePublica: string };
  readonly enderecoDoAppAtual: string;
  readonly nome: NomeDoAmbiente;
};

const AMBIENTE_PADRAO: NomeDoAmbiente = 'producao';

const REGRAS_DA_CENTRAL = {
  VITE_SUPABASE_URL: regraDaUrlDoSupabase('VITE_SUPABASE_URL'),
  VITE_SUPABASE_ANON_KEY: regraDaChavePublicaDoSupabase('VITE_SUPABASE_ANON_KEY'),
  VITE_ENDERECO_DO_APP_ATUAL: regraDoEnderecoWeb('VITE_ENDERECO_DO_APP_ATUAL'),
};

export function lerNomeDoAmbiente(fonte: Readonly<Record<string, unknown>>): NomeDoAmbiente {
  const bruto = fonte['VITE_AMBIENTE'];
  if (typeof bruto !== 'string') return AMBIENTE_PADRAO;
  const valor = bruto.trim();
  if (valor === '') return AMBIENTE_PADRAO;
  const conhecido = AMBIENTES.find((nome) => nome === valor);
  if (conhecido === undefined) {
    throw new Error(
      `VITE_AMBIENTE recebeu "${valor}", que não é um ambiente conhecido. Use ${AMBIENTES.join(' ou ')}. Veja apps/central/.env.example.`,
    );
  }
  return conhecido;
}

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
    nome: lerNomeDoAmbiente(ambiente),
  };
}

export function lerAmbienteDoBuild(): Ambiente {
  return lerAmbiente(import.meta.env);
}
