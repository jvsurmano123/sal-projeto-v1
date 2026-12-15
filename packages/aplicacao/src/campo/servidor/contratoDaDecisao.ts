import type {
  AlocacaoDaTransferencia,
  ErroDaAprovacao,
  ErroDoCampo,
  LancamentoDoCampo,
  RecusaNaFazenda,
  UsuarioParaAutorizar,
} from '@central/dominio';
import type { FalhaDeConexao } from '../../autorizacao/portas.ts';
import type { FalhaDaDecisaoNoBanco, FalhaDaGravacaoDoLancamento } from './portas.ts';

export type ComandoDeDecidirLancamento = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly eventoId: string;
  readonly decisao: 'aprovado' | 'rejeitado' | 'ajustado';
  readonly motivo: string | null;
  readonly alocacao?: ReadonlyArray<AlocacaoDaTransferencia> | undefined;
  readonly ajustar?: ((lancamento: LancamentoDoCampo) => LancamentoDoCampo | null) | undefined;
};

export type ErroDeDecidirLancamento =
  | RecusaNaFazenda
  | ErroDaAprovacao
  | FalhaDeConexao
  | FalhaDaGravacaoDoLancamento
  | FalhaDaDecisaoNoBanco
  | ErroDoCampo
  | { readonly codigo: 'lancamento_nao_encontrado' }
  | { readonly codigo: 'lancamento_ja_decidido' }
  | { readonly codigo: 'lancamento_ja_recebido' }
  | { readonly codigo: 'motivo_da_rejeicao_obrigatorio' }
  | { readonly codigo: 'nao_pode_decidir_o_proprio_lancamento' }
  | { readonly codigo: 'alocacao_so_na_transferencia' }
  | { readonly codigo: 'motivo_do_ajuste_obrigatorio' }
  | { readonly codigo: 'ajuste_invalido' }
  | { readonly codigo: 'ajuste_fora_do_tipo' };
