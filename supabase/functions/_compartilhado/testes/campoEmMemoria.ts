import { criarGeradorDeIdEmMemoria, criarRelogioEmMemoria } from '@central/aplicacao/testes/emMemoria.ts';
import {
  AGORA_NO_CAMPO,
  criarAutoresDoCampoEmMemoria,
  criarLancamentosEmMemoria,
  type AutorEmMemoria,
  type ParEmMemoria,
} from '@central/aplicacao/testes/lancamentosEmMemoria.ts';
import { excecoesParaAutorizar, type ExcecaoDePermissao, type PerfilDaFazenda } from '@central/dominio';
import { IDS_DO_CAMPO, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import { USUARIO_DE_TESTE } from './dependenciasEmMemoria.ts';
import { ligarLancamentosDoCampo } from '../lancamentosDoCampo.ts';

export type OpcoesDoServidorEmMemoria = {
  readonly autores?: Readonly<Record<string, AutorEmMemoria>>;
  readonly pares?: ReadonlyArray<ParEmMemoria>;
};

export function montarServidorDoCampoEmMemoria(
  perfilInicial: PerfilDaFazenda,
  excecoesGravadas: ReadonlyArray<ExcecaoDePermissao> = [],
  opcoes: OpcoesDoServidorEmMemoria = {},
) {
  const lancamentos = criarLancamentosEmMemoria(pacoteDoCampoDeTeste({ versoes: {} }));
  const excecoes = excecoesParaAutorizar(excecoesGravadas);
  let perfil = perfilInicial;
  const autores = criarAutoresDoCampoEmMemoria(
    opcoes.autores ?? { [USUARIO_DE_TESTE.id]: { perfil: perfilInicial, excecoes } },
    opcoes.pares,
  );
  const servidor = ligarLancamentosDoCampo(
    (usuarioId) =>
      Promise.resolve({
        ...usuarioDoCampo(perfil, [IDS_DO_CAMPO.retiroNorte], excecoes),
        id: usuarioId,
      }),
    {
      lancamentos,
      autores,
      relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
      ids: criarGeradorDeIdEmMemoria('01900000-0000-7000-9000'),
    },
  );
  return {
    lancamentos,
    servidor,
    autores,
    trocarPerfil: (novo: PerfilDaFazenda) => {
      perfil = novo;
    },
  };
}
