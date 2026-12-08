import { falha } from '@central/dominio';
import type { Resultado } from '@central/dominio';
import type { ExemplosDoAcesso } from '../../funcionalidades/acesso/portas.ts';

const MOTIVO = 'O envio e a conferência do código ainda não vêm do banco.';

function falhaDoAcesso(): Promise<Resultado<null, { readonly codigo: string }>> {
  return Promise.resolve(falha({ codigo: 'indisponivel', motivo: MOTIVO }));
}

export const exemplosDoAcessoIndisponiveis: ExemplosDoAcesso = {
  pedirCodigo: falhaDoAcesso,
  conferirCodigo: falhaDoAcesso,
};
