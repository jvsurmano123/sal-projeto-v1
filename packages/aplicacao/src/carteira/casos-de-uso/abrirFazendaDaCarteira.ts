import { falha, sucesso, type Resultado } from '@central/dominio';
import {
  lerFazendasDaSessao,
  type DependenciasDaCarteira,
  type ErroDaCarteira,
  type FazendaDaCarteira,
} from '../fazendasDaSessao.ts';

export type FazendaAberta = {
  readonly fazenda: FazendaDaCarteira;
  readonly fazendasDoCliente: ReadonlyArray<FazendaDaCarteira>;
};

export type ErroDeAbrirFazenda = ErroDaCarteira | { readonly codigo: 'fora_da_carteira' };

export function criarAbrirFazendaDaCarteira(dependencias: DependenciasDaCarteira) {
  return async function abrirFazendaDaCarteira(
    fazendaId: string,
  ): Promise<Resultado<FazendaAberta, ErroDeAbrirFazenda>> {
    const fazendas = await lerFazendasDaSessao(dependencias);
    if (!fazendas.ok) return fazendas;
    const fazenda = fazendas.valor.find((candidata) => candidata.fazendaId === fazendaId);
    if (fazenda === undefined) return falha({ codigo: 'fora_da_carteira' });
    return sucesso({
      fazenda,
      fazendasDoCliente: fazendas.valor.filter((candidata) => candidata.clienteId === fazenda.clienteId),
    });
  };
}
