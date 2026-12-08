import type { Resultado } from '@central/dominio';
import type { FalhaDeConexao } from '../autorizacao/portas.ts';

export type OrigemDosDados = 'real' | 'exemplo';

export type FalhaDaTela = FalhaDeConexao | { readonly codigo: 'indisponivel'; readonly motivo: string };

export type DadosDaTela<T> = { readonly origem: OrigemDosDados; readonly conteudo: T };

export type LeitorDaTela<T> = (fazendaId: string) => Promise<Resultado<DadosDaTela<T>, FalhaDaTela>>;
