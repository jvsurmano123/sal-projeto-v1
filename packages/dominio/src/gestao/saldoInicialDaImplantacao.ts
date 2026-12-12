import { autorizar, type RecusaNaFazenda, type UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';

export const MOTIVO_DO_SALDO_INICIAL_DA_IMPLANTACAO = 'Saldo inicial da implantação';

export type SituacaoDoSaldoInicial = {
  readonly fazendaId: string;
  readonly fazendaAberta: boolean;
  readonly insumoAtivo: boolean;
  readonly jaTemSaldoInicial: boolean;
};

export type RecusaDoSaldoInicial =
  | RecusaNaFazenda
  | { readonly codigo: 'fazenda_ja_aberta' }
  | { readonly codigo: 'saldo_inicial_ja_gravado' }
  | { readonly codigo: 'registro_nao_encontrado' }
  | { readonly codigo: 'quilos_invalidos'; readonly campo: 'quilos' };

export function decidirSaldoInicialDaImplantacao(
  situacao: SituacaoDoSaldoInicial,
  quilos: number,
  autor: UsuarioParaAutorizar,
): Resultado<null, RecusaDoSaldoInicial> {
  const permitido = autorizar(autor, { tipo: 'gravar_saldo_inicial_da_implantacao' }, { id: situacao.fazendaId });
  if (!permitido.ok) return permitido;
  if (situacao.fazendaAberta) return falha({ codigo: 'fazenda_ja_aberta' });
  if (!situacao.insumoAtivo) return falha({ codigo: 'registro_nao_encontrado' });
  if (situacao.jaTemSaldoInicial) return falha({ codigo: 'saldo_inicial_ja_gravado' });
  return Number.isFinite(quilos) && quilos >= 0
    ? sucesso(null)
    : falha({ codigo: 'quilos_invalidos', campo: 'quilos' });
}
