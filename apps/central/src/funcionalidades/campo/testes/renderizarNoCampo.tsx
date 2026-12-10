import { ligarCampoNoAparelho, type CofreDoCampo, type PerfilDoCampo, type ResultadoDoEnvio } from '@central/aplicacao';
import {
  AGORA_NO_CAMPO,
  criarCofreDeFotosEmMemoria,
  criarCofreDoCampoEmMemoria,
  criarRelogioEmMemoria,
  criarServidorDeFotosEmMemoria,
} from '@central/aplicacao/testes';
import {
  falha,
  sucesso,
  type ExcecoesDoUsuario,
  type PacoteDoCampo,
  type PerfilDaFazenda,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import { IDS_DO_CAMPO, pacoteDoCampoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { ProvedorDoCampo } from '../dados/ProvedorDoCampo.tsx';
import { rotasDoCampo } from '../rotas.tsx';

export { IDS_DO_CAMPO };

export type OpcoesDoCampoDeTeste = {
  readonly caminho: string;
  readonly perfil?: PerfilDaFazenda;
  readonly retiros?: ReadonlyArray<string>;
  readonly excecoes?: ExcecoesDoUsuario;
  readonly pacote?: PacoteDoCampo | null;
  readonly online?: boolean;
  readonly usuario?: UsuarioParaAutorizar;
  readonly erroDaDecisao?: string;
};

export function perfilDeTeste(
  perfil: PerfilDaFazenda,
  retiros?: ReadonlyArray<string>,
  excecoes?: ExcecoesDoUsuario,
): PerfilDoCampo {
  return perfilComUsuario(usuarioDoCampo(perfil, retiros, excecoes), perfil);
}

function perfilComUsuario(usuario: UsuarioParaAutorizar, perfil: PerfilDaFazenda): PerfilDoCampo {
  return {
    usuarioId: usuario.id,
    email: `${perfil}@fazenda.test`,
    usuario,
    fazendas: [{ id: IDS_DO_CAMPO.fazenda, nome: 'Fazenda de teste' }],
    guardadoEm: '2026-12-03T10:00:00.000Z',
  };
}

export async function cofreComPacote(pacote: PacoteDoCampo | null): Promise<CofreDoCampo> {
  const cofre = criarCofreDoCampoEmMemoria();
  if (pacote !== null) await cofre.guardarPacote(pacote);
  return cofre;
}

export type OpcoesDoAparelhoDeTeste = Omit<OpcoesDoCampoDeTeste, 'caminho' | 'pacote'> & {
  readonly cofre?: CofreDoCampo;
  readonly pacote?: PacoteDoCampo | null;
};

function idsEmSequencia() {
  let proximo = 0;
  return {
    gerar: () => {
      proximo += 1;
      return `01900000-0000-7000-9000-${String(proximo).padStart(12, '0')}`;
    },
  };
}

export function criarCampoDeTeste({
  cofre = criarCofreDoCampoEmMemoria(),
  perfil = 'admin',
  retiros,
  excecoes,
  pacote = null,
  online = false,
  usuario,
  erroDaDecisao,
}: OpcoesDoAparelhoDeTeste) {
  const enviados: string[] = [];
  const perfilDoCampo =
    usuario === undefined ? perfilDeTeste(perfil, retiros, excecoes) : perfilComUsuario(usuario, perfil);
  const fotos = criarCofreDeFotosEmMemoria();
  const campo = ligarCampoNoAparelho({
    cofre,
    cofreFotos: fotos.cofre,
    servidorDeFotos: criarServidorDeFotosEmMemoria().servidor,
    servidor: {
      lerPacote: () =>
        Promise.resolve(online && pacote !== null ? sucesso(pacote) : falha({ codigo: 'sem_conexao' as const })),
      registrar: (_, lancamentos) => {
        if (!online) return Promise.resolve(falha({ codigo: 'sem_conexao' as const }));
        enviados.push(...lancamentos.map(({ id }) => id));
        const resultados: ResultadoDoEnvio[] = lancamentos.map(({ id }) => ({ id, situacao: 'aceito', erro: null }));
        return Promise.resolve(sucesso(resultados));
      },
      decidir: () => Promise.resolve(falha({ codigo: erroDaDecisao ?? 'sem_conexao' })),
      fichaDaBatida: () => Promise.resolve(falha({ codigo: 'sem_conexao' as const })),
    },
    guarda: {
      lerUltimo: () => Promise.resolve(perfilDoCampo),
      guardar: () => Promise.resolve(),
      esquecer: () => Promise.resolve(),
    },
    perfil: {
      lerPerfil: () => Promise.resolve(online ? sucesso(perfilDoCampo) : falha({ codigo: 'sem_conexao' as const })),
      sair: () => Promise.resolve(),
      registrarAparelho: () => Promise.resolve(sucesso(null)),
    },
    relogio: criarRelogioEmMemoria(AGORA_NO_CAMPO),
    ids: idsEmSequencia(),
    voz: {
      comecar: () => Promise.resolve(true),
      parar: (_, duracaoEmSegundos) =>
        Promise.resolve({ id: 'audio-1', duracaoEmSegundos, gravadoEm: '2026-12-03T12:00:00.000Z' }),
      transcreverPendentes: () => Promise.resolve([]),
      transcrever: () => Promise.resolve({ transcricao: 'Texto de exemplo', campos: {}, exemplo: true }),
    },
    guias: { lerGuias: () => Promise.resolve([]) },
    conexao: { estaOnline: () => online, estaEmWifi: () => online, observar: () => () => undefined },
  });
  return { campo, enviados, fotos };
}

export async function renderizarNoCampo({
  caminho,
  perfil = 'admin',
  retiros,
  excecoes,
  pacote = pacoteDoCampoDeTeste({ versoes: {} }),
  online = false,
  usuario,
  erroDaDecisao,
}: OpcoesDoCampoDeTeste) {
  const cofre = await cofreComPacote(pacote);
  const { campo, enviados, fotos } = criarCampoDeTeste({
    cofre,
    perfil,
    pacote,
    online,
    ...(retiros === undefined ? {} : { retiros }),
    ...(excecoes === undefined ? {} : { excecoes }),
    ...(usuario === undefined ? {} : { usuario }),
    ...(erroDaDecisao === undefined ? {} : { erroDaDecisao }),
  });
  const roteador = createMemoryRouter(rotasDoCampo(), { initialEntries: [caminho] });
  const tela = render(
    <ProvedorDoCampo campo={campo}>
      <RouterProvider router={roteador} />
    </ProvedorDoCampo>,
  );
  return { ...tela, cofre, fotos, roteador, enviados, fazendaId: IDS_DO_CAMPO.fazenda };
}
