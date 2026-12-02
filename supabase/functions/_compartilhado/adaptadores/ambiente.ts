import { ErroInterno } from '@central/dominio';

export type AmbienteDoServidor = {
  readonly urlDoSupabase: string;
  readonly chaveAnonima: string;
  readonly chaveDeServico: string;
};

export type LerVariavel = (nome: string) => string | undefined;

export function lerAmbienteDoServidor(lerVariavel: LerVariavel = (nome) => Deno.env.get(nome)): AmbienteDoServidor {
  return {
    urlDoSupabase: variavelObrigatoria(lerVariavel, 'SUPABASE_URL'),
    chaveAnonima: variavelObrigatoria(lerVariavel, 'SUPABASE_ANON_KEY'),
    chaveDeServico: variavelObrigatoria(lerVariavel, 'SUPABASE_SERVICE_ROLE_KEY'),
  };
}

function variavelObrigatoria(lerVariavel: LerVariavel, nome: string): string {
  const valor = lerVariavel(nome);
  if (!valor) throw new ErroInterno(`variável de ambiente ${nome} ausente`);
  return valor;
}
