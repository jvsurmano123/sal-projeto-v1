import { falha, limparCodigoDoAutenticador, sucesso, type Resultado } from '@central/dominio';
import type { Autenticador, SegundoFator } from '../portas.ts';
import { recusarCodigo, type ErroDaSegundaConfirmacao } from './codigoErrado.ts';

export type ComandoDeConfirmarConfiguracao = {
  readonly fatorId: string;
  readonly codigo: string;
  readonly errosAnteriores: number;
};

export type CodigosDeReserva =
  { readonly tipo: 'gerados'; readonly codigos: ReadonlyArray<string> } | { readonly tipo: 'nao_gerados' };

export type DependenciasDeConfigurarSegundoFator = {
  readonly autenticador: Autenticador;
  readonly segundoFator: SegundoFator;
};

export function criarConfirmarConfiguracaoDoSegundoFator(dependencias: DependenciasDeConfigurarSegundoFator) {
  return async function confirmarConfiguracaoDoSegundoFator(
    comando: ComandoDeConfirmarConfiguracao,
  ): Promise<Resultado<CodigosDeReserva, ErroDaSegundaConfirmacao>> {
    const codigo = limparCodigoDoAutenticador(comando.codigo);
    if (codigo === undefined) return falha({ codigo: 'codigo_incompleto' });
    const confirmacao = await dependencias.segundoFator.confirmarCodigo(comando.fatorId, codigo);
    if (!confirmacao.ok) return recusarCodigo(confirmacao.erro, comando.errosAnteriores, dependencias.autenticador);
    const codigos = await dependencias.segundoFator.gerarCodigosDeReserva();
    return sucesso(codigos.ok ? { tipo: 'gerados', codigos: codigos.valor } : { tipo: 'nao_gerados' });
  };
}
