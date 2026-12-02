import type { Instante } from '@central/dominio';

export type Relogio = { readonly agora: () => Instante };
