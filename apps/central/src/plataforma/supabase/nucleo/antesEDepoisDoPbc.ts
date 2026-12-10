import type { DadosDoPbcDaTelaDeVisao, FalhaDeConexao } from '@central/aplicacao';
import { periodoDaLinhaDeBaseDoPbc, sucesso, type PeriodoDaLinhaDeBaseDoPbc, type Resultado } from '@central/dominio';
import { abatesEARROBAS, gmdDasPesagens, textoDoPayload, type EventoBruto } from './agregadosDoPbc.ts';
import { diasAntes } from './auxiliaresDoPbc.ts';

const DIAS_DO_PERIODO_ATUAL = 90;

export type ComparacaoDoPbc = {
  readonly rotulo: string;
  readonly antes: number;
  readonly agora: number;
  readonly unidade: string;
  readonly casas: number;
};

export type LinhaDeBaseDoPbc = {
  readonly periodo: PeriodoDaLinhaDeBaseDoPbc;
  readonly comparacoes: ReadonlyArray<ComparacaoDoPbc>;
};

function noIntervalo(eventos: ReadonlyArray<EventoBruto>, inicio: string, fim: string) {
  return eventos.filter((evento) => evento.dia_fato >= inicio && evento.dia_fato <= fim);
}

function comparacaoDoGmd(naBase: ReadonlyArray<EventoBruto>, agora: ReadonlyArray<EventoBruto>) {
  const doLote = (evento: EventoBruto) =>
    evento.tipo === 'pesagem' && textoDoPayload(evento.payload, 'loteId') !== undefined;
  const antes = gmdDasPesagens(naBase.filter(doLote));
  const depois = gmdDasPesagens(agora.filter(doLote));
  if (antes === null || depois === null) return [];
  return [{ rotulo: 'GMD', antes, agora: depois, unidade: 'kg/dia', casas: 2 }];
}

function comparacaoDasArrobas(naBase: ReadonlyArray<EventoBruto>, agora: ReadonlyArray<EventoBruto>) {
  const abate = (evento: EventoBruto) => evento.tipo === 'abate';
  const antes = abatesEARROBAS(naBase.filter(abate)).arrobas;
  const depois = abatesEARROBAS(agora.filter(abate)).arrobas;
  if (antes <= 0) return [];
  return [{ rotulo: '@ produzidas em 3 meses', antes, agora: depois, unidade: '@', casas: 0 }];
}

export type ConsultaDaJanelaDaLinhaDeBase = (
  inicio: string,
  fim: string,
) => Promise<Resultado<ReadonlyArray<EventoBruto>, FalhaDeConexao>>;

export type EntradaDaLinhaDeBase = {
  readonly implantadaEm: string | null;
  readonly hojeIso: string;
  readonly eventosRecentes: ReadonlyArray<EventoBruto>;
};

export async function lerLinhaDeBaseDoPbc(
  entrada: EntradaDaLinhaDeBase,
  consultarJanela: ConsultaDaJanelaDaLinhaDeBase,
): Promise<Resultado<LinhaDeBaseDoPbc, FalhaDeConexao>> {
  const periodo = periodoDaLinhaDeBaseDoPbc({ implantadaEm: entrada.implantadaEm, hoje: entrada.hojeIso });
  if (periodo.situacao !== 'fechada') return sucesso({ periodo, comparacoes: [] });
  const janela = await consultarJanela(periodo.inicio, periodo.fim);
  if (!janela.ok) return janela;
  const naBase = noIntervalo(janela.valor, periodo.inicio, periodo.fim);
  const inicioRecente = diasAntes(entrada.hojeIso, DIAS_DO_PERIODO_ATUAL);
  const agora = noIntervalo(entrada.eventosRecentes, inicioRecente, entrada.hojeIso);
  return sucesso({ periodo, comparacoes: [...comparacaoDoGmd(naBase, agora), ...comparacaoDasArrobas(naBase, agora)] });
}

function dia(iso: string): string {
  const [ano = '', mes = '', diaDoMes = ''] = iso.split('-');
  return `${diaDoMes}/${mes}/${ano}`;
}

export function rotuloDaLinhaDeBase(periodo: PeriodoDaLinhaDeBaseDoPbc): string {
  if (periodo.situacao === 'sem_implantacao') return 'sem linha de base registrada';
  if (periodo.situacao === 'em_formacao') return `em formação até ${dia(periodo.fim)}`;
  return `${dia(periodo.inicio)} a ${dia(periodo.fim)}`;
}

function formatar(valor: number, casas: number): string {
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

function variacao(antes: number, agora: number): { readonly texto: string; readonly tom: 'ok' | 'danger' | 'neutro' } {
  const percentual = Math.round(((agora - antes) / antes) * 100);
  if (percentual > 0) return { texto: `▲ +${String(percentual)}%`, tom: 'ok' };
  if (percentual < 0) return { texto: `▼ −${String(Math.abs(percentual))}%`, tom: 'danger' };
  return { texto: '= 0%', tom: 'neutro' };
}

export function antesEDepoisDoPbc(linhaDeBase: LinhaDeBaseDoPbc): DadosDoPbcDaTelaDeVisao['antesEDepois'] {
  return {
    linhaDeBase: rotuloDaLinhaDeBase(linhaDeBase.periodo),
    itens: linhaDeBase.comparacoes.map((comparacao) => {
      const mudanca = variacao(comparacao.antes, comparacao.agora);
      return {
        rotulo: comparacao.rotulo,
        antes: formatar(comparacao.antes, comparacao.casas),
        agora: formatar(comparacao.agora, comparacao.casas),
        unidade: comparacao.unidade,
        variacao: mudanca.texto,
        tom: mudanca.tom,
      };
    }),
  };
}
