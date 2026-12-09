import { comporDependenciasSemUsuario } from './composicao.ts';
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
  Deno.serve(
    criarManipuladorSemUsuario(definicao, {
      ...comporDependenciasSemUsuario(),
      chavesDeServico: chavesAceitas(chaveDeServico),
    }),
  );
}
