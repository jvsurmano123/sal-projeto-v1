import { esquemaDoPrimeiroAcesso, type PedidoDoPrimeiroAcesso } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncaoPublica } from '../_compartilhado/manipuladorPublico.ts';
import type { ServidorDePessoasSemEmail } from '../_compartilhado/composicao.ts';

function redeDaRequisicao(requisicao: Request): string {
  const encaminhado = requisicao.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const conectado = requisicao.headers.get('cf-connecting-ip')?.trim();
  return encaminhado === undefined || encaminhado === '' ? (conectado ?? 'desconhecida') : encaminhado;
}

export function definirPrimeiroAcesso(
  servidor: Pick<ServidorDePessoasSemEmail, 'primeiroAcesso' | 'resumirRede'>,
): DefinicaoDaFuncaoPublica<PedidoDoPrimeiroAcesso, { readonly concluido: true }> {
  return {
    nome: 'primeiro-acesso',
    entrada: esquemaDoPrimeiroAcesso,
    executar: async (pedido, _log, requisicao) => {
      const redeHash = await servidor.resumirRede(redeDaRequisicao(requisicao));
      const feito = await servidor.primeiroAcesso({ ...pedido, redeHash });
      return feito.ok ? sucesso(feito.valor) : falha(falhaDoCasoDeUso(feito.erro));
    },
  };
}
