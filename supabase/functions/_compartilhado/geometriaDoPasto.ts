import type { GuardarGeometriaDoPasto } from '@central/contratos';
import type { Resultado } from '@central/dominio';

export type ErroDaGeometria = { readonly codigo: 'sem_permissao' } | { readonly codigo: 'falha_no_servidor' };

export type ServidorDaGeometria = {
  readonly guardar: (
    pedido: GuardarGeometriaDoPasto & { readonly autorId: string },
  ) => Promise<Resultado<null, ErroDaGeometria>>;
};
