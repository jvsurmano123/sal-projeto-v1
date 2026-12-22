import type { CanalDoRelatorioDaVisita, ChaveDoRelatorio, LeitorDoRelatorioDaVisita } from '@central/aplicacao';
import type { FotoNoRelatorio } from '@central/dominio';
import { criarObservavel, type Observavel } from './observavel.ts';
import { reduzirFoto } from './reducaoDaFoto.ts';

const PREFIXO = 'central.visita.fotos-reduzidas';
const FOTOS_AO_MESMO_TEMPO = 3;

export type FotoNaTela = {
  readonly endereco: string | null;
  readonly situacao: 'abrindo' | 'aberta' | 'falhou';
  readonly recusa?: string;
};
type FotosNaTela = ReadonlyMap<string, FotoNaTela>;
type Foto = Pick<FotoNoRelatorio, 'id' | 'caminho'>;

export type FotosDaVisita = Observavel<FotosNaTela> & {
  readonly abrir: (fotos: ReadonlyArray<Foto>) => Promise<void>;
  readonly preparar: (fotos: ReadonlyArray<Foto>) => Promise<'prontas' | 'faltam'>;
  readonly esquecerEnviadas: () => void;
  readonly fechar: () => void;
};

type Dependencias = {
  readonly chave: ChaveDoRelatorio;
  readonly abrirEnderecos: LeitorDoRelatorioDaVisita['abrirFotosDaVisita'];
  readonly guardar: CanalDoRelatorioDaVisita['guardarFotoDoRelatorio'];
};

function criarMemoriaDasEnviadas(visitaId: string) {
  const chave = `${PREFIXO}:${visitaId}`;
  const ler = (): ReadonlyArray<unknown> => {
    try {
      const lidas: unknown = JSON.parse(window.localStorage.getItem(chave) ?? '[]');
      return Array.isArray(lidas) ? lidas : [];
    } catch {
      return [];
    }
  };
  const enviadas = new Set(ler());
  const escrever = () => {
    try {
      window.localStorage.setItem(chave, JSON.stringify([...enviadas]));
    } catch {
      return;
    }
  };
  return {
    tem: (id: string) => enviadas.has(id),
    marcar: (id: string) => {
      enviadas.add(id);
      escrever();
    },
    esquecer: () => {
      enviadas.clear();
      escrever();
    },
  };
}

async function baixar(endereco: string): Promise<Blob | null> {
  try {
    const resposta = await fetch(endereco);
    return resposta.ok ? await resposta.blob() : null;
  } catch {
    return null;
  }
}

async function emPequenosGrupos<T>(itens: ReadonlyArray<T>, fazer: (item: T) => Promise<void>): Promise<void> {
  for (let inicio = 0; inicio < itens.length; inicio += FOTOS_AO_MESMO_TEMPO) {
    await Promise.all(itens.slice(inicio, inicio + FOTOS_AO_MESMO_TEMPO).map(fazer));
  }
}

function criarArquivos(abrirEnderecos: Dependencias['abrirEnderecos']) {
  const tela = criarObservavel<FotosNaTela>(new Map());
  const arquivos = new Map<string, Blob>();
  const emCurso = new Map<string, Promise<void>>();
  const mostrar = (id: string, foto: FotoNaTela) => {
    tela.mudar(new Map([...tela.ler(), [id, foto]]));
  };
  const abrirUma = async (id: string, endereco: string | undefined) => {
    const arquivo = endereco === undefined ? null : await baixar(endereco);
    if (arquivo === null) {
      mostrar(id, { endereco: null, situacao: 'falhou' });
      return;
    }
    arquivos.set(id, arquivo);
    mostrar(id, { endereco: URL.createObjectURL(arquivo), situacao: 'aberta' });
  };
  const abrirNovas = async (novas: ReadonlyArray<Foto>) => {
    const lidos = await abrirEnderecos(novas.map(({ caminho }) => caminho));
    const enderecos = new Map((lidos.ok ? lidos.valor : []).map(({ caminho, endereco }) => [caminho, endereco]));
    await emPequenosGrupos(novas, ({ id, caminho }) => abrirUma(id, enderecos.get(caminho)));
    for (const { id } of novas) emCurso.delete(id);
  };
  const abrir = async (fotos: ReadonlyArray<Foto>) => {
    const novas = fotos.filter(({ id }) => !arquivos.has(id) && !emCurso.has(id));
    if (novas.length > 0) {
      const abertura = abrirNovas(novas);
      for (const { id } of novas) {
        emCurso.set(id, abertura);
        mostrar(id, { endereco: null, situacao: 'abrindo' });
      }
    }
    await Promise.all(fotos.flatMap(({ id }) => emCurso.get(id) ?? []));
  };
  const recusar = (id: string, recusa: string | null) => {
    const { endereco = null, situacao = 'falhou' } = tela.ler().get(id) ?? {};
    mostrar(id, { endereco, situacao, ...(recusa === null ? {} : { recusa }) });
  };
  return { tela, arquivos, abrir, recusar };
}

export function criarFotosDaVisita({ chave, abrirEnderecos, guardar }: Dependencias): FotosDaVisita {
  const { tela, arquivos, abrir, recusar } = criarArquivos(abrirEnderecos);
  const enviadas = criarMemoriaDasEnviadas(chave.visitaId);
  const fila: { ultima: Promise<unknown> } = { ultima: Promise.resolve() };
  const enviar = async ({ id }: Foto) => {
    const arquivo = arquivos.get(id);
    if (arquivo === undefined || enviadas.tem(id)) return;
    const reduzida = await reduzirFoto(arquivo).catch(() => 'foto_invalida' as const);
    if (reduzida === null || reduzida === 'foto_invalida') {
      recusar(id, reduzida ?? 'foto_grande_demais');
      return;
    }
    const guardada = await guardar({ ...chave, fotoId: id, ...reduzida });
    if (guardada.ok) enviadas.marcar(id);
    recusar(id, !guardada.ok && guardada.erro.codigo === 'recusado' ? guardada.erro.motivo : null);
  };
  const prepararTodas = async (fotos: ReadonlyArray<Foto>) => {
    const pendentes = fotos.filter(({ id }) => !enviadas.tem(id));
    await abrir(pendentes);
    for (const foto of pendentes) await enviar(foto);
    return fotos.every(({ id }) => enviadas.tem(id)) ? 'prontas' : 'faltam';
  };
  return {
    ler: tela.ler,
    observar: tela.observar,
    abrir,
    preparar: (fotos) => {
      const preparo = fila.ultima.then(() => prepararTodas(fotos));
      fila.ultima = preparo;
      return preparo;
    },
    esquecerEnviadas: enviadas.esquecer,
    fechar: () => {
      for (const { endereco } of tela.ler().values()) if (endereco !== null) URL.revokeObjectURL(endereco);
      tela.mudar(new Map());
      arquivos.clear();
    },
  };
}
