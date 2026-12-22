import type { LancamentoDoCampo } from '@central/dominio';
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

function ehAFoto({ id, idsAnteriores = [] }: FotoPendente, procurada: string): boolean {
  return id === procurada || idsAnteriores.includes(procurada);
}

type Corrigido = Pick<LancamentoDoCampo, 'id' | 'corrigeEventoId'>;

function vaiComACorrecao({ eventoId, situacao }: FotoPendente, { id, corrigeEventoId }: Corrigido): boolean {
  return eventoId === id || (eventoId === corrigeEventoId && situacao !== 'enviada');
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
    descartar: (id) => mudar(ler().filter((foto) => foto.id !== id)),
    trocar: async (idAntigo, nova) => {
      if (!ler().some(({ id }) => id === idAntigo)) return false;
      await mudar([...ler().filter(({ id }) => id !== idAntigo), nova]);
      return true;
    },
    completarLocalizacao: (id, localizacao) =>
      mudar(ler().map((foto) => (ehAFoto(foto, id) ? { ...foto, ...localizacao } : foto))),
    observar,
  };
  const acompanhar = (antigo: Corrigido, fotoDoNovo: (foto: FotoPendente) => FotoPendente) => {
    const doAntigo = ler().filter((foto) => vaiComACorrecao(foto, antigo));
    const ficam = ler().filter((foto) => !vaiComACorrecao(foto, antigo) || foto.situacao === 'enviada');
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
