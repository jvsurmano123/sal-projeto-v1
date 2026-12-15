import type { MensagemDePush, Resultado } from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';

export type InscricaoDePush = {
  readonly id: string;
  readonly endpoint: string;
  readonly chaveP256dh: string;
  readonly chaveAuth: string;
};

export type ErroDeEnvioDePush =
  | { readonly codigo: 'push_nao_configurado' }
  | { readonly codigo: 'inscricao_expirada' }
  | { readonly codigo: 'falha_do_fornecedor'; readonly situacao: number }
  | { readonly codigo: 'tempo_esgotado' };

export type EnviadorDePush = {
  readonly enviar: (
    inscricao: InscricaoDePush,
    mensagem: MensagemDePush,
  ) => Promise<Resultado<null, ErroDeEnvioDePush>>;
};

export type RepositorioDasInscricoesDePush = {
  readonly lerDaPessoa: (usuarioId: string) => Promise<Resultado<ReadonlyArray<InscricaoDePush>, FalhaDeConexao>>;
  readonly apagar: (inscricaoId: string) => Promise<Resultado<null, FalhaDeConexao>>;
};
