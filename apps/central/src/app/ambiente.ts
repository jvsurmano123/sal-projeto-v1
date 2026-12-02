import {
  lerVariaveisDeAmbiente,
  regraDaChavePublicaDoSupabase,
  regraDaUrlDoSupabase,
  regraDoEnderecoWeb,
} from '@central/contratos';

export type Ambiente = {
  readonly supabase: { readonly url: string; readonly chavePublica: string };
  readonly enderecoDoAppAtual: string;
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
  };
}

export function lerAmbienteDoBuild(): Ambiente {
  return lerAmbiente(import.meta.env);
}
