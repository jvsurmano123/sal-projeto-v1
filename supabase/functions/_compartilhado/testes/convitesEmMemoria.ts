import type { EnvioDoConvite } from '@central/aplicacao';
import {
  criarCofreEmMemoria,
  criarContasEmMemoria,
  criarRepositorioDeConvitesEmMemoria,
} from '@central/aplicacao/testes/acessoEmMemoria.ts';
import { criarRelogioEmMemoria } from '@central/aplicacao/testes/emMemoria.ts';
import type { SituacaoDoEmail } from '@central/dominio';
import { instanteDeTeste } from '@central/dominio/testes';
import { ligarConvites } from '../convites.ts';
import { AGORA, type PerfilDeTeste } from './padroesEmMemoria.ts';

export const TOKEN_DO_CONVITE = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-abcde';

export type OpcoesDosConvitesEmMemoria = {
  readonly situacoesDosEmails?: Readonly<Record<string, SituacaoDoEmail>>;
  readonly envio?: EnvioDoConvite;
};

export function montarConvitesEmMemoria(perfil: PerfilDeTeste, opcoes: OpcoesDosConvitesEmMemoria = {}) {
  const convites = criarRepositorioDeConvitesEmMemoria([], opcoes.situacoesDosEmails ?? {});
  const contas = criarContasEmMemoria(['ja@tem.com']);
  const servidor = ligarConvites({
    lerUsuarioParaAutorizar: (id) => Promise.resolve({ id, ...perfil }),
    convites,
    contas,
    cofre: criarCofreEmMemoria([TOKEN_DO_CONVITE]),
    relogio: criarRelogioEmMemoria(instanteDeTeste(AGORA)),
    ...(opcoes.envio === undefined ? {} : { envio: opcoes.envio }),
  });
  return { servidor, convites, contas };
}
