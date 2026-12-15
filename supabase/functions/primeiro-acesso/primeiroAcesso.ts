import { esquemaDoPrimeiroAcesso, type PedidoDoPrimeiroAcesso } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncaoPublica } from '../_compartilhado/manipuladorPublico.ts';
import type { ServidorDePessoasSemEmail } from '../_compartilhado/composicao.ts';

const TEMPO_MINIMO_DA_RESPOSTA_EM_MS = 300;

function redeDaRequisicao(requisicao: Request): string {
  const conectado = requisicao.headers.get('cf-connecting-ip')?.trim();
  if (conectado !== undefined && conectado !== '') return conectado;
  const encaminhado = requisicao.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim();
  return encaminhado === undefined || encaminhado === '' ? 'desconhecida' : encaminhado;
}

async function esperarOTempoMinimo(inicioEmMs: number): Promise<void> {
  const restante = TEMPO_MINIMO_DA_RESPOSTA_EM_MS - (performance.now() - inicioEmMs);
  if (restante <= 0) return;
  await new Promise((resolver) => setTimeout(resolver, restante));
}

export function definirPrimeiroAcesso(
  servidor: Pick<ServidorDePessoasSemEmail, 'primeiroAcesso' | 'resumirRede'>,
): DefinicaoDaFuncaoPublica<PedidoDoPrimeiroAcesso, { readonly concluido: true }> {
  return {
    nome: 'primeiro-acesso',
    entrada: esquemaDoPrimeiroAcesso,
    executar: async (pedido, _log, requisicao) => {
      const inicioEmMs = performance.now();
      try {
        const redeHash = await servidor.resumirRede(redeDaRequisicao(requisicao));
        const feito = await servidor.primeiroAcesso({
          usuario: pedido.usuario,
          codigo: pedido.codigo,
          novaSenha: pedido.novaSenha,
          redeHash,
          aparelho: { aparelhoId: pedido.aparelhoId ?? null, agente: requisicao.headers.get('user-agent') },
        });
        return feito.ok ? sucesso(feito.valor) : falha(falhaDoCasoDeUso(feito.erro));
      } finally {
        await esperarOTempoMinimo(inicioEmMs);
      }
    },
  };
}
