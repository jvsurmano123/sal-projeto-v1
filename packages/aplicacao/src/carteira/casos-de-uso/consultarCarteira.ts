import { sucesso, type DiaDaFazenda, type Resultado } from '@central/dominio';
import { clientesDaCarteira, type ClienteDaCarteira } from '../clientesDaCarteira.ts';
import {
  lerFazendasDaSessao,
  type DependenciasDaCarteira,
  type ErroDaCarteira,
  type FazendaDaCarteira,
} from '../fazendasDaSessao.ts';

export type ComandoDeConsultarCarteira = { readonly hoje: DiaDaFazenda };

export type Carteira = {
  readonly fazendas: ReadonlyArray<FazendaDaCarteira>;
  readonly clientes: ReadonlyArray<ClienteDaCarteira>;
  readonly totalDeClientes: number;
};

export function criarConsultarCarteira(dependencias: DependenciasDaCarteira) {
  return async function consultarCarteira({
    hoje,
  }: ComandoDeConsultarCarteira): Promise<Resultado<Carteira, ErroDaCarteira>> {
    const fazendas = await lerFazendasDaSessao(dependencias);
    if (!fazendas.ok) return fazendas;
    const clienteIds = [...new Set(fazendas.valor.map((fazenda) => fazenda.clienteId))];
    const resumo = await dependencias.carteira.lerResumoDaCarteira(
      fazendas.valor.map((fazenda) => fazenda.fazendaId),
      clienteIds,
    );
    if (!resumo.ok) return resumo;
    return sucesso({
      fazendas: fazendas.valor,
      clientes: clientesDaCarteira(fazendas.valor, resumo.valor, hoje),
      totalDeClientes: clienteIds.length,
    });
  };
}
