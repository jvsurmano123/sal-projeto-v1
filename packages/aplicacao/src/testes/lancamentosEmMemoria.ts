import {
  anotarNoHistorico,
  falha,
  paraInstante,
  sucesso,
  type Instante,
  type EfeitosDoLancamento,
  type LoteDoCampo,
  type PacoteDoCampo,
  type SituacaoDoEvento,
} from '@central/dominio';
import type {
  CofreDoCampo,
  CorrecaoDoItem,
  GravacaoDoLancamento,
  ItemDaFila,
  LancamentoGravado,
  MarcacaoDoItem,
  RepositorioDosLancamentos,
} from '../campo/index.ts';
import { comDecisao } from './decisaoEmMemoria.ts';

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

type Lancamento = GravacaoDoLancamento['lancamento'];

type Gravado = GravacaoDoLancamento & { readonly situacao: SituacaoDoEvento; readonly gravadoEm: string };

export type AjusteEmMemoria = {
  readonly eventoId: string;
  readonly decisorId: string;
  readonly motivo: string | null;
  readonly payloadAjustado: unknown;
  readonly correcaoId: string | undefined;
};

type EstadoEmMemoria = {
  pacote: PacoteDoCampo;
  gravados: Map<string, Gravado>;
  ajustes: AjusteEmMemoria[];

  versoes: Map<string, Versao>;
  recusasPorCorrida: number;
  agora: Instante;
};

function ehConflitoDeVersao(
  estado: EstadoEmMemoria,
  { lancamento, agregados, aparelhoId }: GravacaoDoLancamento,
): boolean {
  return agregados.some((agregado) => {
    const atual = estado.versoes.get(agregado);
    const conhecida = lancamento.versoesConhecidas[agregado] ?? 0;
    return atual !== undefined && atual.versao > conhecida && atual.aparelhoId !== aparelhoId;
  });
}

