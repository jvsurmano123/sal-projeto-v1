import type {
  AlcanceDaPessoaSemEmail,
  ErroDaPessoaSemEmail as ErroDePerfilERetiros,
  ErroDeNomeDeUsuario,
  PerfilDaFazenda,
  RecusaDaNovaSenhaProvisoria,
  RecusaDoComando,
  Resultado,
} from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { ContasDeAcesso, FalhaDaConta } from './portas.ts';

export type PessoaSemEmail = {
  readonly usuarioId: string;
  readonly fazendaId: string;
  readonly nome: string;
  readonly nomeDeUsuario: string;
  readonly emailInterno: string;
  readonly perfil: PerfilDaFazenda;
  readonly retiros: ReadonlyArray<string>;
};

export type FalhaDaPessoaSemEmail =
  | FalhaDeConexao
  | { readonly codigo: 'usuario_em_uso' }
  | { readonly codigo: 'pessoa_nao_encontrada' }
  | { readonly codigo: 'dado_invalido' };

export type PedidoDeGravacaoDaPessoaSemEmail = {
  readonly autorId: string;
  readonly pessoa: PessoaSemEmail;
  readonly codigoHash: string;
  readonly expiraEm: string;
};

export type AparelhoDoPrimeiroAcesso = {
  readonly aparelhoId: string | null;
  readonly agente: string | null;
};

export type RepositorioDePessoasSemEmail = {
  readonly criar: (pedido: PedidoDeGravacaoDaPessoaSemEmail) => Promise<Resultado<null, FalhaDaPessoaSemEmail>>;
  readonly trocarCodigo: (
    usuarioId: string,
    codigoHash: string,
    expiraEm: string,
  ) => Promise<Resultado<null, FalhaDaPessoaSemEmail>>;
  readonly consumirCodigo: (
    usuarioId: string,
    aparelho: AparelhoDoPrimeiroAcesso,
  ) => Promise<Resultado<null, FalhaDaPessoaSemEmail>>;
  readonly lerPessoa: (
    fazendaId: string,
    usuarioId: string,
  ) => Promise<Resultado<PessoaSemEmail | null, FalhaDeConexao>>;
  readonly lerAlcance: (
    fazendaId: string,
    usuarioId: string,
  ) => Promise<Resultado<AlcanceDaPessoaSemEmail, FalhaDeConexao>>;
};

export type DecisaoDoPrimeiroAcesso =
  | { readonly situacao: 'ok'; readonly usuarioId: string }
  | {
      readonly situacao: 'recusado';
      readonly usuarioId: string;
      readonly donoId: string | null;
      readonly fazendaId: string;
      readonly ocorrencia: string;
      readonly avisar: boolean;
    }
  | { readonly situacao: 'aguarde' | 'vencido' | 'desconhecido' };

export type DecisorDoPrimeiroAcesso = {
  readonly decidir: (pedido: {
    readonly nomeDeUsuario: string;
    readonly codigoHash: string;
    readonly redeHash: string;
    readonly agora: string;
    readonly esperasEmMinutos: ReadonlyArray<number>;
  }) => Promise<Resultado<DecisaoDoPrimeiroAcesso, FalhaDeConexao>>;
};

export type CofreDeCredenciais = {
  readonly sortearSenha: () => Promise<string>;
  readonly sortearCodigo: () => string;
  readonly resumirCodigo: (codigo: string) => Promise<string>;
  readonly resumirRede: (rede: string) => Promise<string>;
};

export type ContasDaPessoaSemEmail = {
  readonly atualizarSenha: (
    usuarioId: string,
    senha: string,
  ) => Promise<Resultado<null, FalhaDeConexao | { readonly codigo: 'senha_fraca' }>>;
};

export type SessoesDaPessoaSemEmail = {
  readonly encerrarSessoes: (usuarioId: string) => Promise<Resultado<null, FalhaDeConexao>>;
};

export type AvisoDeCincoErros = {
  readonly usuarioId: string;
  readonly donoId: string | null;
  readonly fazendaId: string;
  readonly ocorrencia: string;
  readonly nome: string;
};

export type NotificadorDoDono = {
  readonly avisarCincoErros: (aviso: AvisoDeCincoErros) => Promise<Resultado<null, FalhaDeConexao>>;
};

export type DependenciasDaPessoaSemEmail = {
  readonly pessoas: RepositorioDePessoasSemEmail;
  readonly contas: ContasDeAcesso;
  readonly cofre: CofreDeCredenciais;
};

export type DependenciasDoPrimeiroAcesso = {
  readonly decisor: DecisorDoPrimeiroAcesso;
  readonly pessoas: Pick<RepositorioDePessoasSemEmail, 'consumirCodigo' | 'lerPessoa'>;
  readonly contas: ContasDaPessoaSemEmail;
  readonly cofre: CofreDeCredenciais;
  readonly notificador: NotificadorDoDono;
};

export type ErroDaCriacaoDaPessoaSemEmail =
  | FalhaDaConta
  | FalhaDaPessoaSemEmail
  | { readonly codigo: 'senha_fraca' }
  | ErroDeNomeDeUsuario
  | ErroDePerfilERetiros
  | RecusaDaNovaSenhaProvisoria
  | RecusaDoComando;

export type ErroDoPrimeiroAcesso =
  FalhaDeConexao | { readonly codigo: 'senha_fraca' } | { readonly codigo: 'primeiro_acesso_recusado' };
