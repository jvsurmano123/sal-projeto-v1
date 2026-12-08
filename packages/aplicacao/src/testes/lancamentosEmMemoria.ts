import {
  anotarNoHistorico,
  falha,
  paraInstante,
  sucesso,
  type EfeitosDoLancamento,
  type ExcecoesDoUsuario,
  type LoteDoCampo,
  type PacoteDoCampo,
  type PerfilDaFazenda,
  type SituacaoDoEvento,
} from '@central/dominio';
import { IDS_DO_CAMPO, usuarioDoCampo } from '@central/dominio/testes';
import type {
  AutoresDoCampo,
  CofreDoCampo,
  CorrecaoDoItem,
  GravacaoDoLancamento,
  ItemDaFila,
  LancamentoGravado,
  MarcacaoDoItem,
  ParDoAparelho,
  RepositorioDosLancamentos,
} from '../campo/index.ts';

function trocarPeloId<T extends { readonly id: string }>(
  atuais: ReadonlyArray<T>,
  mudados: ReadonlyArray<Partial<T> & { readonly id: string }>,
): ReadonlyArray<T> {
  return atuais.map((atual) => ({ ...atual, ...mudados.find(({ id }) => id === atual.id) }));
}

function loteComEfeitos(lote: LoteDoCampo, efeitos: EfeitosDoLancamento): LoteDoCampo {
  const daqui = efeitos.composicoes.filter(({ loteId }) => loteId === lote.id);
  const novas = daqui.filter(({ id }) => !lote.composicao.some((linha) => linha.id === id));
  return { ...lote, composicao: [...trocarPeloId(lote.composicao, daqui), ...novas] };
}

function comEfeitos(pacote: PacoteDoCampo, efeitos: EfeitosDoLancamento): PacoteDoCampo {
  const novos = efeitos.lotes.filter(({ id }) => !pacote.lotes.some((lote) => lote.id === id));
  const lotes = [
    ...trocarPeloId(pacote.lotes, efeitos.lotes),
    ...novos.map((lote) => ({ ...lote, codigo: null, composicao: [] })),
  ];
  return {
    ...pacote,
    lotes: lotes.map((lote) => loteComEfeitos(lote, efeitos)),
    insumos: trocarPeloId(pacote.insumos, efeitos.insumos),
    suplementos: trocarPeloId(pacote.suplementos, efeitos.suplementos),
    camadas: trocarPeloId(pacote.camadas, efeitos.camadas),
  };
}

type Versao = { readonly versao: number; readonly aparelhoId: string };

type Gravado = GravacaoDoLancamento & { readonly situacao: SituacaoDoEvento };

function criarServidorEmMemoria(inicial: PacoteDoCampo) {
  const estado = {
    pacote: inicial,
    gravados: new Map<string, Gravado>(),
    versoes: new Map<string, Versao>(),
    recusasPorCorrida: 0,
  };
  const aplicar = ({ lancamento, aparelhoId, agregados, efeitos }: GravacaoDoLancamento, autorId: string) => {
    const base = efeitos === null ? estado.pacote : comEfeitos(estado.pacote, efeitos);
    const anotado = anotarNoHistorico(base, lancamento, { autorId, situacao: 'aceito' });
    for (const agregado of agregados) {
      estado.versoes.set(agregado, { versao: (estado.versoes.get(agregado)?.versao ?? 0) + 1, aparelhoId });
    }
    const versoes = Object.fromEntries([...estado.versoes].map(([agregado, { versao }]) => [agregado, versao]));
    estado.pacote = { ...anotado, sequencia: anotado.sequencia + 1, versoes };
  };
  const ehConflito = ({ lancamento, agregados, aparelhoId }: GravacaoDoLancamento) =>
    agregados.some((agregado) => {
      const atual = estado.versoes.get(agregado);
      const conhecida = lancamento.versoesConhecidas[agregado] ?? 0;
      return atual !== undefined && atual.versao > conhecida && atual.aparelhoId !== aparelhoId;
    });
  const consumirRecusa = () => {
    if (estado.recusasPorCorrida === 0) return false;
    estado.recusasPorCorrida -= 1;
    return true;
  };
  return { estado, aplicar, ehConflito, consumirRecusa };
}

