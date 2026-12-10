import { sucesso, type ExcecoesDoUsuario, type PerfilDaFazenda, type UsuarioParaAutorizar } from '@central/dominio';
import { IDS_DO_CAMPO, usuarioDoCampo } from '@central/dominio/testes';
import type { AutoresDoCampo, ParDoAparelho, RegistroDoAparelho } from '../campo/index.ts';
import { AGORA_NO_CAMPO } from './lancamentosEmMemoria.ts';

export type AutorEmMemoria = {
  readonly perfil: PerfilDaFazenda;
  readonly ativo?: boolean;
  readonly excecoes?: ExcecoesDoUsuario;
  readonly fazendaId?: string;
  readonly vinculosInativos?: ReadonlyArray<string>;
  readonly desativadoEm?: string;
};

export type ParEmMemoria = ParDoAparelho & {
  readonly registradoEm: string;
  readonly segredoHash: string;
};

function usuarioDoAutorEmMemoria(usuarioId: string, autor: AutorEmMemoria): UsuarioParaAutorizar {
  const usuario = usuarioDoCampo(autor.perfil, [IDS_DO_CAMPO.retiroNorte], autor.excecoes);
  const base =
    autor.fazendaId === undefined
      ? { ...usuario, id: usuarioId }
      : {
          ...usuario,
          id: usuarioId,
          vinculos: usuario.vinculos.map((vinculo) => ({
            ...vinculo,
            fazendaId: autor.fazendaId ?? vinculo.fazendaId,
          })),
        };
  if (autor.vinculosInativos === undefined) return base;
  return {
    ...base,
    vinculosInativos: autor.vinculosInativos,
    ...(autor.desativadoEm === undefined
      ? {}
      : {
          vinculosInativosEm: Object.fromEntries(
            autor.vinculosInativos.map((fazendaId) => [fazendaId, autor.desativadoEm ?? '']),
          ),
        }),
  };
}

function parDoRegistro(registro: ReadonlyArray<ParEmMemoria>, par: ParDoAparelho): ParEmMemoria | undefined {
  return registro.find(
    ({ aparelhoId, usuarioId, fazendaId }) =>
      aparelhoId === par.aparelhoId && usuarioId === par.usuarioId && fazendaId === par.fazendaId,
  );
}

function registrarPar(
  registro: ParEmMemoria[],
  autores: Readonly<Record<string, AutorEmMemoria>>,
  { aparelhoId, usuarioId, segredoHash }: RegistroDoAparelho,
): number {
  if (autores[usuarioId] === undefined) return 0;
  const fazendaId = IDS_DO_CAMPO.fazenda;
  if (parDoRegistro(registro, { aparelhoId, usuarioId, fazendaId }) !== undefined) return 0;
  registro.push({
    aparelhoId,
    usuarioId,
    fazendaId,
    registradoEm: new Date(AGORA_NO_CAMPO).toISOString(),
    segredoHash,
  });
  return 1;
}

export function criarAutoresDoCampoEmMemoria(
  autores: Readonly<Record<string, AutorEmMemoria>>,
  pares: ReadonlyArray<ParEmMemoria> = [],
): AutoresDoCampo {
  const registro = [...pares];
  return {
    lerAutor: (usuarioId) => {
      const autor = autores[usuarioId];
      if (autor === undefined) return Promise.resolve(sucesso(null));
      const usuario = usuarioDoAutorEmMemoria(usuarioId, autor);
      return Promise.resolve(
        sucesso({
          usuario,
          ativo: autor.ativo ?? true,
          vinculosInativos: autor.vinculosInativos ?? [],
          ...(usuario.vinculosInativosEm === undefined ? {} : { vinculosInativosEm: usuario.vinculosInativosEm }),
        }),
      );
    },
    lerParDoAparelho: (par) => {
      const achado = parDoRegistro(registro, par);
      return Promise.resolve(
        sucesso(achado === undefined ? null : { registradoEm: achado.registradoEm, segredoHash: achado.segredoHash }),
      );
    },
    registrarAparelho: (registroDoAparelho) => {
      return Promise.resolve(sucesso(registrarPar(registro, autores, registroDoAparelho)));
    },
  };
}
