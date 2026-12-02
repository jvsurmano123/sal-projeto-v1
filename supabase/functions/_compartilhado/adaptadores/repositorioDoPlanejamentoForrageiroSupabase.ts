import type {
  ConteudoDoPlanejamentoForrageiro,
  FazendaDaLotacao,
  PlanejamentoForrageiroConsultado,
  RepositorioDePlanejamentosForrageiros,
} from '@central/aplicacao';
import {
  esquemaDaEntradaDoPlanejamentoForrageiro,
  type EntradaDoPlanejamentoForrageiro,
  type Json,
} from '@central/contratos';
import { ErroInterno, type Epoca } from '@central/dominio';
import type { ClienteDoServidor } from './clienteDoServidor.ts';
import {
  lerDocumentoDoNucleo,
  montarDocumento,
  temVersao,
  type ChaveDoDocumento,
} from './documentoDoNucleoSupabase.ts';
import { criarGravacaoDoDocumento } from './gravacaoDoDocumentoSupabase.ts';
import { exigirFazenda, type LeitorDaFazenda } from './leitoresDoNucleoSupabase.ts';

export type RecalcularPlanejamentoForrageiro = (
  fazenda: FazendaDaLotacao,
  ano: number,
  entrada: EntradaDoPlanejamentoForrageiro,
) => Promise<ConteudoDoPlanejamentoForrageiro>;

export type DependenciasDoRepositorioDoPlanejamento = {
  readonly lerFazenda: LeitorDaFazenda;
  readonly recalcular: RecalcularPlanejamentoForrageiro;
};

const EPOCAS: ReadonlyArray<Epoca> = ['aguas', 'seca'];

export function resultadosDoPlanejamento(planejamento: PlanejamentoForrageiroConsultado) {
  return EPOCAS.map((epoca) => {
    const balanco = planejamento.balanco[epoca];
    return {
      epoca,
      ofertaKgMs: balanco.ofertaEmKgMs,
      demandaKgMs: balanco.demandaEmKgMs,
      saldoKgMs: balanco.saldoEmKgMs,
      origemPeso: balanco.origem,
      silagem:
        balanco.silagem === null
          ? null
          : {
              deficitKgMs: balanco.silagem.deficitEmKgMs,
              toneladas: balanco.silagem.toneladas,
              hectares: balanco.silagem.hectares,
            },
    };
  });
}

export function entradaDoConteudoDoPlanejamento(
  conteudo: ConteudoDoPlanejamentoForrageiro,
): EntradaDoPlanejamentoForrageiro {
  return {
    premissas: conteudo.planejamento.premissas.map(({ loteId, curva }) => ({
      loteId,
      curva: curva === null ? null : { grupo: curva.grupo, pesoDeVendaEmQuilos: curva.pesoDeVendaEmQuilos },
    })),
    recomendacao: conteudo.recomendacao,
  };
}

function conteudoParaOBanco(conteudo: ConteudoDoPlanejamentoForrageiro): Json {
  return {
    lotes: conteudo.planejamento.premissas.map(({ loteId, curva }) => ({
      loteId,
      grupo: curva?.grupo ?? null,
      pesoSaidaKg: curva?.pesoDeVendaEmQuilos ?? null,
    })),
    resultados: resultadosDoPlanejamento(conteudo.planejamento),
  };
}

function entradaDaLinha(entrada: unknown): EntradaDoPlanejamentoForrageiro {
  const lida = esquemaDaEntradaDoPlanejamentoForrageiro.safeParse(entrada);
  if (!lida.success) throw new ErroInterno('entrada do planejamento forrageiro gravada fora do formato');
  return lida.data;
}

const PARA_O_BANCO = { entrada: entradaDoConteudoDoPlanejamento, conteudo: conteudoParaOBanco };

export function criarRepositorioDoPlanejamentoForrageiroSupabase(
  cliente: ClienteDoServidor,
  autorId: string,
  dependencias: DependenciasDoRepositorioDoPlanejamento,
): RepositorioDePlanejamentosForrageiros {
  const chaveDo = (fazendaId: string, ano: number): ChaveDoDocumento => ({
    fazendaId,
    tipo: 'planejamento_alimentar',
    ano,
  });
  const gravar = criarGravacaoDoDocumento(cliente, autorId, PARA_O_BANCO);
  return {
    buscar: async (fazendaId, ano) => {
      const lido = await lerDocumentoDoNucleo(cliente, chaveDo(fazendaId, ano));
      if (!temVersao(lido)) return undefined;
      const fazenda = await exigirFazenda(dependencias.lerFazenda, fazendaId);
      const recalcular = (entrada: unknown) => dependencias.recalcular(fazenda, ano, entradaDaLinha(entrada));
      const documento = await montarDocumento(lido, {
        daVigente: ({ entrada }) => recalcular(entrada),
        doRascunho: recalcular,
      });
      return { ...documento, revisao: lido.revisao };
    },
    guardar: (fazendaId, ano, gravacao) => gravar(chaveDo(fazendaId, ano), gravacao),
  };
}
