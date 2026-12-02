import type {
  ConteudoDaLotacao,
  FazendaDaLotacao,
  LotacaoConsultada,
  LotacaoDoConjunto,
  RepositorioDeDocumentos,
} from '@central/aplicacao';
import { esquemaDaEntradaDaLotacao, type EntradaDaLotacao, type Json } from '@central/contratos';
import { ErroInterno, type LotacaoDoPasto, type RelacaoCargaSuporte } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import {
  lerDocumentoDoNucleo,
  montarDocumento,
  temVersao,
  type ChaveDoDocumento,
} from './documentoDoNucleoSupabase.ts';
import { criarGravacaoDoDocumento } from './gravacaoDoDocumentoSupabase.ts';
import { exigirFazenda, type LeitorDaFazenda } from './leitoresDoNucleoSupabase.ts';

export type RecalcularLotacao = (fazenda: FazendaDaLotacao, entrada: EntradaDaLotacao) => Promise<ConteudoDaLotacao>;

export type DependenciasDoRepositorioDaLotacao = {
  readonly lerFazenda: LeitorDaFazenda;
  readonly recalcular: RecalcularLotacao;
};

type ResultadoNoBanco = {
  pastoId: string | null;
  epoca: string;
  diaReferencia: string;
  situacao: 'fazenda' | LotacaoDoPasto['situacao'];
  areaEfetivaHa: number;
  cabecas: number | null;
  pesoMedioKg: number | null;
  origemPeso: string | null;
  cargaKgPvHa: number | null;
  suporteKgPvHa: number | null;
  relacaoCargaSuporte: number | null;
  classificacao: string | null;
};

const SEM_VALOR = {
  cabecas: null,
  pesoMedioKg: null,
  origemPeso: null,
  cargaKgPvHa: null,
  suporteKgPvHa: null,
  relacaoCargaSuporte: null,
  classificacao: null,
} as const;

function valorDaRelacao(relacao: RelacaoCargaSuporte): number | null {
  return relacao.situacao === 'calculada' ? relacao.valor : null;
}

function resultadoDoPasto(lotacao: LotacaoDoPasto): Omit<ResultadoNoBanco, 'pastoId' | 'epoca' | 'diaReferencia'> {
  switch (lotacao.situacao) {
    case 'vazio':
      return { ...SEM_VALOR, situacao: 'vazio', areaEfetivaHa: lotacao.areaEfetiva, suporteKgPvHa: lotacao.suporte };
    case 'vedado':
      return { ...SEM_VALOR, situacao: 'vedado', areaEfetivaHa: lotacao.areaEfetiva, cabecas: lotacao.cabecas };
    case 'ocupado':
      return {
        situacao: 'ocupado',
        areaEfetivaHa: lotacao.areaEfetiva,
        cabecas: lotacao.cabecas,
        pesoMedioKg: lotacao.pesoMedio.quilos,
        origemPeso: lotacao.carga.origem,
        cargaKgPvHa: lotacao.carga.kgPvPorHa,
        suporteKgPvHa: lotacao.suporte,
        relacaoCargaSuporte: valorDaRelacao(lotacao.relacao),
        classificacao: lotacao.classificacao.situacao,
      };
  }
}

function resultadoDaFazenda(fazenda: LotacaoDoConjunto): Omit<ResultadoNoBanco, 'pastoId' | 'epoca' | 'diaReferencia'> {
  return {
    situacao: 'fazenda',
    areaEfetivaHa: fazenda.areaEfetivaEmUso,
    cabecas: fazenda.cabecas,
    pesoMedioKg: null,
    origemPeso: fazenda.carga.origem,
    cargaKgPvHa: fazenda.carga.kgPvPorHa,
    suporteKgPvHa: fazenda.suporte,
    relacaoCargaSuporte: valorDaRelacao(fazenda.relacao),
    classificacao: fazenda.classificacao.situacao,
  };
}

export function resultadosDaLotacao(lotacao: LotacaoConsultada): ResultadoNoBanco[] {
  const referencia = { epoca: lotacao.referencia.epoca, diaReferencia: lotacao.referencia.dia };
  const dosPastos = lotacao.pastos.flatMap((pasto) =>
    pasto.situacao === 'calculada'
      ? [{ pastoId: pasto.pastoId, ...referencia, ...resultadoDoPasto(pasto.lotacao) }]
      : [],
  );
  const daFazenda = lotacao.fazenda.ok
    ? [{ pastoId: null, ...referencia, ...resultadoDaFazenda(lotacao.fazenda.valor) }]
    : [];
  return [...daFazenda, ...dosPastos];
}

export function entradaDoConteudoDaLotacao(conteudo: ConteudoDaLotacao): EntradaDaLotacao {
  return {
    epoca: conteudo.lotacao.referencia.epoca,
    recomendacao: {
      geral: conteudo.recomendacao.geral,
      porPasto: conteudo.recomendacao.porPasto.map(({ pastoId, texto }) => ({ pastoId, texto })),
    },
  };
}

function conteudoParaOBanco(conteudo: ConteudoDaLotacao): Json {
  const { geral, porPasto } = conteudo.recomendacao;
  return {
    recomendacoes: [{ pastoId: null, texto: geral }, ...porPasto.map(({ pastoId, texto }) => ({ pastoId, texto }))],
    resultados: resultadosDaLotacao(conteudo.lotacao),
  };
}

function entradaDaLinha(entrada: unknown): EntradaDaLotacao {
  const lida = esquemaDaEntradaDaLotacao.safeParse(entrada);
  if (!lida.success) throw new ErroInterno('entrada da lotação gravada fora do formato');
  return lida.data;
}

const PARA_O_BANCO = { entrada: entradaDoConteudoDaLotacao, conteudo: conteudoParaOBanco };

export function criarRepositorioDaLotacaoSupabase(
  cliente: ClienteDoServidor,
  autorId: string,
  dependencias: DependenciasDoRepositorioDaLotacao,
): RepositorioDeDocumentos<ConteudoDaLotacao> {
  const chaveDa = (fazendaId: string): ChaveDoDocumento => ({ fazendaId, tipo: 'carga_suporte', ano: null });
  const gravar = criarGravacaoDoDocumento(cliente, autorId, PARA_O_BANCO);
  return {
    buscar: async (fazendaId) => {
      const lido = await lerDocumentoDoNucleo(cliente, chaveDa(fazendaId));
      if (!temVersao(lido)) return undefined;
      const fazenda = await exigirFazenda(dependencias.lerFazenda, fazendaId);
      const recalcular = (entrada: unknown) => dependencias.recalcular(fazenda, entradaDaLinha(entrada));
      const documento = await montarDocumento(lido, {
        daVigente: ({ entrada }) => recalcular(entrada),
        doRascunho: recalcular,
      });
      return { ...documento, revisao: lido.revisao };
    },
    guardar: (fazendaId, gravacao) => gravar(chaveDa(fazendaId), gravacao),
  };
}
