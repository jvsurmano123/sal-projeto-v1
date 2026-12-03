import { falha, type Resultado } from '@central/dominio';

export const TENTATIVAS_DE_GRAVACAO = 8;

export async function tentarDeNovo<Saida, Erro>(
  tentar: () => Promise<Resultado<Saida | 'refazer', Erro>>,
): Promise<Resultado<Saida, Erro | { readonly codigo: 'falha_no_servidor' }>> {
  for (let tentativa = 0; tentativa < TENTATIVAS_DE_GRAVACAO; tentativa += 1) {
    const resultado = await tentar();
    if (!resultado.ok) return resultado;
    if (resultado.valor !== 'refazer') return { ok: true, valor: resultado.valor };
  }
  return falha({ codigo: 'falha_no_servidor' });
}