type ServidorEmMemoria = ReturnType<typeof criarServidorEmMemoria>;

function gravarEmMemoria({
  estado,
  aplicar,
  ehConflito,
  consumirRecusa,
}: ServidorEmMemoria): RepositorioDosLancamentos['gravar'] {
  return (gravacao) => {
    const existente = estado.gravados.get(gravacao.lancamento.id);
    if (existente !== undefined) {
      const igual = JSON.stringify(existente.lancamento.payload) === JSON.stringify(gravacao.lancamento.payload);
      const repetido: LancamentoGravado = { situacao: existente.situacao, repeticao: 'ja_gravado' };
      return Promise.resolve(igual ? sucesso(repetido) : falha({ codigo: 'chave_reutilizada' as const }));
    }
    if (consumirRecusa()) return Promise.resolve(sucesso('refazer' as const));
    const situacao = ehConflito(gravacao) ? 'em_revisao' : gravacao.decisao;
    estado.gravados.set(gravacao.lancamento.id, { ...gravacao, situacao });
    if (situacao === 'aceito') aplicar(gravacao, gravacao.autorId);
    return Promise.resolve(sucesso<LancamentoGravado>({ situacao, repeticao: 'primeira_vez' }));
  };
}

function decidirEmMemoria({ estado, aplicar }: ServidorEmMemoria): RepositorioDosLancamentos['decidir'] {
  return ({ eventoId, decisao, efeitos, agregados }) => {
    const gravado = estado.gravados.get(eventoId);
    if (gravado === undefined) return Promise.resolve(falha({ codigo: 'falha_no_servidor' as const }));
    const situacao: SituacaoDoEvento = decisao === 'aprovado' ? 'aceito' : 'rejeitado';
    estado.gravados.set(eventoId, { ...gravado, situacao });
    if (situacao === 'aceito') aplicar({ ...gravado, efeitos, agregados }, gravado.autorId);
    return Promise.resolve(sucesso(situacao));
  };
}

export function criarLancamentosEmMemoria(inicial: PacoteDoCampo) {
  const servidor = criarServidorEmMemoria(inicial);
  const { estado } = servidor;
  let leiturasDoPacote = 0;
  const repositorio: RepositorioDosLancamentos = {
    lerPacote: (fazendaId) => {
      leiturasDoPacote += 1;
      return Promise.resolve(sucesso(fazendaId === estado.pacote.fazendaId ? estado.pacote : null));
    },
    gravar: gravarEmMemoria(servidor),
    lerParaDecidir: (_, eventoId) => {
      const gravado = estado.gravados.get(eventoId);
      const lido =
        gravado === undefined
          ? null
          : { lancamento: gravado.lancamento, autorId: gravado.autorId, situacao: gravado.situacao };
      return Promise.resolve(sucesso(lido));
    },
    decidir: decidirEmMemoria(servidor),
  };
  return {
    ...repositorio,
    pacoteAtual: () => estado.pacote,
    gravados: () => [...estado.gravados.values()],
    leiturasDoPacote: () => leiturasDoPacote,
    recusarPorCorrida: (vezes: number) => {
      estado.recusasPorCorrida = vezes;
    },
  };
}

export type AutorEmMemoria = {
  readonly perfil: PerfilDaFazenda;
  readonly ativo?: boolean;
  readonly excecoes?: ExcecoesDoUsuario;
};

export type ParEmMemoria = ParDoAparelho & { readonly registradoEm: string };

