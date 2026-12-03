import { sucesso, type CadastroDoCalendarioSanitario, type Resultado } from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { LeitorDoCadastroDoCalendarioSanitario } from './portas.ts';

export type CadastroLidoDoCalendario = CadastroDoCalendarioSanitario & { readonly versaoDasCategorias: number };

export async function lerCadastroDoCalendario(
  leitor: LeitorDoCadastroDoCalendarioSanitario,
  fazendaId: string,
): Promise<Resultado<CadastroLidoDoCalendario, FalhaDeConexao>> {
  const [categorias, produtos] = await Promise.all([
    leitor.lerCategoriasVigentes(),
    leitor.lerProdutosSanitarios(fazendaId),
  ]);
  if (!categorias.ok) return categorias;
  if (!produtos.ok) return produtos;
  return sucesso({
    categorias: categorias.valor.ids,
    produtosSanitarios: produtos.valor,
    versaoDasCategorias: categorias.valor.numero,
  });
}
