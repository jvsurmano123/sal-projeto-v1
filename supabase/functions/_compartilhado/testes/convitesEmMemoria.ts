import {
  criarCofreEmMemoria,
  criarContasEmMemoria,
  criarRepositorioDeConvitesEmMemoria,
} from '@central/aplicacao/testes/acessoEmMemoria.ts';
import { criarRelogioEmMemoria } from '@central/aplicacao/testes/emMemoria.ts';
import { instanteDeTeste } from '@central/dominio/testes';
import { ligarConvites } from '../convites.ts';
import { AGORA, type PerfilDeTeste } from './padroesEmMemoria.ts';

export const TOKEN_DO_CONVITE = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-abcde';

export function montarConvitesEmMemoria(perfil: PerfilDeTeste) {
  const convites = criarRepositorioDeConvitesEmMemoria();
  const contas = criarContasEmMemoria(['ja@tem.com']);
  const servidor = ligarConvites({
    lerUsuarioParaAutorizar: (id) => Promise.resolve({ id, ...perfil }),
    convites,
    contas,
    cofre: criarCofreEmMemoria([TOKEN_DO_CONVITE]),
    relogio: criarRelogioEmMemoria(instanteDeTeste(AGORA)),
  });
  return { servidor, convites, contas };
}
