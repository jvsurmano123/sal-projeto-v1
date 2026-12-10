import type {
  DadosDasEntregasDaTelaDeDocumentos,
  EntregaDaTelaDeDocumentos,
  RascunhoDeEntregaDaTelaDeDocumentos,
} from '@central/aplicacao';
import { diaCurto, diaNoFuso } from '../fazendaDoDono/formatos.ts';
import { nomeDoDocumento } from '../fazendaDoDono/entregasDaFazenda.ts';
import {
  aberturasDa,
  linkDa,
  type AberturaDoLink,
  type LeituraDaEntrega,
  type LinkLido,
} from './aberturasELinksDaEntrega.ts';

export type { AberturaDoLink, LeituraDaEntrega, LinkLido } from './aberturasELinksDaEntrega.ts';

export type EntregaLida = {
  readonly id: string;
  readonly documento_versao_id: string;
  readonly entregue_em: string;
};

export type VersaoLida = {
  readonly id: string;
  readonly documento_id: string;
  readonly numero: number;
  readonly publicado_em: string | null;
};

export type DocumentoLido = {
  readonly id: string;
  readonly tipo: string;
  readonly ano: number | null;
  readonly versao_publicada_id: string | null;
};

export type LinhasDasEntregasDaTela = {
  readonly anoAtual: number;
  readonly agora: number;
  readonly fuso: string;
  readonly entregas: readonly EntregaLida[];
  readonly versoes: readonly VersaoLida[];
  readonly documentos: readonly DocumentoLido[];
  readonly leituras: readonly LeituraDaEntrega[];
  readonly aberturas: readonly AberturaDoLink[];
  readonly links: readonly LinkLido[];
};

const SEM_DOCUMENTO: RascunhoDeEntregaDaTelaDeDocumentos = {
  titulo: 'Nenhum documento',
  paginas: 0,
  comentario: '',
  validadeEmDias: 30,
  canais: [],
  versoes: [],
};

function tipoComPdf(tipo: string): 'carga_suporte' | 'planejamento_alimentar' | 'pan' | null {
  if (tipo === 'pan') return 'pan';
  if (tipo === 'planejamento_alimentar') return 'planejamento_alimentar';
  if (tipo === 'carga_suporte') return 'carga_suporte';
  return null;
}

function pdfDa(documento: DocumentoLido, versao: VersaoLida): EntregaDaTelaDeDocumentos['pdf'] {
  const tipo = tipoComPdf(documento.tipo);
  if (tipo === null) return undefined;
  return { tipo, ano: tipo === 'carga_suporte' ? null : documento.ano, versao: versao.numero };
}

function situacaoDa(lido: {
  readonly linhas: LinhasDasEntregasDaTela;
  readonly entrega: EntregaLida;
  readonly documento: DocumentoLido;
  readonly versao: VersaoLida;
}): Pick<EntregaDaTelaDeDocumentos, 'situacao' | 'textoDaSituacao' | 'entregueEm'> {
  const idsDoDocumento = lido.linhas.versoes
    .filter((linha) => linha.documento_id === lido.documento.id)
    .map((linha) => linha.id);
  const substituida = lido.linhas.entregas.some(
    (outra) =>
      outra.id !== lido.entrega.id &&
      idsDoDocumento.includes(outra.documento_versao_id) &&
      outra.entregue_em > lido.entrega.entregue_em,
  );
  const mudou = !substituida && lido.documento.versao_publicada_id !== lido.versao.id;
  const entregueEm = diaCurto(diaNoFuso(lido.entrega.entregue_em, lido.linhas.fuso));
  const situacao: EntregaDaTelaDeDocumentos['situacao'] = substituida ? 'substituida' : mudou ? 'mudou' : 'entregue';
  return {
    entregueEm,
    situacao,
    textoDaSituacao: substituida
      ? 'Substituída por uma entrega mais nova'
      : mudou
        ? 'Mudou após a entrega · emitir nova versão'
        : `Entregue ${entregueEm}`,
  };
}

function entregaDa(linhas: LinhasDasEntregasDaTela, entrega: EntregaLida): EntregaDaTelaDeDocumentos | undefined {
  const versao = linhas.versoes.find((linha) => linha.id === entrega.documento_versao_id);
  const documento = linhas.documentos.find((linha) => linha.id === versao?.documento_id);
  if (versao === undefined || documento === undefined) return undefined;
  const pdf = pdfDa(documento, versao);
  return {
    id: entrega.id,
    ...(pdf === undefined ? {} : { pdf }),
    nome: nomeDoDocumento(documento),
    versao: `v${String(versao.numero)}`,
    ...situacaoDa({ linhas, entrega, documento, versao }),
    aberturas: aberturasDa(entrega.id, linhas, linhas.fuso),
    link: linkDa(entrega.id, linhas.links, linhas),
  };
}

function versaoDoRascunho(versao: VersaoLida): RascunhoDeEntregaDaTelaDeDocumentos['versoes'][number] {
  return {
    versao: `v${String(versao.numero)}`,
    texto: versao.publicado_em === null ? 'rascunho' : `publicada ${diaCurto(versao.publicado_em.slice(0, 10))}`,
    detalhes: [],
  };
}

function rascunhoDa(linhas: LinhasDasEntregasDaTela): RascunhoDeEntregaDaTelaDeDocumentos {
  const ordenadas = linhas.entregas.toSorted((a, b) => b.entregue_em.localeCompare(a.entregue_em));
  const daUltima = linhas.versoes.find((versao) => versao.id === ordenadas[0]?.documento_versao_id);
  const documento = linhas.documentos.find((linha) => linha.id === daUltima?.documento_id) ?? linhas.documentos[0];
  if (documento === undefined) return SEM_DOCUMENTO;
  const versoes = linhas.versoes
    .filter((versao) => versao.documento_id === documento.id)
    .toSorted((a, b) => b.numero - a.numero)
    .map(versaoDoRascunho);
  return {
    titulo: nomeDoDocumento(documento),
    paginas: 0,
    comentario: '',
    validadeEmDias: 30,
    canais: [],
    versoes,
  };
}

export function entregasDaTela(linhas: LinhasDasEntregasDaTela): DadosDasEntregasDaTelaDeDocumentos {
  const entregas = linhas.entregas
    .toSorted((a, b) => b.entregue_em.localeCompare(a.entregue_em))
    .flatMap((entrega) => {
      const daTela = entregaDa(linhas, entrega);
      return daTela === undefined ? [] : [daTela];
    });
  return {
    ano: linhas.anoAtual,
    totalNoAno: linhas.entregas.filter(
      (entrega) => diaNoFuso(entrega.entregue_em, linhas.fuso).slice(0, 4) === String(linhas.anoAtual),
    ).length,
    entregas,
    rascunho: rascunhoDa(linhas),
  };
}
