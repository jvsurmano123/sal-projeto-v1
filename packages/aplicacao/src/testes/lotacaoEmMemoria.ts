import { sucesso, type AjusteLocalDaFazenda, type DocumentoVersionado } from '@central/dominio';
import type { RepositorioDeDocumentos } from '../documento-versionado/portas.ts';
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

export type DocumentoGuardado<C> = { readonly fazendaId: string; readonly documento: DocumentoVersionado<C> };

export type RepositorioDeDocumentosEmMemoria<C> = RepositorioDeDocumentos<C> & {
  readonly guardados: ReadonlyArray<DocumentoGuardado<C>>;
};

export function criarRepositorioDeDocumentosEmMemoria<C>(): RepositorioDeDocumentosEmMemoria<C> {
  const guardados: DocumentoGuardado<C>[] = [];
  return {
    guardados,
    buscar: (fazendaId) =>
      Promise.resolve(guardados.findLast((guardado) => guardado.fazendaId === fazendaId)?.documento),
    guardar: (fazendaId, documento) => {
      guardados.push({ fazendaId, documento });
      return Promise.resolve();
    },
  };
}
