import type { CofreDeFotos, EnvioDeFoto, FotoPendente, ServidorDeFotos } from '../campo/aparelho/fotosDoCampo.ts';

export type FotosEmMemoria = ReturnType<typeof criarCofreDeFotosEmMemoria>;

function criarEstadoDasFotos() {
  let fotos: ReadonlyArray<FotoPendente> = [];
  const observadores = new Set<() => void>();
  return {
    ler: () => fotos,
    mudar: (novas: ReadonlyArray<FotoPendente>) => {
      fotos = novas;
      for (const observador of observadores) observador();
      return Promise.resolve();
    },
    observar: (aoMudar: () => void) => {
      observadores.add(aoMudar);
      return () => {
        observadores.delete(aoMudar);
      };
    },
  };
}

export function criarCofreDeFotosEmMemoria() {
  const { ler, mudar, observar } = criarEstadoDasFotos();
  const alterar = (id: string, mudanca: Partial<FotoPendente>) =>
    mudar(ler().map((foto) => (foto.id === id ? { ...foto, ...mudanca } : foto)));
  const cofre: CofreDeFotos = {
    guardar: (foto) => mudar([...ler(), foto]),
    lerDoEvento: (fazendaId, eventoId) =>
      Promise.resolve(ler().filter((foto) => foto.fazendaId === fazendaId && foto.eventoId === eventoId)),
    lerPendentes: (fazendaId) =>
      Promise.resolve(ler().filter((foto) => foto.fazendaId === fazendaId && foto.situacao !== 'enviada')),
    marcar: (id, situacao, erro) => alterar(id, { situacao, erro }),
    trocar: (idAntigo, nova) => mudar([...ler().filter(({ id }) => id !== idAntigo), nova]),
    completarLocalizacao: alterar,
    observar,
  };
  const acompanhar = (eventoId: string, fotoDoNovo: (foto: FotoPendente) => FotoPendente) => {
    const doAntigo = ler().filter((foto) => foto.eventoId === eventoId);
    const ficam = ler().filter((foto) => foto.eventoId !== eventoId || foto.situacao === 'enviada');
    void mudar([...ficam, ...doAntigo.map(fotoDoNovo)]);
  };
  return { cofre, acompanhar, fotos: ler };
}

export function criarServidorDeFotosEmMemoria() {
  const recebidas: EnvioDeFoto[] = [];
  let semConexao = false;
  const erros = new Map<string, string>();
  const servidor: ServidorDeFotos = {
    guardarFoto: (foto) => {
      if (semConexao) return Promise.resolve({ ok: false, erro: { codigo: 'sem_conexao' } });
      const codigo = erros.get(foto.id);
      if (codigo !== undefined) return Promise.resolve({ ok: false, erro: { codigo } });
      recebidas.push(foto);
      return Promise.resolve({ ok: true, valor: null });
    },
  };
  return {
    servidor,
    recebidas: () => recebidas,
    recusar: (id: string, codigo: string) => {
      erros.set(id, codigo);
    },
    derrubarRede: () => {
      semConexao = true;
    },
    religarRede: () => {
      semConexao = false;
    },
  };
}
