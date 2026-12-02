import { falha, limparCodigoDeReserva, sucesso, type Resultado } from '@central/dominio';
import type { Autenticador, SegundoFator } from '../portas.ts';
import { recusarCodigo, type ErroDaSegundaConfirmacao } from './codigoErrado.ts';

export type ComandoDeUsarCodigoDeReserva = {
  readonly codigo: string;
  readonly errosAnteriores: number;
};

export type DependenciasDeUsarCodigoDeReserva = {
  readonly autenticador: Autenticador;
  readonly segundoFator: SegundoFator;
};

export function criarUsarCodigoDeReserva(dependencias: DependenciasDeUsarCodigoDeReserva) {
  return async function usarCodigoDeReserva(
    comando: ComandoDeUsarCodigoDeReserva,
  ): Promise<Resultado<null, ErroDaSegundaConfirmacao>> {
    const codigo = limparCodigoDeReserva(comando.codigo);
    if (codigo === undefined) return falha({ codigo: 'codigo_incompleto' });
    const uso = await dependencias.segundoFator.usarCodigoDeReserva(codigo);
    if (!uso.ok) return recusarCodigo(uso.erro, comando.errosAnteriores, dependencias.autenticador);
    return sucesso(null);
  };
}
