import type { SugestaoDecidida } from '@central/contratos';
import type { Resultado } from '@central/dominio';

export type ErroDaSugestao =
  | { readonly codigo: 'sem_permissao' }
  | { readonly codigo: 'recusado'; readonly motivo: string }
  | { readonly codigo: 'falha_no_servidor' };

export type ComandoDeDecidirSugestaoNoServidor = {
  readonly sugestaoId: string;
  readonly decisao: 'aceita' | 'recusada';
  readonly motivo: string | null;
  readonly autorId: string;
};

export type ServidorDasSugestoes = {
  readonly decidir: (
    comando: ComandoDeDecidirSugestaoNoServidor,
  ) => Promise<Resultado<SugestaoDecidida, ErroDaSugestao>>;
};
