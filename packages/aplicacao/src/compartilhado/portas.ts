import type { Instante, Resultado } from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';

export type Relogio = { readonly agora: () => Instante };

export type Leitura<T> = Promise<Resultado<T, FalhaDeConexao>>;

export type GeradorDeId = { readonly novoId: () => string };
