import { falha, sucesso } from '@central/dominio';
import type { ExemplosDoAcesso } from '../../../funcionalidades/acesso/portas.ts';

const CODIGO_DE_EXEMPLO = '481206';

export const exemplosDoAcesso: ExemplosDoAcesso = {
  pedirCodigo: () => Promise.resolve(sucesso(null)),
  conferirCodigo: (codigo) =>
    Promise.resolve(codigo === CODIGO_DE_EXEMPLO ? sucesso(null) : falha({ codigo: 'codigo_errado' })),
};
