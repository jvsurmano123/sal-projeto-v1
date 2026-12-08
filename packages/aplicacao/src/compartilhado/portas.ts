import type { Instante, Resultado } from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';

export type Relogio = { readonly agora: () => Instante };

export type Leitura<T> = Promise<Resultado<T, FalhaDeConexao>>;

export type GeradorDeId = { readonly gerar: () => string };

export type ContextoDoErro = {
  readonly tela?: string;
  readonly funcao?: string;
  readonly requisicaoId?: string;
  readonly usuarioId?: string;
  readonly fazendaId?: string;
};

export type RastreadorDeErros = {
  readonly capturar: (erro: unknown, contexto?: ContextoDoErro) => Promise<string | undefined>;
};
