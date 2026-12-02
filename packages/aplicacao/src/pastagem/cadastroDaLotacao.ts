import {
  avaliarTamanhoDoLote,
  calendarioDasEpocas,
  diasDeSafraMaisUsados,
  parametrosDeManejoDaFazenda,
  vedacaoNoDia,
  type Cabecas,
  type ClasseDeTamanhoDeLote,
  type DiaDaFazenda,
  type Dias,
  type Epoca,
  type MesDoAno,
} from '@central/dominio';
import type { DadosDaLotacao } from './lerLotacao.ts';
import type { ReferenciaDaConsulta } from './lotacaoConsultada.ts';
import type { NomeNaPastagem, PadroesVigentes, ParametrosDoPastoNaFazenda } from './portas.ts';

export type PastoNoCadastroDaLotacao = {
  readonly pastoId: string;
  readonly retiro: NomeNaPastagem;
  readonly forrageira: NomeNaPastagem | undefined;
  readonly vedadoAte: DiaDaFazenda | undefined;
};

export type EpocaNoCalendario = { readonly dias: number; readonly meses: ReadonlyArray<MesDoAno> };

export type LoteAcimaDoMaximo = {
  readonly loteId: string;
  readonly nome: string;
  readonly classe: ClasseDeTamanhoDeLote;
  readonly cabecas: Cabecas;
  readonly limite: Cabecas;
  readonly excesso: number;
};

export type CadastroDaLotacao = {
  readonly pastos: ReadonlyArray<PastoNoCadastroDaLotacao>;
  readonly epocas: Readonly<Record<Epoca, EpocaNoCalendario>> | undefined;
  readonly lotesAcimaDoMaximo: ReadonlyArray<LoteAcimaDoMaximo>;
  readonly lotesAtivos: number;
};

export type NomesDaPastagem = {
  readonly retiros: ReadonlyArray<NomeNaPastagem>;
  readonly forrageiras: ReadonlyArray<NomeNaPastagem>;
};

const TAMANHO_DO_ANO = 4;

function nomeNaPastagem(nomes: ReadonlyArray<NomeNaPastagem>, id: string): NomeNaPastagem {
  return nomes.find((candidato) => candidato.id === id) ?? { id, nome: id };
}

export function diasDeSafraDaFazenda(
  parametros: ReadonlyArray<ParametrosDoPastoNaFazenda>,
  padroes: PadroesVigentes,
): Dias | undefined {
  return diasDeSafraMaisUsados(
    parametros.flatMap(({ forrageiraId }) => {
      const forrageira = padroes.forrageiras.parametros.get(forrageiraId);
      return forrageira === undefined ? [] : [forrageira.diasDeSafra];
    }),
  );
}

function epocasDaFazenda(dados: DadosDaLotacao, dia: DiaDaFazenda): CadastroDaLotacao['epocas'] {
  const diasDeSafra = diasDeSafraDaFazenda(dados.pastagem.parametros, dados.padroes);
  const manejo = parametrosDeManejoDaFazenda(dados.padroes.parametrosDeManejo.manejo, dados.ajusteDaFazenda);
  if (diasDeSafra === undefined || !manejo.ok) return undefined;
  const calendario = calendarioDasEpocas({
    ano: Number(dia.slice(0, TAMANHO_DO_ANO)),
    mesDeInicioDasAguas: manejo.valor.mesDeInicioDasAguas,
    diasDeSafra,
  });
  if (!calendario.ok) return undefined;
  const { aguas, seca } = calendario.valor.epocas;
  return {
    aguas: { dias: aguas.diasDaEpoca, meses: aguas.meses },
    seca: { dias: seca.diasDaEpoca, meses: seca.meses },
  };
}

function lotesAcimaDoMaximo(dados: DadosDaLotacao): ReadonlyArray<LoteAcimaDoMaximo> {
  const tamanhoMaximo = dados.padroes.parametrosDeManejo.tamanhoMaximoDeLote;
  return dados.lotes.flatMap((lote) => {
    const tamanho = avaliarTamanhoDoLote(lote.composicao, tamanhoMaximo);
    if (tamanho.situacao !== 'avaliado' || !tamanho.acimaDoLimite) return [];
    return [
      {
        loteId: lote.loteId,
        nome: lote.nome,
        classe: tamanho.classe,
        cabecas: tamanho.cabecas,
        limite: tamanho.limite,
        excesso: -tamanho.folga,
      },
    ];
  });
}

export function montarCadastroDaLotacao(
  dados: DadosDaLotacao,
  nomes: NomesDaPastagem,
  referencia: ReferenciaDaConsulta,
): CadastroDaLotacao {
  const { pastos, parametros, vedacoes } = dados.pastagem;
  return {
    pastos: pastos.map((pasto) => {
      const forrageiraId = parametros.find((candidato) => candidato.pastoId === pasto.pastoId)?.forrageiraId;
      const doPasto = vedacoes.filter((vedada) => vedada.pastoId === pasto.pastoId).map(({ vedacao }) => vedacao);
      return {
        pastoId: pasto.pastoId,
        retiro: nomeNaPastagem(nomes.retiros, pasto.retiroId),
        forrageira: forrageiraId === undefined ? undefined : nomeNaPastagem(nomes.forrageiras, forrageiraId),
        vedadoAte: vedacaoNoDia(doPasto, referencia.dia)?.fim,
      };
    }),
    epocas: epocasDaFazenda(dados, referencia.dia),
    lotesAcimaDoMaximo: lotesAcimaDoMaximo(dados),
    lotesAtivos: dados.lotes.length,
  };
}
