import { criarGeradorDeIdEmMemoria, criarRelogioEmMemoria } from '@central/aplicacao/testes/emMemoria.ts';
import { AGORA_NO_CAMPO, criarLancamentosEmMemoria } from '@central/aplicacao/testes/lancamentosEmMemoria.ts';
import {
  criarAutoresDoCampoEmMemoria,
  type AutorEmMemoria,
  type ParEmMemoria,
} from '@central/aplicacao/testes/autoresEmMemoria.ts';
import {
  excecoesParaAutorizar,
  type ExcecaoDePermissao,
  type ExcecoesDoUsuario,
  type PacoteDoCampo,
  type PerfilDaFazenda,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import { IDS_DO_CAMPO, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import { USUARIO_DE_TESTE } from './dependenciasEmMemoria.ts';
import { ligarLancamentosDoCampo } from '../lancamentosDoCampo.ts';

export type OpcoesDoServidorEmMemoria = {
  readonly autores?: Readonly<Record<string, AutorEmMemoria>>;
  readonly pares?: ReadonlyArray<ParEmMemoria>;
  readonly pacote?: PacoteDoCampo;
  readonly usuario?: UsuarioParaAutorizar;
  readonly agora?: typeof AGORA_NO_CAMPO;
  readonly gravadoEm?: typeof AGORA_NO_CAMPO;
};

function autoresDoTeste(perfil: PerfilDaFazenda, excecoes: ExcecoesDoUsuario, opcoes: OpcoesDoServidorEmMemoria) {
  return criarAutoresDoCampoEmMemoria(opcoes.autores ?? { [USUARIO_DE_TESTE.id]: { perfil, excecoes } }, opcoes.pares);
}

type PedidoDeUsuarioDoServidor = {
  readonly usuarioId: string;
  readonly opcoes: OpcoesDoServidorEmMemoria;
  readonly perfil: PerfilDaFazenda;
  readonly excecoes: ExcecoesDoUsuario;
};

function usuarioDoServidor({ usuarioId, opcoes, perfil, excecoes }: PedidoDeUsuarioDoServidor): UsuarioParaAutorizar {
  return opcoes.usuario ?? { ...usuarioDoCampo(perfil, [IDS_DO_CAMPO.retiroNorte], excecoes), id: usuarioId };
}

export function montarServidorDoCampoEmMemoria(
  perfilInicial: PerfilDaFazenda,
  excecoesGravadas: ReadonlyArray<ExcecaoDePermissao> = [],
  opcoes: OpcoesDoServidorEmMemoria = {},
) {
  const lancamentos = criarLancamentosEmMemoria(opcoes.pacote ?? pacoteDoCampoDeTeste({ versoes: {} }), {
    agora: opcoes.gravadoEm ?? AGORA_NO_CAMPO,
  });
  const excecoes = excecoesParaAutorizar(excecoesGravadas);
  let perfil = perfilInicial;
  const autores = autoresDoTeste(perfilInicial, excecoes, opcoes);
  const servidor = ligarLancamentosDoCampo(
    (usuarioId) => Promise.resolve(usuarioDoServidor({ usuarioId, opcoes, perfil, excecoes })),
    {
      lancamentos,
      autores,
      relogio: criarRelogioEmMemoria(opcoes.agora ?? AGORA_NO_CAMPO),
      ids: criarGeradorDeIdEmMemoria('01900000-0000-7000-9000'),
    },
  );
  const trocarPerfil = (novo: PerfilDaFazenda) => {
    perfil = novo;
  };
  return { lancamentos, servidor, autores, trocarPerfil };
}
