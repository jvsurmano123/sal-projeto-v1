import type { Resultado } from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { Leitura } from '../compartilhado/portas.ts';

export type FalhaDaGravacaoDaGestao =
  | FalhaDeConexao
  | { readonly codigo: 'chave_reutilizada' }
  | { readonly codigo: 'registro_desatualizado' }
  | { readonly codigo: 'registro_recusado' };

export type GravacaoDaGestao<T> = {
  readonly chave: string;
  readonly autorId: string;
  readonly versaoEsperada: number;
  readonly comando: object;
  readonly registro: T;
};

export type RepositorioDaGestao<T> = {
  readonly ler: (id: string) => Leitura<T | null>;
  readonly jaGravou: (chave: string) => Leitura<'ja_gravou' | 'nova'>;
  readonly guardar: (gravacao: GravacaoDaGestao<T>) => Promise<Resultado<null, FalhaDaGravacaoDaGestao>>;
};

export type FalhaDoPedidoDeGestao =
  | FalhaDeConexao
  | { readonly codigo: 'sem_permissao' }
  | { readonly codigo: 'registro_desatualizado' }
  | { readonly codigo: 'recusado'; readonly motivo: string };

export type EnvioDaGestao = Promise<Resultado<null, FalhaDoPedidoDeGestao>>;

export type FalhaAoLerVisita = FalhaDeConexao | { readonly codigo: 'visita_ilegivel' };
