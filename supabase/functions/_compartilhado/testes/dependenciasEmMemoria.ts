import type { UsuarioAutenticado } from '../autenticacao.ts';
import type { LinhaDeLog } from '../log.ts';
import type { DependenciasDaFuncao } from '../manipulador.ts';

export const TOKEN_VALIDO = 'token-de-teste-valido';

export const USUARIO_DE_TESTE: UsuarioAutenticado = { id: '0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70' };

export const ID_DA_REQUISICAO_DE_TESTE = '0190f3a2-7c4e-7a10-9b1d-000000000001';

export const DURACAO_DE_TESTE_EM_MS = 25;

export type DependenciasEmMemoria = DependenciasDaFuncao & { readonly linhas: LinhaDeLog[] };

export function criarDependenciasEmMemoria(): DependenciasEmMemoria {
  const linhas: LinhaDeLog[] = [];
  let instante = 0;
  return {
    linhas,
    verificarSessao: (token) => Promise.resolve(token === TOKEN_VALIDO ? USUARIO_DE_TESTE : undefined),
    escreverLog: (linha) => {
      linhas.push(linha);
    },
    agoraEmMs: () => {
      instante += DURACAO_DE_TESTE_EM_MS;
      return instante;
    },
    novoIdDeRequisicao: () => ID_DA_REQUISICAO_DE_TESTE,
  };
}
