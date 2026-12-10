import type {
  AlocacaoDaTransferencia,
  ErroDaAprovacao,
  ErroDoCampo,
  RecusaNaFazenda,
  UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { FalhaDaGravacaoDoLancamento } from './portas.ts';

export type ComandoDeDecidirLancamento = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly eventoId: string;
  readonly decisao: 'aprovado' | 'rejeitado';
  readonly motivo: string | null;
  readonly alocacao?: ReadonlyArray<AlocacaoDaTransferencia> | undefined;
};

export type ErroDeDecidirLancamento =
  | RecusaNaFazenda
  | ErroDaAprovacao
  | FalhaDeConexao
  | FalhaDaGravacaoDoLancamento
  | ErroDoCampo
  | { readonly codigo: 'lancamento_nao_encontrado' }
  | { readonly codigo: 'lancamento_ja_decidido' }
  | { readonly codigo: 'motivo_da_rejeicao_obrigatorio' }
  | { readonly codigo: 'nao_pode_decidir_o_proprio_lancamento' }
  | { readonly codigo: 'alocacao_so_na_transferencia' };
