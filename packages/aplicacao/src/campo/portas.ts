import type { EventoNoLivro, IdDeEvento, LivroDeEventos, Resultado } from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';
import type { Leitura } from '../compartilhado/portas.ts';

export type RepositorioDeEventos<F> = {
  readonly lerLivro: (fazendaId: string) => Leitura<LivroDeEventos<F>>;
  readonly gravar: (fazendaId: string, evento: EventoNoLivro<F>) => Promise<Resultado<null, FalhaDeConexao>>;
};

export type GeradorDeIdDeEvento = { readonly gerar: () => IdDeEvento };

export type RegistradorDeEventos<E> = {
  readonly registrar: (evento: E) => Promise<Resultado<null, FalhaDeConexao>>;
};
