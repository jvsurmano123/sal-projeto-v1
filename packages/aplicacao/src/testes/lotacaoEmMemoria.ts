import { falha, sucesso, type AjusteLocalDaFazenda, type Resultado } from '@central/dominio';
import {
  REVISAO_DE_DOCUMENTO_NOVO,
  type DocumentoComRevisao,
  type GravacaoDoDocumento,
  type RascunhoDesatualizado,
  type RepositorioDeDocumentos,
  type RepositorioDeDocumentosDoAno,
} from '../documento-versionado/portas.ts';
import type {
  LeitorDePadroes,
  LeitorDePastagem,
  PadroesVigentes,
  ParametrosDoPastoNaFazenda,
  PastoDaFazenda,
  VedacaoNaLotacao,
} from '../pastagem/portas.ts';
import type { LeitorDeRebanho, LoteAtivo } from '../rebanho/portas.ts';

export type PastagemEmMemoria = {
  readonly pastos: ReadonlyArray<PastoDaFazenda>;
  readonly parametros: ReadonlyArray<ParametrosDoPastoNaFazenda>;
  readonly vedacoes: ReadonlyArray<VedacaoNaLotacao>;
};

export function criarLeitorDePastagemEmMemoria(
  porFazenda: Readonly<Record<string, PastagemEmMemoria>>,
): LeitorDePastagem {
  return {
    lerPastos: (fazendaId) => Promise.resolve(sucesso(porFazenda[fazendaId]?.pastos ?? [])),
    lerParametrosDosPastos: (fazendaId) => Promise.resolve(sucesso(porFazenda[fazendaId]?.parametros ?? [])),
    lerVedacoes: (fazendaId) => Promise.resolve(sucesso(porFazenda[fazendaId]?.vedacoes ?? [])),
  };
}

export function criarLeitorDePadroesEmMemoria(
  padroes: PadroesVigentes,
  ajustesPorFazenda: Readonly<Record<string, AjusteLocalDaFazenda>>,
): LeitorDePadroes {
  return {
    lerPadroesVigentes: () => Promise.resolve(sucesso(padroes)),
    lerAjusteDaFazenda: (fazendaId) => Promise.resolve(sucesso(ajustesPorFazenda[fazendaId])),
  };
}

export function criarLeitorDeRebanhoEmMemoria(
  lotesPorFazenda: Readonly<Record<string, ReadonlyArray<LoteAtivo>>>,
): LeitorDeRebanho {
  return { lerLotesAtivos: (fazendaId) => Promise.resolve(sucesso(lotesPorFazenda[fazendaId] ?? [])) };
}

export type DocumentoGuardado<C> = { readonly fazendaId: string; readonly documento: DocumentoComRevisao<C> };

export type RepositorioDeDocumentosEmMemoria<C> = RepositorioDeDocumentos<C> & {
  readonly guardados: ReadonlyArray<DocumentoGuardado<C>>;
  readonly revisao: (fazendaId: string) => number;
};

function gravarNaRevisao<C>(
  atual: DocumentoComRevisao<C> | undefined,
  { documento, revisaoEsperada }: GravacaoDoDocumento<C>,
): Resultado<DocumentoComRevisao<C>, RascunhoDesatualizado> {
  const revisao = atual?.revisao ?? REVISAO_DE_DOCUMENTO_NOVO;
  if (revisao !== revisaoEsperada) return falha({ codigo: 'rascunho_desatualizado', revisaoEsperada });
  return sucesso({ ...documento, revisao: revisao + 1 });
}

export function criarRepositorioDeDocumentosEmMemoria<C>(): RepositorioDeDocumentosEmMemoria<C> {
  const guardados: DocumentoGuardado<C>[] = [];
  const atual = (fazendaId: string) => guardados.findLast((guardado) => guardado.fazendaId === fazendaId)?.documento;
  return {
    guardados,
    revisao: (fazendaId) => atual(fazendaId)?.revisao ?? REVISAO_DE_DOCUMENTO_NOVO,
    buscar: (fazendaId) => Promise.resolve(atual(fazendaId)),
    guardar: (fazendaId, gravacao) => {
      const gravado = gravarNaRevisao(atual(fazendaId), gravacao);
      if (gravado.ok) guardados.push({ fazendaId, documento: gravado.valor });
      return Promise.resolve(gravado);
    },
  };
}

export type DocumentoGuardadoNoAno<C> = DocumentoGuardado<C> & { readonly ano: number };

export type RepositorioDeDocumentosDoAnoEmMemoria<C> = RepositorioDeDocumentosDoAno<C> & {
  readonly guardados: ReadonlyArray<DocumentoGuardadoNoAno<C>>;
  readonly revisao: (fazendaId: string, ano: number) => number;
};

export function criarRepositorioDeDocumentosDoAnoEmMemoria<C>(): RepositorioDeDocumentosDoAnoEmMemoria<C> {
  const guardados: DocumentoGuardadoNoAno<C>[] = [];
  const atual = (fazendaId: string, ano: number) =>
    guardados.findLast((guardado) => guardado.fazendaId === fazendaId && guardado.ano === ano)?.documento;
  return {
    guardados,
    revisao: (fazendaId, ano) => atual(fazendaId, ano)?.revisao ?? REVISAO_DE_DOCUMENTO_NOVO,
    buscar: (fazendaId, ano) => Promise.resolve(atual(fazendaId, ano)),
    guardar: (fazendaId, ano, gravacao) => {
      const gravado = gravarNaRevisao(atual(fazendaId, ano), gravacao);
      if (gravado.ok) guardados.push({ fazendaId, ano, documento: gravado.valor });
      return Promise.resolve(gravado);
    },
  };
}
