import { contarCodigoErrado, falha, type Falha } from '@central/dominio';
import type { Autenticador, ErroDeCodigo, FalhaDeConexao } from '../portas.ts';

export type ErroDaSegundaConfirmacao =
  | { readonly codigo: 'codigo_incompleto' }
  | { readonly codigo: 'codigo_errado'; readonly errosSeguidos: number }
  | { readonly codigo: 'novo_login' }
  | FalhaDeConexao;

export async function recusarCodigo(
  erro: ErroDeCodigo,
  errosAnteriores: number,
  autenticador: Autenticador,
): Promise<Falha<ErroDaSegundaConfirmacao>> {
  if (erro.codigo !== 'codigo_errado') return falha(erro);
  const contagem = contarCodigoErrado(errosAnteriores);
  if (!contagem.pedirNovoLogin) return falha({ codigo: 'codigo_errado', errosSeguidos: contagem.errosSeguidos });
  await autenticador.sair();
  return falha({ codigo: 'novo_login' });
}
