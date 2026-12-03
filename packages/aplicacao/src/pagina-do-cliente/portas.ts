import type { Leitura } from '../compartilhado/portas.ts';

export type OrigemDosDados = 'real' | 'exemplo';

export type DadosDaTela<T> = { readonly origem: OrigemDosDados; readonly conteudo: T };

export type LeitorDaTela<T> = (fazendaId: string) => Leitura<DadosDaTela<T>>;
