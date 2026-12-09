import { comporServidor } from './composicao.ts';
import { lerAmbienteDoServidor } from './adaptadores/ambiente.ts';
import { criarManipuladorSemUsuario, type DefinicaoDaFuncaoSemUsuario } from './manipuladorSemUsuario.ts';

function chavesAceitas(chaveDeServico: string): ReadonlyArray<string> {
  const secreta = Deno.env.get('SUPABASE_SECRET_KEY')?.trim();
  return secreta === undefined || secreta === '' || secreta === chaveDeServico
    ? [chaveDeServico]
    : [chaveDeServico, secreta];
}

export function servirFuncaoSemUsuario<Entrada, Saida>(
  definicao: DefinicaoDaFuncaoSemUsuario<Entrada, Saida>,
  chaveDeServico: string,
): void {
  const ambiente = lerAmbienteDoServidor();
  Deno.serve(
    criarManipuladorSemUsuario(definicao, {
      ...comporServidor(ambiente),
      chavesDeServico: chavesAceitas(chaveDeServico),
    }),
  );
}
