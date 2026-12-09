import type { PedidoDeRelatorio } from '@central/contratos';
import type { Resultado } from '@central/dominio';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';
import type { ErroDoCasoDeUso } from './falhaDoCasoDeUso.ts';

export type RelatorioGerado = { readonly pdf: Uint8Array; readonly linhas: number };

export type ServidorDosRelatorios = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly gerarRelatorio: (
    pedido: PedidoDeRelatorio,
    token: string,
  ) => Promise<Resultado<RelatorioGerado, ErroDoCasoDeUso>>;
};

export function ligarRelatoriosDoHistorico(
  lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar,
  gerarRelatorio: ServidorDosRelatorios['gerarRelatorio'],
): ServidorDosRelatorios {
  return { lerUsuarioParaAutorizar, gerarRelatorio };
}
