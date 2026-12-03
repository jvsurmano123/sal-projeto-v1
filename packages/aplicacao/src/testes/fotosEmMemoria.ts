import type { CofreDeFotos, EnvioDeFoto, FotoPendente, ServidorDeFotos } from '../campo/aparelho/fotosDoCampo.ts';

export function criarCofreDeFotosEmMemoria() {
  let fotos: ReadonlyArray<FotoPendente> = [];
  let observadores: ReadonlyArray<() => void> = [];
  const avisar = () => {
    for (const observador of observadores) observador();
  };
  const cofre: CofreDeFotos = {
    guardar: (foto) => {
      fotos = [...fotos, foto];
      avisar();
      return Promise.resolve();
    },
    lerDoEvento: (fazendaId, eventoId) =>
      Promise.resolve(fotos.filter((foto) => foto.fazendaId === fazendaId && foto.eventoId === eventoId)),
    lerPendentes: (fazendaId) =>
      Promise.resolve(fotos.filter((foto) => foto.fazendaId === fazendaId && foto.situacao !== 'enviada')),
    marcar: (id, situacao, erro) => {
      fotos = fotos.map((foto) => (foto.id === id ? { ...foto, situacao, erro } : foto));
      avisar();
      return Promise.resolve();
    },
    observar: (aoMudar) => {
      observadores = [...observadores, aoMudar];
      return () => {
        observadores = observadores.filter((observador) => observador !== aoMudar);
      };
    },
  };
  return { cofre, fotos: () => fotos };
}

export function criarServidorDeFotosEmMemoria() {
  const recebidas: EnvioDeFoto[] = [];
  let semConexao = false;
  const servidor: ServidorDeFotos = {
    guardarFoto: (foto) => {
      if (semConexao) return Promise.resolve({ ok: false, erro: { codigo: 'sem_conexao' } });
      recebidas.push(foto);
      return Promise.resolve({ ok: true, valor: null });
    },
  };
  return {
    servidor,
    recebidas: () => recebidas,
    derrubarRede: () => {
      semConexao = true;
    },
    religarRede: () => {
      semConexao = false;
    },
  };
}
