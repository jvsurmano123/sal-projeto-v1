import type {
  DadosDasEntregasDaTelaDeDocumentos,
  EntregaDaTelaDeDocumentos,
  RascunhoDeEntregaDaTelaDeDocumentos,
} from '@central/aplicacao';
import { diaCurto, diaNoFuso } from '../fazendaDoDono/formatos.ts';
import { nomeDoDocumento } from '../fazendaDoDono/entregasDaFazenda.ts';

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

export type LeituraDaEntrega = { readonly entrega_id: string; readonly usuario_id: string };

export type LinhasDasEntregasDaTela = {
  readonly anoAtual: number;
  readonly fuso: string;
  readonly entregas: readonly EntregaLida[];
  readonly versoes: readonly VersaoLida[];
  readonly documentos: readonly DocumentoLido[];
  readonly leituras: readonly LeituraDaEntrega[];
};

const SEM_DOCUMENTO: RascunhoDeEntregaDaTelaDeDocumentos = {
  titulo: 'Nenhum documento',
  paginas: 0,
  comentario: '',
  validadeEmDias: 30,
  canais: [],
  versoes: [],
};

function entregaDa(linhas: LinhasDasEntregasDaTela, entrega: EntregaLida): EntregaDaTelaDeDocumentos | undefined {
  const versao = linhas.versoes.find((linha) => linha.id === entrega.documento_versao_id);
  const documento = linhas.documentos.find((linha) => linha.id === versao?.documento_id);
  if (versao === undefined || documento === undefined) return undefined;
  const idsDoDocumento = linhas.versoes.filter((linha) => linha.documento_id === documento.id).map((linha) => linha.id);
  const substituida = linhas.entregas.some(
    (outra) =>
      outra.id !== entrega.id &&
      idsDoDocumento.includes(outra.documento_versao_id) &&
      outra.entregue_em > entrega.entregue_em,
  );
  const mudou = !substituida && documento.versao_publicada_id !== versao.id;
  const leituras = linhas.leituras.filter((linha) => linha.entrega_id === entrega.id).length;
  const situacao: EntregaDaTelaDeDocumentos['situacao'] = substituida ? 'substituida' : mudou ? 'mudou' : 'entregue';
  const entregueEm = diaCurto(diaNoFuso(entrega.entregue_em, linhas.fuso));
  return {
    id: entrega.id,
    nome: nomeDoDocumento(documento),
    versao: `v${String(versao.numero)}`,
    entregueEm,
    visualizacoes: leituras === 0 ? null : `${String(leituras)}×`,
    linkValeAte: 'sem link',
    linkVencido: 'nao',
    situacao,
    textoDaSituacao: substituida
      ? 'Substituída por uma entrega mais nova'
      : mudou
        ? 'Mudou após a entrega · emitir nova versão'
        : `Entregue ${entregueEm}`,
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
