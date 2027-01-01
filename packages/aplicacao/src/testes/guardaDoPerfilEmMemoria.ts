import type { GuardaDoPerfil, PerfilDoCampo } from '../campo/index.ts';

export function criarGuardaDoPerfilEmMemoria(inicial: PerfilDoCampo | null): GuardaDoPerfil {
  let perfil = inicial;
  const observadores = new Set<() => void>();
  const mudar = (novo: PerfilDoCampo | null) => {
    perfil = novo;
    for (const observador of observadores) observador();
    return Promise.resolve();
  };
  return {
    lerUltimo: () => Promise.resolve(perfil),
    guardar: (novo) => {
      const registroDoAparelho = perfil?.usuarioId === novo.usuarioId ? perfil.registroDoAparelho : undefined;
      return mudar({ ...novo, ...(registroDoAparelho === undefined ? {} : { registroDoAparelho }) });
    },
    esquecer: () => mudar(null),
    marcarRegistro: (usuarioId, registroDoAparelho) =>
      perfil?.usuarioId === usuarioId ? mudar({ ...perfil, registroDoAparelho }) : Promise.resolve(),
    observar: (aoMudar) => {
      observadores.add(aoMudar);
      return () => {
        observadores.delete(aoMudar);
      };
    },
  };
}