function criarServidorEmMemoria(inicial: PacoteDoCampo, agora: Instante) {
  const estado: EstadoEmMemoria = {
    pacote: inicial,
    gravados: new Map<string, Gravado>(),
    ajustes: [],
    versoes: new Map<string, Versao>(),

    recusasPorCorrida: 0,
    agora,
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
  const consumirRecusa = () => {
    if (estado.recusasPorCorrida === 0) return false;
    estado.recusasPorCorrida -= 1;
    return true;
  };
  const anotar = (lancamento: Lancamento, autorId: string, situacao: SituacaoDoEvento) => {
    estado.pacote = anotarNoHistorico(estado.pacote, lancamento, { autorId, situacao });
  };
  return { estado, aplicar, consumirRecusa, anotarPendente: anotar };
}

type ServidorEmMemoria = ReturnType<typeof criarServidorEmMemoria>;

function gravarEmMemoria({
  estado,
  aplicar,
  consumirRecusa,
  anotarPendente,
}: ServidorEmMemoria): RepositorioDosLancamentos['gravar'] {
  return (gravacao) => {
    const existente = estado.gravados.get(gravacao.lancamento.id);
    if (existente !== undefined) {
      const igual = JSON.stringify(existente.lancamento.payload) === JSON.stringify(gravacao.lancamento.payload);
      const repetido: LancamentoGravado = { situacao: existente.situacao, repeticao: 'ja_gravado' };
      return Promise.resolve(igual ? sucesso(repetido) : falha({ codigo: 'chave_reutilizada' as const }));
    }
    if (consumirRecusa()) return Promise.resolve(sucesso('refazer' as const));
    const situacao = ehConflitoDeVersao(estado, gravacao) ? 'em_revisao' : gravacao.decisao;
    estado.gravados.set(gravacao.lancamento.id, {
      ...gravacao,
      situacao,
      gravadoEm: new Date(estado.agora).toISOString(),
    });
    if (situacao === 'aceito') aplicar(gravacao, gravacao.autorId);
    else anotarPendente(gravacao.lancamento, gravacao.autorId, situacao);
    return Promise.resolve(sucesso<LancamentoGravado>({ situacao, repeticao: 'primeira_vez' }));
  };
}

function decidirEmMemoria({ estado, aplicar }: ServidorEmMemoria): RepositorioDosLancamentos['decidir'] {
  return ({ eventoId, decisao, efeitos, agregados, decisorId, motivo, payloadAjustado, correcaoId }) => {
    const gravado = estado.gravados.get(eventoId);
    if (gravado === undefined) return Promise.resolve(falha({ codigo: 'falha_no_servidor' as const }));
    const situacao: SituacaoDoEvento = decisao === 'rejeitado' ? 'rejeitado' : 'aceito';
    if (decisao === 'ajustado') estado.ajustes.push({ eventoId, decisorId, motivo, payloadAjustado, correcaoId });

    estado.gravados.set(eventoId, { ...gravado, situacao });
    Object.assign(estado, {
      pacote: comDecisao(estado.pacote, eventoId, { situacao, motivo: decisao === 'rejeitado' ? motivo : null }),
    });
    if (situacao === 'aceito') aplicar({ ...gravado, efeitos, agregados }, gravado.autorId);
    return Promise.resolve(sucesso(situacao));
  };
}

type NegativaEmMemoria = Parameters<RepositorioDosLancamentos['registrarNegativa']>[0];

function lerParaDecidirEmMemoria(estado: EstadoEmMemoria, eventoId: string) {
  const gravado = estado.gravados.get(eventoId);
  return gravado === undefined
    ? null
    : {
        lancamento: gravado.lancamento,
        autorId: gravado.autorId,
        situacao: gravado.situacao,
        gravadoEm: gravado.gravadoEm,
      };
}

function montarRepositorio(inicial: PacoteDoCampo, agora: Instante) {
  const servidor = criarServidorEmMemoria(inicial, agora);
  const { estado } = servidor;
  let leiturasDoPacote = 0;
  const negativas: NegativaEmMemoria[] = [];
  const repositorio: RepositorioDosLancamentos = {
    lerPacote: (fazendaId) => {
      leiturasDoPacote += 1;
      return Promise.resolve(sucesso(fazendaId === estado.pacote.fazendaId ? estado.pacote : null));
    },
    gravar: gravarEmMemoria(servidor),
    lerParaDecidir: (_, eventoId) => Promise.resolve(sucesso(lerParaDecidirEmMemoria(estado, eventoId))),
    decidir: decidirEmMemoria(servidor),
    registrarNegativa: (negativa) => {
      negativas.push(negativa);
      return Promise.resolve(sucesso(null));
    },
  };
  return { estado, repositorio, negativas, leituras: () => leiturasDoPacote };
}

export function criarLancamentosEmMemoria(inicial: PacoteDoCampo, opcoes: { readonly agora?: Instante } = {}) {
  const { estado, repositorio, negativas, leituras } = montarRepositorio(inicial, opcoes.agora ?? AGORA_NO_CAMPO);
  return {
    ...repositorio,
    pacoteAtual: () => estado.pacote,
    gravados: () => [...estado.gravados.values()],
    ajustes: () => [...estado.ajustes],

    leiturasDoPacote: leituras,
    negativas: () => [...negativas],
    recusarPorCorrida: (vezes: number) => {
      estado.recusasPorCorrida = vezes;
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
  const mudar = (nova: ReadonlyArray<ItemDaFila>) => {
    fila = nova;
    return avisar();
  };
  return {
    lerPacote: (fazendaId) => Promise.resolve(pacotes.get(fazendaId) ?? null),
    guardarPacote: (pacote) => {
      pacotes.set(pacote.fazendaId, pacote);
      return avisar();
    },
    lerFila: (fazendaId) => Promise.resolve(fila.filter((item) => item.fazendaId === fazendaId)),
    enfileirar: (item) => mudar([...fila, { ...item, ordem: fila.length + 1 }]),
    marcar: (marcacoes) => mudar(fila.map((item) => marcarItem(item, marcacoes))),
    descartar: (id) => mudar(fila.filter(({ lancamento }) => lancamento.id !== id)),
    reabrir: (id, correcao) => mudar(fila.map((item) => reabrirItem(item, id, correcao))),
    substituir: (idAntigo, novo) =>
      mudar([...fila.filter(({ lancamento }) => lancamento.id !== idAntigo), { ...novo, ordem: fila.length + 1 }]),
    observar,
  };
}

export const AGORA_NO_CAMPO = paraInstante(Date.parse('2026-12-03T14:00:00.000Z'));
