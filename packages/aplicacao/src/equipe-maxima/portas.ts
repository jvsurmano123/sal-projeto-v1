import type { ComandoDaEquipeMaxima, MembroDaEquipeMaxima, Resultado } from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';

export type CarteiraLiberada = {
  readonly clientes: number;
  readonly paraGestor: number;
  readonly paraDiretoria: number;
};

export type FalhaDaGravacaoDaEquipeMaxima =
  | FalhaDeConexao
  | { readonly codigo: 'chave_reutilizada' }
  | { readonly codigo: 'fora_do_alcance_na_equipe_maxima' }
  | { readonly codigo: 'registro_recusado' }
  | { readonly codigo: 'registro_nao_encontrado' };

export type PedidoGravadoDaEquipeMaxima = {
  readonly chave: string;
  readonly autorId: string;
  readonly usuarioId: string;
  readonly comando: ComandoDaEquipeMaxima;
};

export type RepositorioDaEquipeMaxima = {
  readonly lerMembro: (usuarioId: string) => Promise<Resultado<MembroDaEquipeMaxima | null, FalhaDeConexao>>;
  readonly contarDiretoriasAtivas: () => Promise<Resultado<number, FalhaDeConexao>>;
  readonly gravar: (
    pedido: PedidoGravadoDaEquipeMaxima,
  ) => Promise<Resultado<CarteiraLiberada, FalhaDaGravacaoDaEquipeMaxima>>;
};

export type SessoesDoAuth = {
  readonly cortar: (usuarioId: string) => Promise<Resultado<null, FalhaDeConexao>>;
  readonly devolver: (usuarioId: string) => Promise<Resultado<null, FalhaDeConexao>>;
};

export type FalhaDaGravacaoDaRegiao =
  | FalhaDeConexao
  | { readonly codigo: 'acao_fora_do_papel_na_equipe' }
  | { readonly codigo: 'registro_recusado' }
  | { readonly codigo: 'registro_nao_encontrado' };

export type GravacaoDaRegiao = Promise<Resultado<null, FalhaDaGravacaoDaRegiao>>;

export type RepositorioDeRegioes = {
  readonly criar: (autorId: string, id: string, nome: string) => GravacaoDaRegiao;
  readonly renomear: (autorId: string, id: string, nome: string) => GravacaoDaRegiao;
};