export function criarAutoresDoCampoEmMemoria(
  autores: Readonly<Record<string, AutorEmMemoria>>,
  pares: ReadonlyArray<ParEmMemoria> = [],
): AutoresDoCampo {
  const registro = [...pares];
  return {
    lerAutor: (usuarioId) => {
      const autor = autores[usuarioId];
      if (autor === undefined) return Promise.resolve(sucesso(null));
      return Promise.resolve(
        sucesso({
          usuario: { ...usuarioDoCampo(autor.perfil, [IDS_DO_CAMPO.retiroNorte], autor.excecoes), id: usuarioId },
          ativo: autor.ativo ?? true,
        }),
      );
    },
    lerParDoAparelho: (par) => {
      const achado = registro.find(
        ({ aparelhoId, usuarioId, fazendaId }) =>
          aparelhoId === par.aparelhoId && usuarioId === par.usuarioId && fazendaId === par.fazendaId,
      );
      return Promise.resolve(sucesso(achado === undefined ? null : { registradoEm: achado.registradoEm }));
    },
    registrarAparelho: ({ aparelhoId, usuarioId }) => {
      if (autores[usuarioId] === undefined) return Promise.resolve(sucesso(0));
      const existe = registro.some(
        (par) => par.aparelhoId === aparelhoId && par.usuarioId === usuarioId && par.fazendaId === IDS_DO_CAMPO.fazenda,
      );
      if (existe) return Promise.resolve(sucesso(0));
      registro.push({
        aparelhoId,
        usuarioId,
        fazendaId: IDS_DO_CAMPO.fazenda,
        registradoEm: new Date(AGORA_NO_CAMPO).toISOString(),
      });
      return Promise.resolve(sucesso(1));
    },
  };
}

function marcarItem(item: ItemDaFila, marcacoes: ReadonlyArray<MarcacaoDoItem>): ItemDaFila {
  const marcacao = marcacoes.find(({ id }) => id === item.lancamento.id);
  if (marcacao === undefined) return item;
  return { ...item, situacao: marcacao.situacao, erro: marcacao.erro, enviadoEm: marcacao.enviadoEm };
}

function criarOuvintes() {
  const ouvintes = new Set<() => void>();
  return {
    avisar: () => {
      for (const ouvinte of ouvintes) ouvinte();
      return Promise.resolve();
    },
    observar: (aoMudar: () => void) => {
      ouvintes.add(aoMudar);
      return () => {
        ouvintes.delete(aoMudar);
      };
    },
  };
}

function reabrirItem(item: ItemDaFila, id: string, correcao?: CorrecaoDoItem): ItemDaFila {
  return item.lancamento.id === id
    ? { ...item, ...correcao, situacao: 'aguardando_envio', erro: null, enviadoEm: null }
    : item;
}

export function criarCofreDoCampoEmMemoria(): CofreDoCampo {
  const pacotes = new Map<string, PacoteDoCampo>();
  let fila: ReadonlyArray<ItemDaFila> = [];
  const { avisar, observar } = criarOuvintes();
  return {
    lerPacote: (fazendaId) => Promise.resolve(pacotes.get(fazendaId) ?? null),
    guardarPacote: (pacote) => {
      pacotes.set(pacote.fazendaId, pacote);
      return avisar();
    },
    lerFila: (fazendaId) => Promise.resolve(fila.filter((item) => item.fazendaId === fazendaId)),
    enfileirar: (item) => {
      fila = [...fila, { ...item, ordem: fila.length + 1 }];
      return avisar();
    },
    marcar: (marcacoes) => {
      fila = fila.map((item) => marcarItem(item, marcacoes));
      return avisar();
    },
    descartar: (id) => {
      fila = fila.filter(({ lancamento }) => lancamento.id !== id);
      return avisar();
    },
    reabrir: (id, correcao) => {
      fila = fila.map((item) => reabrirItem(item, id, correcao));
      return avisar();
    },
    observar,
  };
}

export const AGORA_NO_CAMPO = paraInstante(Date.parse('2026-12-03T14:00:00.000Z'));
