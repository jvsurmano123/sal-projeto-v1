import { falha, padraoDeManejoVigente, sucesso, type PadraoDeManejoVigente, type Resultado } from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { RepositorioDoPadraoDeManejo } from './portas.ts';

export type PadraoSemVersaoPublicada = { readonly codigo: 'padrao_sem_versao_publicada' };

export async function lerPadraoDeManejoVigente(
  padroes: RepositorioDoPadraoDeManejo,
): Promise<Resultado<PadraoDeManejoVigente, FalhaDeConexao | PadraoSemVersaoPublicada>> {
  const lido = await padroes.ler();
  if (!lido.ok) return lido;
  const vigente = lido.valor === null ? undefined : padraoDeManejoVigente(lido.valor);
  return vigente === undefined ? falha({ codigo: 'padrao_sem_versao_publicada' }) : sucesso(vigente);
}
