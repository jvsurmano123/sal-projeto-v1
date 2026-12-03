import {
  anotarNoHistorico,
  falha,
  paraInstante,
  sucesso,
  type EfeitosDoLancamento,
  type LoteDoCampo,
  type PacoteDoCampo,
  type SituacaoDoEvento,
} from '@central/dominio';
import type {
  CofreDoCampo,
  GravacaoDoLancamento,
  ItemDaFila,
  LancamentoGravado,
  MarcacaoDoItem,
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

export function criarLancamentosEmMemoria(inicial: PacoteDoCampo) {
  let pacote = inicial;
  const gravados = new Map<string, GravacaoDoLancamento & { readonly situacao: SituacaoDoEvento }>();
  const versoes = new Map<string, Versao>();
  let recusasPorCorrida = 0;

  const aplicar = ({ lancamento, aparelhoId, agregados, efeitos }: GravacaoDoLancamento, autorId: string) => {
    pacote = anotarNoHistorico(efeitos === null ? pacote : comEfeitos(pacote, efeitos), lancamento, {
      autorId,
      situacao: 'aceito',
    });
    for (const agregado of agregados) {
      versoes.set(agregado, { versao: (versoes.get(agregado)?.versao ?? 0) + 1, aparelhoId });
    }
    pacote = {
      ...pacote,
      sequencia: pacote.sequencia + 1,
      versoes: Object.fromEntries([...versoes].map(([agregado, { versao }]) => [agregado, versao])),
    };
  };

  const ehConflito = ({ lancamento, agregados, aparelhoId }: GravacaoDoLancamento) =>
    agregados.some((agregado) => {
      const atual = versoes.get(agregado);
      const conhecida = lancamento.versoesConhecidas[agregado] ?? 0;
      return atual !== undefined && atual.versao > conhecida && atual.aparelhoId !== aparelhoId;
    });

  const repositorio: RepositorioDosLancamentos = {
    lerPacote: (fazendaId) => Promise.resolve(sucesso(fazendaId === pacote.fazendaId ? pacote : null)),
    gravar: (gravacao) => {
      const existente = gravados.get(gravacao.lancamento.id);
      if (existente !== undefined) {
        const igual = JSON.stringify(existente.lancamento.payload) === JSON.stringify(gravacao.lancamento.payload);
        const repetido: LancamentoGravado = { situacao: existente.situacao, repeticao: 'ja_gravado' };
        return Promise.resolve(igual ? sucesso(repetido) : falha({ codigo: 'chave_reutilizada' as const }));
      }
      if (recusasPorCorrida > 0) {
        recusasPorCorrida -= 1;
        return Promise.resolve(sucesso('refazer' as const));
      }
      const situacao = ehConflito(gravacao) ? 'em_revisao' : gravacao.decisao;
      gravados.set(gravacao.lancamento.id, { ...gravacao, situacao });
      if (situacao === 'aceito') aplicar(gravacao, gravacao.autorId);
      return Promise.resolve(sucesso<LancamentoGravado>({ situacao, repeticao: 'primeira_vez' }));
    },
    lerParaDecidir: (_, eventoId) => {
      const gravado = gravados.get(eventoId);
      return Promise.resolve(
        sucesso(
          gravado === undefined
            ? null
            : { lancamento: gravado.lancamento, autorId: gravado.autorId, situacao: gravado.situacao },
        ),
      );
    },
    decidir: ({ eventoId, decisao, efeitos, agregados }) => {
      const gravado = gravados.get(eventoId);
      if (gravado === undefined) return Promise.resolve(falha({ codigo: 'falha_no_servidor' as const }));
      const situacao: SituacaoDoEvento = decisao === 'aprovado' ? 'aceito' : 'rejeitado';
      gravados.set(eventoId, { ...gravado, situacao });
      if (situacao === 'aceito') aplicar({ ...gravado, efeitos, agregados }, gravado.autorId);
      return Promise.resolve(sucesso(situacao));
    },
  };

  return {
    ...repositorio,
    pacoteAtual: () => pacote,
    gravados: () => [...gravados.values()],
    recusarPorCorrida: (vezes: number) => {
      recusasPorCorrida = vezes;
    },
  };
}

export function criarCofreDoCampoEmMemoria(): CofreDoCampo {
  const pacotes = new Map<string, PacoteDoCampo>();
  let fila: ReadonlyArray<ItemDaFila> = [];
  const ouvintes = new Set<() => void>();
  const avisar = () => {
    for (const ouvinte of ouvintes) ouvinte();
    return Promise.resolve();
  };
  const marcado = (item: ItemDaFila, marcacoes: ReadonlyArray<MarcacaoDoItem>): ItemDaFila => {
    const marcacao = marcacoes.find(({ id }) => id === item.lancamento.id);
    if (marcacao === undefined) return item;
    return { ...item, situacao: marcacao.situacao, erro: marcacao.erro, enviadoEm: marcacao.enviadoEm };
  };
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
      fila = fila.map((item) => marcado(item, marcacoes));
      return avisar();
    },
    observar: (aoMudar) => {
      ouvintes.add(aoMudar);
      return () => {
        ouvintes.delete(aoMudar);
      };
    },
  };
}

export const AGORA_NO_CAMPO = paraInstante(Date.parse('2026-12-03T14:00:00.000Z'));
