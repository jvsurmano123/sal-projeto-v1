export type Ambiente = {
  readonly supabase: { readonly url: string; readonly chavePublica: string };
  readonly enderecoDoAppAtual: string;
};

const VARIAVEIS = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'VITE_ENDERECO_DO_APP_ATUAL'] as const;

function lerTexto(ambiente: Readonly<Record<string, unknown>>, nome: string): string {
  const valor = ambiente[nome];
  return typeof valor === 'string' ? valor.trim() : '';
}

export function lerAmbiente(ambiente: Readonly<Record<string, unknown>>): Ambiente {
  const faltando = VARIAVEIS.filter((nome) => lerTexto(ambiente, nome) === '');
  if (faltando.length > 0) {
    throw new Error(`Faltam variáveis de ambiente da Central: ${faltando.join(', ')}. Veja apps/central/README.md.`);
  }
  return {
    supabase: {
      url: lerTexto(ambiente, 'VITE_SUPABASE_URL'),
      chavePublica: lerTexto(ambiente, 'VITE_SUPABASE_ANON_KEY'),
    },
    enderecoDoAppAtual: lerTexto(ambiente, 'VITE_ENDERECO_DO_APP_ATUAL'),
  };
}

export function lerAmbienteDoBuild(): Ambiente {
  return lerAmbiente(import.meta.env);
}
