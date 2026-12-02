import { sucesso, type Resultado } from '@central/dominio';
import {
  lerFazendasDaSessao,
  type DependenciasDaCarteira,
  type ErroDaCarteira,
  type FazendaDaCarteira,
} from '../fazendasDaSessao.ts';

export type Carteira = {
  readonly fazendas: ReadonlyArray<FazendaDaCarteira>;
  readonly totalDeClientes: number;
};

export function criarConsultarCarteira(dependencias: DependenciasDaCarteira) {
  return async function consultarCarteira(): Promise<Resultado<Carteira, ErroDaCarteira>> {
    const fazendas = await lerFazendasDaSessao(dependencias);
    if (!fazendas.ok) return fazendas;
    return sucesso({
      fazendas: fazendas.valor,
      totalDeClientes: new Set(fazendas.valor.map((fazenda) => fazenda.clienteId)).size,
    });
  };
}
